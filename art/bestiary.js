// 이야기 몬스터: 그림자 도깨비불, 그림자 버섯왕, 그림자 수호자. 그리고 조사 지점 그림.
import { Pix, light, dark } from './engine.js';

export function shade() {
  const p = new Pix(20, 22);
  const C1 = '#2a1840', C2 = '#4a2a6a', C3 = '#7a4aa8', C4 = '#b88ae8';
  p.rows(0, [[9, 10], [8, 10], [8, 11], [7, 11], [6, 12], [6, 13], [5, 13], [4, 14], [4, 15], [3, 15], [3, 16], [3, 16], [3, 16], [3, 16], [4, 15], [4, 15], [5, 14], [6, 13], [8, 11]], C2);
  p.rows(4, [[8, 10], [7, 11], [7, 11], [6, 12], [6, 13], [6, 13], [6, 13], [6, 13], [7, 12], [7, 12], [8, 11]], C3);
  p.rows(7, [[9, 10], [8, 11], [8, 11], [9, 10]], C4);
  p.set(4, 3, C3); p.set(15, 5, C3); p.set(2, 9, C2); p.set(17, 8, C2);
  p.outline(C1);
  p.set(7, 12, '#ff5a7a'); p.set(12, 12, '#ff5a7a'); p.set(7, 13, '#ffb0c0'); p.set(12, 13, '#ffb0c0');
  return p;
}

export function shroomKing() {
  const p = new Pix(44, 44);
  const CAP = '#4a2a6a', CAP2 = '#6a3a8a', SPOT = '#c8a8ff', STEM = '#d8cfc0', STEM2 = '#b8ad98';
  p.rect(14, 26, 16, 16, STEM); p.vline(27, 26, 41, STEM2); p.vline(28, 26, 41, STEM2); p.vline(29, 26, 41, STEM2);
  p.rows(41, [[[11, 18], [25, 32]], [[10, 17], [26, 33]]], STEM2);
  p.rect(8, 30, 6, 4, STEM); p.rect(30, 30, 6, 4, STEM); // 팔
  p.ellipseBox(2, 8, 40, 22, CAP); p.ellipseBox(6, 8, 26, 12, CAP2);
  p.hline(4, 39, 28, dark(CAP, 0.3)); p.hline(6, 37, 29, dark(CAP, 0.45));
  [[10, 14, 3], [22, 11, 3.5], [32, 16, 3], [16, 21, 2.5], [28, 23, 2]].forEach(([x, y, r]) => p.ellipse(x, y, r, r * 0.8, SPOT));
  // 왕관
  p.rows(1, [[[14, 15], [21, 22], [28, 29]], [[14, 15], [20, 23], [28, 29]], [[14, 16], [20, 23], [27, 29]], [14, 29], [14, 29], [14, 29], [14, 29]], '#e8c25a');
  p.set(21, 4, '#ff5a7a'); p.set(22, 4, '#ff5a7a'); p.set(15, 6, '#5a6fe6'); p.set(28, 6, '#4cae64');
  p.outline();
  // 그림자 눈
  p.rect(16, 31, 3, 3, '#22172b'); p.rect(25, 31, 3, 3, '#22172b'); p.set(17, 32, '#ff5a7a'); p.set(26, 32, '#ff5a7a');
  p.hline(19, 24, 36, '#22172b');
  return p;
}

export function guardian() {
  const p = new Pix(48, 56);
  const S1 = '#3a3450', S2 = '#4e4668', S3 = '#6a6088', GL = '#b88ae8', GL2 = '#e8d4ff';
  p.rect(12, 40, 9, 14, S2); p.rect(27, 40, 9, 14, S2); p.rect(10, 51, 12, 4, S1); p.rect(26, 51, 12, 4, S1);
  p.rect(10, 16, 28, 26, S2); p.rect(12, 18, 10, 20, S3);
  p.ellipseBox(0, 14, 12, 14, S2); p.ellipseBox(36, 14, 12, 14, S2); // 어깨
  p.rect(2, 26, 8, 18, S2); p.rect(38, 26, 8, 18, S2); p.ellipseBox(0, 40, 11, 9, S3); p.ellipseBox(37, 40, 11, 9, S3);
  p.ellipseBox(14, 2, 20, 16, S2); p.ellipseBox(16, 3, 9, 7, S3);
  p.rows(0, [[17, 18], [16, 18]], S3); p.rows(0, [[29, 30], [29, 31]], S3); // 뿔
  p.outline('#140c20');
  // 빛나는 금과 별 심장
  [[14, 22], [15, 23], [16, 24], [33, 20], [32, 21], [31, 22], [30, 23], [20, 34], [21, 35], [27, 33], [28, 34]].forEach(([x, y]) => p.set(x, y, GL));
  [[0, -3], [0, -2], [-1, -1], [0, -1], [1, -1], [-3, 0], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [3, 0], [-1, 1], [0, 1], [1, 1], [-1, 2], [1, 2]].forEach(([x, y]) => p.set(24 + x, 27 + y, GL));
  p.set(24, 27, GL2);
  p.rect(19, 9, 3, 2, '#ff5a7a'); p.rect(26, 9, 3, 2, '#ff5a7a');
  return p;
}

// ── 조사 지점 ──
export function shardSpot() {
  const p = new Pix(18, 20);
  p.ellipse(9, 17, 7, 2, '#3a6a3a');
  const st = [[0, -6], [0, -5], [-1, -4], [0, -4], [1, -4], [-1, -3], [0, -3], [1, -3], [-5, -2], [-4, -2], [-3, -2], [-2, -2], [-1, -2], [0, -2], [1, -2], [2, -2], [3, -2], [4, -2], [5, -2],
    [-3, -1], [-2, -1], [-1, -1], [0, -1], [1, -1], [2, -1], [3, -1], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [-2, 1], [-1, 1], [1, 1], [2, 1], [-3, 2], [-2, 2], [2, 2], [3, 2]];
  st.forEach(([x, y]) => p.set(9 + x, 10 + y, '#ffe27a'));
  p.outline('#8a6a1a');
  [[9, 7], [9, 8], [8, 8]].forEach(([x, y]) => p.set(x, y, '#ffffff'));
  return p;
}
export function tablet() {
  const p = new Pix(22, 30);
  p.rect(2, 26, 18, 3, '#77738a');
  p.rows(2, [[7, 14], [5, 16], [4, 17], [3, 18]], '#9894a8'); p.rect(3, 6, 16, 21, '#9894a8');
  p.vline(17, 6, 26, '#77738a'); p.vline(18, 6, 26, '#77738a');
  for (let y = 9; y < 24; y += 3) p.hline(6, 15, y, '#5a6fa8');
  p.ellipse(10.5, 6, 2, 2, '#ffe27a');
  p.ellipseBox(2, 20, 6, 6, '#5f9a4a'); p.set(4, 21, '#86c06a');
  return p.outline();
}
export function runeGate() {
  const p = new Pix(40, 40);
  const S = '#6a6478', S2 = '#8a8698';
  p.rect(2, 8, 8, 31, S); p.rect(30, 8, 8, 31, S);
  for (let x = 2; x < 38; x++) { const y = Math.round(10 - Math.sin((x - 2) / 35 * Math.PI) * 9); p.vline(x, y, y + 6, S); }
  p.vline(3, 9, 38, S2); p.vline(31, 9, 38, S2);
  [[5, 14], [5, 20], [5, 26], [5, 32], [34, 14], [34, 20], [34, 26], [34, 32], [12, 5], [20, 3], [28, 5]].forEach(([x, y]) => { p.set(x, y, '#9ad8ff'); p.set(x + 1, y, '#5aa8e8'); });
  p.rect(10, 16, 20, 23, '#22172b');
  for (let y = 18; y < 39; y += 4) p.hline(12, 27, y, '#3a2a5a');
  return p.outline();
}
export function scorch() {
  const p = new Pix(30, 14);
  p.ellipse(15, 8, 14, 5.5, '#4a3a2a'); p.ellipse(15, 8, 10, 3.8, '#2e2420'); p.ellipse(15, 8, 4, 1.6, '#ff9a4a');
  [[4, 5], [26, 6], [8, 12], [22, 11], [15, 2]].forEach(([x, y]) => p.set(x, y, '#6a5a3a'));
  p.set(14, 8, '#ffe27a'); p.set(17, 7, '#ff7a3a');
  return p;
}
export function boots() {
  const p = new Pix(22, 16);
  const step = (x, y) => { p.ellipseBox(x, y, 5, 7, '#4a3424'); p.ellipseBox(x + 1, y + 7, 4, 3, '#4a3424'); };
  step(3, 1); step(13, 5);
  p.set(15, 13, '#c8ccd8'); p.set(16, 13, '#e8ecf8'); p.set(5, 9, '#c8ccd8');
  return p;
}
const STONE_C = { water: '#4aa8ff', nature: '#5fce5a', lightning: '#ffe04a', arcane: '#c08aff' };
export function starStone(el, lit) {
  const p = new Pix(18, 24), c = STONE_C[el] || '#ffffff';
  p.rect(2, 20, 14, 3, '#6a6478');
  p.rows(2, [[7, 10], [5, 12], [4, 13], [3, 14]], '#8a8698'); p.rect(3, 6, 12, 15, '#8a8698');
  p.vline(13, 6, 20, '#6a6478'); p.vline(14, 6, 20, '#6a6478');
  p.ellipse(8.5, 11, 3.2, 3.2, lit ? c : dark(c, 0.55));
  if (lit) { p.set(7, 10, '#ffffff'); }
  p.outline();
  if (lit) { [[8, 0], [1, 8], [16, 8]].forEach(([x, y]) => p.set(x, y, light(c, 0.4))); }
  return p;
}
export const QOBJ_SPRITES = { shard: shardSpot, tablet, gate: runeGate, scorch, boots };
