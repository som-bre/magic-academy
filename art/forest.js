// 별빛 숲 맵: 풀밭, 흙길, 연못, 나무, 채집 지점
import { Pix, dark, light, rng, OUTLINE } from './engine.js';
import { MAPS } from './maps.js';

const G1 = '#2f6b3a', G2 = '#3f8a46', G3 = '#5fae58', G4 = '#8fd06e';
const TRUNK = '#7a5236', TRUNK_D = '#5a3a26';

export function tree() {
  const p = new Pix(38, 48);
  p.rect(14, 28, 10, 16, TRUNK); p.vline(21, 28, 43, TRUNK_D); p.vline(22, 28, 43, TRUNK_D); p.vline(15, 30, 42, light(TRUNK, 0.15));
  p.rows(43, [[[11, 14], [23, 26]], [[10, 13], [24, 27]]], TRUNK_D);
  p.ellipseBox(1, 9, 17, 18, G2); p.ellipseBox(20, 9, 17, 18, G2);
  p.ellipseBox(4, 0, 30, 26, G2);
  p.ellipseBox(4, 20, 30, 12, G1);
  p.ellipseBox(7, 3, 14, 11, G3); p.ellipseBox(3, 12, 9, 8, G3); p.ellipseBox(22, 5, 8, 6, G3);
  [[10, 5], [11, 5], [9, 6], [5, 14], [24, 6]].forEach(([x, y]) => p.set(x, y, G4));
  [[28, 16], [14, 24], [31, 22], [8, 22]].forEach(([x, y]) => p.set(x, y, dark(G1, 0.2)));
  return p.outline();
}

function bush(w = 18, h = 12) {
  const p = new Pix(w + 2, h + 2);
  p.ellipseBox(1, 1, w, h, G2); p.ellipseBox(3, 2, w / 2, h / 2, G3); p.hline(3, w - 2, h - 1, G1);
  return p.outline();
}

// ── 채집 지점 (살아 있음 / 비어 있음) ──
// 약초: 잎이 부채꼴로 펼쳐진 풀 (슬라임처럼 둥근 덩어리로 보이지 않게)
export function herbBush(alive = true) {
  const p = new Pix(22, 18);
  p.ellipse(11, 16, 7, 1.6, '#7a5a3a');
  if (alive) {
    p.ellipse(5, 11, 2.6, 4.6, G2); p.ellipse(17, 11, 2.6, 4.6, G2);
    p.ellipse(8, 8, 2.6, 5.6, G3); p.ellipse(14, 8, 2.6, 5.6, G3);
    p.ellipse(11, 6, 2.8, 6.6, '#7cc45e');
    p.vline(11, 3, 15, '#4f9a45'); p.vline(8, 5, 12, '#4f9a45'); p.vline(14, 5, 12, '#4f9a45');
  } else {
    p.vline(9, 12, 15, G1); p.vline(12, 11, 15, G1); p.vline(14, 13, 15, G1);
  }
  p.outline();
  if (alive) { p.set(11, 0, '#ffe27a'); p.set(6, 5, '#ffffff'); p.set(16, 5, '#ffffff'); }
  return p;
}
export function mushPatch(alive = true) {
  const p = new Pix(20, 16);
  if (alive) {
    const cap = (x, y, w, h) => {
      p.rect(x + Math.floor(w / 2) - 1, y + h - 1, 2, 4, '#f3ead2');
      p.ellipseBox(x, y, w, h, '#d0473f'); p.hline(x + 1, x + w - 2, y + h - 1, '#9a2f2a');
      p.set(x + 2, y + 1, '#ffffff'); p.set(x + w - 3, y + 2, '#ffffff');
    };
    cap(1, 4, 9, 6); cap(9, 1, 10, 7); cap(11, 8, 7, 5);
  } else {
    [[6, 12], [7, 10], [8, 12], [12, 11], [13, 9], [14, 11]].forEach(([x, y]) => p.set(x, y, G2));
    p.hline(5, 15, 13, G1);
  }
  return p.outline();
}
export function crystalRock(alive = true) {
  const p = new Pix(24, 20);
  p.ellipseBox(1, 8, 22, 11, '#7a7488'); p.ellipseBox(3, 8, 14, 6, '#9a94a8'); p.hline(3, 20, 17, '#5c566a');
  if (alive) {
    p.rows(0, [[11, 11], [10, 12], [10, 12], [9, 13], [9, 13], [9, 13], [9, 13], [9, 13], [10, 12]], '#8f7af0');
    p.vline(10, 2, 8, '#c8bcff'); p.vline(13, 3, 8, '#6650c0');
    p.rows(4, [[4, 5], [3, 6], [3, 6], [3, 6], [4, 6]], '#6fc4f0');
    p.rows(5, [[17, 18], [16, 19], [16, 19], [17, 19]], '#6fc4f0');
    p.set(4, 5, '#d0f0ff'); p.set(17, 6, '#d0f0ff');
  } else {
    p.rows(6, [[10, 12], [9, 13]], '#5f5a7a');
  }
  p.outline();
  if (alive) p.set(11, 1, '#ffffff');
  return p;
}
export const NODE_SPRITES = { herb: herbBush, mush: mushPatch, crystal: crystalRock };

export function signpost() {
  const p = new Pix(22, 24);
  p.rect(10, 9, 3, 14, TRUNK); p.vline(12, 9, 22, TRUNK_D);
  p.rows(2, [[5, 20], [3, 20], [2, 20], [3, 20], [5, 20]], '#b67d50');
  p.hline(5, 20, 2, '#d39a69'); p.hline(5, 20, 6, '#8a5a3a');
  // ◀ 표시
  [[7, 4], [8, 3], [8, 4], [8, 5], [9, 2], [9, 3], [9, 4], [9, 5], [9, 6]].forEach(([x, y]) => p.set(x, y, '#3a2418'));
  p.hline(11, 17, 4, '#3a2418');
  return p.outline();
}

// 기숙사 출구 발판
export function doormat() {
  const p = new Pix(36, 9);
  p.rect(1, 1, 34, 7, '#7a3b4a'); p.rect(3, 2, 30, 5, '#9a4b5e');
  for (let x = 4; x < 32; x += 4) p.set(x, 4, '#c87a8a');
  [[17, 3], [18, 3], [16, 3], [19, 3], [17, 4], [18, 4], [17, 5]].forEach(([x, y]) => p.set(x, y, '#f0c45c'));
  return p.outline('#3a1a24');
}

function background() {
  const W = 256, H = 184, r = rng(77);
  const p = new Pix(W, H);
  const GRASS = ['#5d9b4a', '#5a9647', '#61a04e', '#5d9b4a'];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.set(x, y, GRASS[(x * 7 + y * 13 + Math.floor(r() * 3)) % 4]);
  // 풀 포기
  for (let i = 0; i < 260; i++) {
    const x = Math.floor(r() * W), y = 30 + Math.floor(r() * (H - 30));
    const c = r() < 0.5 ? '#77b85c' : '#4c8a3e';
    p.set(x, y, c); p.set(x - 1, y - 1, c); p.set(x + 1, y - 1, c);
  }
  // 꽃
  for (let i = 0; i < 46; i++) {
    const x = Math.floor(r() * W), y = 40 + Math.floor(r() * (H - 40));
    const c = ['#ffffff', '#ffe27a', '#f2a0c0', '#b8a6f0'][Math.floor(r() * 4)];
    p.set(x, y, c); p.set(x + 1, y, c); p.set(x, y + 1, c); p.set(x + 1, y + 1, c); p.set(x, y, '#ffd25a');
  }
  // 흙길: 왼쪽 출구에서 가운데 공터까지
  for (let x = 0; x <= 132; x++) {
    const cy = 120 + Math.sin(x / 22) * 5, half = 8 + (x > 100 ? (x - 100) / 4 : 0);
    for (let y = Math.floor(cy - half); y <= Math.ceil(cy + half); y++) {
      const edge = Math.abs(y - cy) > half - 1.5;
      p.set(x, y, edge ? '#9a7448' : (r() < 0.06 ? '#c9a878' : '#b08a5a'));
    }
  }
  p.ellipse(142, 118, 22, 14, '#b08a5a');
  for (let i = 0; i < 30; i++) p.set(122 + Math.floor(r() * 40), 108 + Math.floor(r() * 20), r() < 0.5 ? '#c9a878' : '#9a7448');
  // 연못
  p.ellipse(205, 156, 33, 16, '#c9b27a');
  p.ellipse(205, 156, 30, 13, '#2e5f94');
  p.ellipse(205, 157, 27, 11, '#3f7fc0');
  [[190, 152], [212, 160], [222, 150], [198, 162]].forEach(([x, y]) => p.hline(x, x + 4, y, '#6aa6dc'));
  [[184, 158], [226, 157]].forEach(([x, y]) => { p.ellipse(x, y, 3.5, 2.2, '#4f9a45'); p.set(x, y - 1, '#f2a0c0'); });
  // 위쪽 깊은 숲
  for (let y = 0; y < 30; y++) for (let x = 0; x < W; x++) p.set(x, y, y < 20 ? '#24452a' : '#2f5a32');
  const t = tree();
  for (let i = 0; i < 9; i++) p.blit(t, -8 + i * 31 + (i % 2) * 6, -16 + (i % 2) * 4);
  // 가장자리 덤불
  const b = bush();
  [[226, 168], [150, 172], [0, 64], [244, 84], [84, 176]].forEach(([x, y]) => p.blit(b, x, y));
  return p;
}

export function forestLayout() {
  const m = MAPS.forest;
  const bg = background();
  bg.blit(signpost(), 10, 82);
  const t = tree();
  const objects = [
    { s: t, x: 199, y: 58 },
  ];
  objects.forEach(o => { o.z = o.y + o.s.h - 2; });
  return { bg, objects, map: m };
}
