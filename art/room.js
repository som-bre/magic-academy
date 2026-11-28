// 기숙사 방 장면 조립
import { Pix, dark, light, rng } from './engine.js';
import * as F from './furniture.js';
import { student, HAIR, EYE } from './characters.js';

export const ROOM_W = 256, ROOM_H = 184, WALL = 62;

export function roomBackground() {
  const p = new Pix(ROOM_W, ROOM_H);
  // 벽지
  for (let y = 0; y < 48; y++) for (let x = 0; x < ROOM_W; x++) {
    let c = (x % 8 < 2) ? '#544776' : '#4b3f6d';
    if (x % 16 === 4 && y % 12 === 8) c = '#7a6cae';
    if (x % 16 === 12 && y % 12 === 2) c = '#665a98';
    p.set(x, y, c);
  }
  p.rect(0, 0, ROOM_W, 4, '#3a2433'); p.hline(0, ROOM_W - 1, 3, '#5a3a48');
  // 징두리 판벽
  p.rect(0, 48, ROOM_W, 12, '#6e4630');
  p.rect(0, 48, ROOM_W, 2, '#8a5a3c'); p.hline(0, ROOM_W - 1, 48, '#a06d49');
  for (let x = 4; x < ROOM_W; x += 24) { p.rect(x, 52, 18, 6, '#62402c'); p.hline(x, x + 17, 57, '#7a5038'); }
  p.rect(0, 60, ROOM_W, 2, '#3e2620');
  // 나무 바닥
  const r = rng(42);
  const PL = ['#8a5a3c', '#7f5236', '#93613f', '#86573a'];
  for (let row = 0, y = WALL; y < ROOM_H; row++, y += 7) {
    let x = -Math.floor(r() * 30);
    while (x < ROOM_W) {
      const len = 22 + Math.floor(r() * 22);
      const c = PL[Math.floor(r() * PL.length)];
      for (let yy = y; yy < y + 7; yy++) for (let xx = x; xx < x + len; xx++) p.set(xx, yy, c);
      p.hline(x, x + len - 1, y, light(c, 0.12));
      p.vline(x, y, y + 6, '#5e3b28');
      if (r() < 0.5) p.set(x + 6 + Math.floor(r() * (len - 12)), y + 3, dark(c, 0.2));
      x += len;
    }
    p.hline(0, ROOM_W - 1, y + 6, '#6a4430');
  }
  // 벽 아래 그림자
  for (let y = WALL; y < WALL + 4; y++) for (let x = 0; x < ROOM_W; x++) p.set(x, y, dark(p.get(x, y), 0.35 - (y - WALL) * 0.08));
  return p;
}

// 바닥에 그림자 타원
function shadow(p, x, y, w, h) {
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
    const dx = (xx + 0.5 - w / 2) / (w / 2), dy = (yy + 0.5 - h / 2) / (h / 2);
    if (dx * dx + dy * dy <= 1) { const c = p.get(x + xx, y + yy); if (c) p.set(x + xx, y + yy, dark(c, 0.3)); }
  }
}

export const CAST = [
  { name: '세라 윈터벨', dept: 'alchemy', o: { hair: HAIR.brown, eye: EYE.green, skin: 'fair', ears: 'human', style: 'bob' } },
  { name: '노엘 아스테어', dept: 'magic', o: { hair: HAIR.silver, eye: EYE.violet, skin: 'peach', ears: 'elf', style: 'long' } },
  { name: '카이 브람블', dept: 'magitech', o: { hair: HAIR.black, eye: EYE.amber, skin: 'tan', ears: 'human', style: 'spiky' } },
  { name: '미루 포그릴', dept: 'magic', o: { hair: HAIR.pink, eye: EYE.blue, skin: 'fair', ears: 'human', style: 'long' } },
  { name: '렌 하스웰', dept: 'alchemy', o: { hair: HAIR.blonde, eye: EYE.blue, skin: 'peach', ears: 'human', style: 'short' } },
];

// 게임용: 움직이지 않는 배경(벽·바닥·벽 장식·러그)과, 캐릭터와 앞뒤가 바뀌는 바닥 오브젝트.
// foot: 오브젝트 아래쪽에서 발이 못 들어가는 높이(px). 0이면 충돌 없음.
export function roomLayout() {
  const bg = roomBackground();
  bg.blit(F.windowArch(), 96, 2);
  bg.blit(F.banner('#5a6fe6', 'star'), 70, 8);
  bg.blit(F.potionShelf(), 34, 14);
  const candle = F.floatingCandle();
  [[168, 10], [178, 6], [188, 12]].forEach(([x, y]) => bg.blit(candle, x, y));
  bg.blit(F.rug(), 86, 112);
  const objects = [
    { s: F.bookshelf(), x: 2, y: 22, foot: 10 },
    { s: F.desk(), x: 162, y: 30, foot: 10 },
    { s: F.chair(), x: 175, y: 62, foot: 8 },
    { s: F.bed(), x: 212, y: 36, foot: 42 },
    { s: F.chest(), x: 218, y: 94, foot: 12 },
    { s: F.crystalBall(), x: 223, y: 79, z: 116, foot: 0 },
    { s: F.cauldron(), x: 30, y: 116, foot: 12 },
    { s: F.plant(), x: 4, y: 150, foot: 8 },
    { s: F.plant(), x: 234, y: 148, foot: 8 },
  ];
  objects.forEach(o => {
    o.z = o.z ?? o.y + o.s.h;
    if (o.y + o.s.h > WALL + 6) shadow(bg, o.x + 3, o.y + o.s.h - 5, o.s.w - 6, 6);
    o.block = o.foot ? { x: o.x + 1, y: o.y + o.s.h - o.foot, w: o.s.w - 2, h: o.foot } : null;
  });
  return { bg, objects };
}

export function buildRoom() {
  const { bg: p, objects } = roomLayout();
  const things = objects.map(o => ({ ...o }));
  const pos = [[105, 108], [133, 114], [61, 124], [181, 132], [145, 147]];
  CAST.forEach((c, i) => things.push({ s: student({ ...c.o, dept: c.dept }), x: pos[i][0], y: pos[i][1], who: c }));
  things.forEach(t => { t.z = t.z ?? t.y + t.s.h; });
  things.sort((a, b) => a.z - b.z);
  things.forEach(t => {
    if (t.who) shadow(p, t.x + 3, t.y + t.s.h - 5, t.s.w - 6, 6);
    p.blit(t.s, t.x, t.y);
  });
  return { pix: p, cast: things.filter(t => t.who) };
}
