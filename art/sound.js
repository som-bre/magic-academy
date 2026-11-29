// 소리: 음악과 효과음을 모두 코드로 합성한다 (WebAudio, 파일 없음).
// 브라우저 정책상 첫 클릭·키 입력 뒤에 소리가 켜진다.

let ac = null, master = null, musicGain = null, sfxGain = null, noiseBuf = null;
const settings = (() => { try { return { music: 0.35, sfx: 0.6, ...JSON.parse(localStorage.getItem('lumengard.audio') || '{}') }; } catch { return { music: 0.35, sfx: 0.6 }; } })();
export const audioSettings = () => ({ ...settings });
export function setVolume(kind, v) {
  settings[kind] = v;
  try { localStorage.setItem('lumengard.audio', JSON.stringify(settings)); } catch { /* 무시 */ }
  if (musicGain) musicGain.gain.value = settings.music;
  if (sfxGain) sfxGain.gain.value = settings.sfx;
}
export function unlockAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  master = ac.createGain(); master.gain.value = 0.8; master.connect(ac.destination);
  musicGain = ac.createGain(); musicGain.gain.value = settings.music; musicGain.connect(master);
  sfxGain = ac.createGain(); sfxGain.gain.value = settings.sfx; sfxGain.connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  setInterval(schedule, 50);
}
const freq = n => 440 * Math.pow(2, (n - 69) / 12);
function tone(out, t, note, dur, { type = 'square', vol = 0.15, slide = 0, attack = 0.005 } = {}) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq(note), t);
  if (slide) o.frequency.exponentialRampToValueAtTime(freq(note + slide), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function noise(out, t, dur, vol = 0.2, hp = 800) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = hp;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + dur + 0.02);
}

// ── 효과음 ──
const SFX = {
  hit: t => { noise(sfxGain, t, 0.07, 0.18, 1500); tone(sfxGain, t, 45, 0.08, { type: 'square', vol: 0.08, slide: -8 }); },
  pickup: t => { tone(sfxGain, t, 84, 0.08, { vol: 0.1 }); tone(sfxGain, t + 0.07, 91, 0.12, { vol: 0.1 }); },
  rare: t => [79, 84, 88, 91, 96].forEach((n, i) => tone(sfxGain, t + i * 0.06, n, 0.16, { type: 'triangle', vol: 0.16 })),
  level: t => [72, 76, 79, 84].forEach((n, i) => tone(sfxGain, t + i * 0.09, n, 0.22, { vol: 0.12 })),
  quest: t => { [72, 76, 79].forEach((n, i) => tone(sfxGain, t + i * 0.1, n, 0.18, { vol: 0.12 })); tone(sfxGain, t + 0.32, 84, 0.5, { type: 'triangle', vol: 0.16 }); },
  fail: t => { tone(sfxGain, t, 60, 0.18, { vol: 0.1, slide: -5 }); tone(sfxGain, t + 0.16, 55, 0.3, { vol: 0.1, slide: -6 }); },
  brew: t => { for (let i = 0; i < 6; i++) tone(sfxGain, t + i * 0.18 + Math.random() * 0.05, 60 + Math.floor(Math.random() * 12), 0.08, { type: 'sine', vol: 0.12, slide: 7 }); },
  cast: t => { noise(sfxGain, t, 0.2, 0.06, 3000); tone(sfxGain, t + 0.05, 74, 0.15, { type: 'sine', vol: 0.08, slide: -12 }); },
  bite: t => { tone(sfxGain, t, 88, 0.06, { vol: 0.14 }); tone(sfxGain, t + 0.08, 88, 0.06, { vol: 0.14 }); noise(sfxGain, t, 0.15, 0.1, 2000); },
  bolt: t => tone(sfxGain, t, 81, 0.1, { type: 'square', vol: 0.05, slide: -14 }),
  skill: t => { tone(sfxGain, t, 67, 0.25, { type: 'sawtooth', vol: 0.06, slide: 12 }); noise(sfxGain, t + 0.05, 0.2, 0.05, 2500); },
  hurt: t => { tone(sfxGain, t, 50, 0.15, { type: 'sawtooth', vol: 0.08, slide: -10 }); },
  click: t => tone(sfxGain, t, 96, 0.03, { vol: 0.05 }),
  door: t => { noise(sfxGain, t, 0.12, 0.08, 400); tone(sfxGain, t + 0.05, 55, 0.12, { type: 'triangle', vol: 0.1 }); },
};
const lastSfx = {};
export function sfx(name) {
  if (!ac || !SFX[name] || settings.sfx <= 0) return;
  const now = ac.currentTime;
  if (lastSfx[name] && now - lastSfx[name] < 0.04) return;
  lastSfx[name] = now;
  SFX[name](now + 0.01);
}

// ── 음악: 8분음표 단위 악보 (0은 쉼표). 4마디를 되풀이한다. ──
const TRACKS = {
  campus: { bpm: 104, lead: 'square', leadVol: 0.07,
    mel: [76, 0, 79, 0, 81, 79, 76, 0, 74, 0, 76, 0, 72, 0, 0, 0, 77, 0, 81, 0, 84, 81, 79, 0, 79, 0, 76, 74, 72, 0, 0, 0,
      76, 0, 79, 0, 81, 84, 83, 0, 81, 0, 79, 0, 76, 0, 0, 0, 77, 0, 76, 0, 74, 0, 72, 0, 74, 0, 79, 0, 72, 0, 0, 0],
    bass: [48, 0, 55, 0, 48, 0, 55, 0, 43, 0, 50, 0, 43, 0, 50, 0, 41, 0, 48, 0, 41, 0, 48, 0, 48, 0, 55, 0, 48, 0, 43, 0] },
  dorm: { bpm: 84, lead: 'triangle', leadVol: 0.12,
    mel: [65, 0, 69, 72, 0, 69, 67, 0, 65, 0, 64, 0, 62, 0, 0, 0, 67, 0, 70, 74, 0, 72, 70, 0, 69, 0, 67, 0, 65, 0, 0, 0],
    bass: [41, 0, 0, 0, 48, 0, 0, 0, 38, 0, 0, 0, 45, 0, 0, 0, 46, 0, 0, 0, 41, 0, 0, 0, 48, 0, 0, 0, 43, 0, 0, 0] },
  forest: { bpm: 92, lead: 'square', leadVol: 0.055, echo: true,
    mel: [69, 0, 72, 0, 76, 0, 74, 72, 71, 0, 0, 0, 67, 0, 0, 0, 69, 0, 72, 0, 77, 0, 76, 74, 76, 0, 0, 0, 0, 0, 0, 0,
      72, 0, 71, 0, 69, 0, 67, 0, 65, 0, 64, 0, 65, 67, 0, 0, 69, 0, 72, 0, 71, 0, 67, 0, 69, 0, 0, 0, 0, 0, 0, 0],
    bass: [45, 0, 0, 52, 45, 0, 0, 0, 41, 0, 0, 48, 41, 0, 0, 0, 43, 0, 0, 50, 43, 0, 0, 0, 40, 0, 0, 47, 40, 0, 0, 0] },
  boss: { bpm: 150, lead: 'square', leadVol: 0.07, drums: true,
    mel: [62, 62, 65, 62, 69, 62, 68, 69, 62, 62, 65, 62, 70, 69, 67, 65, 62, 62, 65, 62, 69, 62, 72, 70, 69, 67, 65, 64, 62, 0, 62, 0],
    bass: [38, 38, 45, 38, 38, 45, 38, 45, 38, 38, 45, 38, 38, 45, 38, 45, 34, 34, 41, 34, 34, 41, 34, 41, 33, 33, 40, 33, 33, 40, 33, 40] },
};
let track = null, nextT = 0, step = 0, wanted = null;
export function music(name) { wanted = name; }
function schedule() {
  if (!ac) return;
  if (wanted !== track) {
    // 곡이 바뀌면 잠깐 줄였다가 새 곡으로
    musicGain.gain.cancelScheduledValues(ac.currentTime);
    musicGain.gain.setValueAtTime(musicGain.gain.value, ac.currentTime);
    musicGain.gain.linearRampToValueAtTime(0.0001, ac.currentTime + 0.4);
    musicGain.gain.linearRampToValueAtTime(settings.music, ac.currentTime + 1.2);
    track = wanted; step = 0; nextT = ac.currentTime + 0.5;
  }
  const T = TRACKS[track];
  if (!T || settings.music <= 0) return;
  const dur = 60 / T.bpm / 2;
  while (nextT < ac.currentTime + 0.25) {
    const n = T.mel[step % T.mel.length], b = T.bass[step % T.bass.length];
    if (n) { tone(musicGain, nextT, n, dur * 1.6, { type: T.lead, vol: T.leadVol }); if (T.echo) tone(musicGain, nextT + dur * 1.5, n, dur * 1.2, { type: T.lead, vol: T.leadVol * 0.35 }); }
    if (b) tone(musicGain, nextT, b, dur * 1.8, { type: 'triangle', vol: 0.16 });
    if (T.drums) { if (step % 4 === 0) tone(musicGain, nextT, 36, 0.12, { type: 'sine', vol: 0.3, slide: -12 }); if (step % 4 === 2) noise(musicGain, nextT, 0.08, 0.08, 4000); }
    nextT += dur; step++;
  }
}
