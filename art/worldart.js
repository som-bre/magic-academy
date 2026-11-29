// 큰 맵 그림: 땅(픽셀 단위로 칠함), 나무, 건물, 장식. 모두 코드로 찍는다.
import { Pix, hex, dark, light, mix, OUTLINE } from './engine.js';
import { T, G, NATURAL } from './world.js';
import { signpost } from './forest.js';

// ── 노이즈 ──
function hash(x, y, s = 0) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function vnoise(x, y, cell, s) {
  const gx = Math.floor(x / cell), gy = Math.floor(y / cell);
  let fx = x / cell - gx, fy = y / cell - gy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hash(gx, gy, s), b = hash(gx + 1, gy, s), c = hash(gx, gy + 1, s), d = hash(gx + 1, gy + 1, s);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

// ── 땅 ──
const C = s => hex(s);
const PAL = {
  grass: ['#5a9647', '#5d9b4a', '#63a24f'].map(C), grassDot: C('#52893f'), tuftHi: C('#77b85c'), tuftLo: C('#4c8a3e'),
  dark: ['#3b7438', '#3f7a3c', '#467f40'].map(C), darkTuft: C('#5a9a4c'),
  deep: ['#284f2c', '#2d5a31', '#33623a'].map(C),
  path: ['#a88254', '#b08a5a', '#b8925f'].map(C), pathEdge: C('#9a7448'), pathEdge2: C('#a37c4e'), pebble: C('#c9a878'), pebbleD: C('#94704a'),
  sand: ['#d2b883', '#d9c18c', '#e0c995'].map(C), wetSand: C('#bba272'), sandDot: C('#c4a874'),
  water: C('#3f7fc0'), waterDeep: C('#3672b4'), waterMid: C('#5592cf'), foam: C('#a8d4f2'), glint: C('#8cc0ec'),
  stone: ['#aaa6b8', '#b4b0c2', '#bebacb'].map(C), grout: C('#7c7890'), stoneHi: C('#cfcbdb'), stoneLo: C('#9894a8'), stoneEdge: C('#8a8698'),
  plank: ['#9a6c42', '#a8784a', '#b4844f'].map(C), plankGap: C('#5a3a26'), rail: C('#6e4a2e'),
  rocky: ['#837a6b', '#8e8576', '#988f80'].map(C), rockD: C('#6f675a'), rockL: C('#aaa092'),
  soil: C('#7a5236'), soilHi: C('#8f6442'), soilLo: C('#5e3e28'), sprout: C('#7cc45e'), sprout2: C('#4f9a45'),
  flowers: ['#ffffff', '#ffe27a', '#f2a0c0', '#b8a6f0', '#ff9a7a'].map(C), flowerMid: C('#ffd25a'),
};

export function renderGround(m) {
  const W = m.w, H = m.h, tw = m.tw, th = m.th, tiles = m.tiles;
  const tAt = (x, y) => {
    const tx = Math.min(tw - 1, Math.max(0, Math.floor(x / T))), ty = Math.min(th - 1, Math.max(0, Math.floor(y / T)));
    return tiles[ty * tw + tx];
  };
  // 1) 픽셀마다 어떤 땅인지 (자연 지형은 경계를 구불구불하게)
  const type = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t0 = tAt(x, y);
    let t = t0;
    if (NATURAL.has(t0)) {
      const wx = (vnoise(x, y, 11, 1) - 0.5) * 12, wy = (vnoise(x, y, 11, 2) - 0.5) * 12;
      const t1 = tAt(x + wx, y + wy);
      if (NATURAL.has(t1)) t = t1;
    }
    type[y * W + x] = t;
  }
  const ty = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : type[y * W + x]);
  const near = (x, y, k, pred) => pred(ty(x - k, y)) || pred(ty(x + k, y)) || pred(ty(x, y - k)) || pred(ty(x, y + k));
  // 2) 색칠
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const cx = cv.getContext('2d');
  const img = cx.createImageData(W, H), d = img.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = type[y * W + x], h = hash(x, y, 9);
    let c;
    if (t === G.GRASS || t === G.FLOWERS) {
      const n = vnoise(x, y, 26, 3);
      c = PAL.grass[n < 0.38 ? 0 : n < 0.68 ? 1 : 2];
      if (h < 0.06) c = PAL.grassDot;
      const gx = Math.floor(x / 7), gy = Math.floor(y / 7);
      if (hash(gx, gy, 5) < 0.3) {
        const ox = 1 + Math.floor(hash(gx, gy, 6) * 4), oy = 1 + Math.floor(hash(gx, gy, 7) * 3);
        const rx = x - gx * 7 - ox, ry = y - gy * 7 - oy;
        if ((rx === 0 && ry === 1) || (rx === 2 && ry === 1) || (rx === 1 && ry === 0)) c = PAL.tuftHi;
        else if (rx === 1 && ry === 2) c = PAL.tuftLo;
      }
      if (t === G.FLOWERS) {
        const fx = Math.floor(x / 5), fy = Math.floor(y / 5);
        if (hash(fx, fy, 11) < 0.5) {
          const col = PAL.flowers[Math.floor(hash(fx, fy, 12) * 5)];
          const rx = x - fx * 5 - 1, ry = y - fy * 5 - 1;
          if ((rx === 1 && ry === 1)) c = PAL.flowerMid;
          else if ((rx === 0 || rx === 2) && ry === 1 || (ry === 0 || ry === 2) && rx === 1) c = col;
        }
      }
    } else if (t === G.DARK) {
      const n = vnoise(x, y, 22, 4);
      c = PAL.dark[n < 0.4 ? 0 : n < 0.7 ? 1 : 2];
      if (h < 0.05) c = PAL.darkTuft;
    } else if (t === G.DEEP) {
      const n = vnoise(x, y, 18, 5);
      c = PAL.deep[n < 0.4 ? 0 : n < 0.7 ? 1 : 2];
    } else if (t === G.PATH) {
      const n = vnoise(x, y, 14, 6);
      c = PAL.path[n < 0.35 ? 0 : n < 0.7 ? 1 : 2];
      if (h < 0.035) c = PAL.pebble; else if (h < 0.06) c = PAL.pebbleD;
      const isP = v => v !== G.PATH && v !== G.BRIDGE && v !== -1;
      if (near(x, y, 1, isP)) c = PAL.pathEdge; else if (near(x, y, 2, isP)) c = PAL.pathEdge2;
    } else if (t === G.SAND) {
      const n = vnoise(x, y, 12, 7);
      c = PAL.sand[n < 0.35 ? 0 : n < 0.7 ? 1 : 2];
      if (h < 0.05) c = PAL.sandDot;
      if (near(x, y, 2, v => v === G.WATER)) c = PAL.wetSand;
    } else if (t === G.WATER) {
      let dist = 9;
      for (let k = 1; k <= 8; k++) if (near(x, y, k, v => v !== G.WATER && v !== G.BRIDGE && v !== -1)) { dist = k; break; }
      c = dist <= 1 ? PAL.foam : dist <= 3 ? PAL.waterMid : (dist >= 8 && vnoise(x, y, 30, 8) < 0.45 ? PAL.waterDeep : PAL.water);
      const gx = Math.floor(x / 13), gy = Math.floor(y / 7);
      if (dist > 3 && hash(gx, gy, 13) < 0.3) {
        const ox = Math.floor(hash(gx, gy, 14) * 7), oy = Math.floor(hash(gx, gy, 15) * 5);
        const rx = x - gx * 13 - ox, ry = y - gy * 7 - oy;
        if (ry === 0 && rx >= 0 && rx < 5) c = PAL.glint;
      }
    } else if (t === G.STONE) {
      const row = Math.floor(y / 6), bx = (x + (row % 2) * 4) % 8, by = y % 6, brick = Math.floor((x + (row % 2) * 4) / 8);
      c = PAL.stone[Math.floor(hash(brick, row, 16) * 3)];
      if (by === 1) c = PAL.stoneHi; else if (by === 5) c = PAL.stoneLo;
      if (bx === 0 || by === 0) c = PAL.grout;
      if (near(x, y, 1, v => v !== G.STONE && v !== -1)) c = PAL.stoneEdge;
    } else if (t === G.BRIDGE) {
      const tx = Math.floor(x / T), tyy = Math.floor(y / T);
      const horiz = tAt(x - T, y) === G.WATER || tAt(x + T, y) === G.WATER || tiles[tyy * tw + tx - 1] === G.WATER;
      const k = horiz ? y : x, idx = Math.floor(k / 5);
      c = k % 5 === 0 ? PAL.plankGap : PAL.plank[Math.floor(hash(idx, horiz ? tx : tyy, 17) * 3)];
      const wl = horiz ? (ty(x - 2, y) === G.WATER || ty(x + 2, y) === G.WATER) : (ty(x, y - 2) === G.WATER || ty(x, y + 2) === G.WATER);
      if (wl) c = PAL.rail;
    } else if (t === G.ROCKY) {
      const n = vnoise(x, y, 16, 9);
      c = PAL.rocky[n < 0.35 ? 0 : n < 0.7 ? 1 : 2];
      if (h < 0.05) c = PAL.rockD; else if (h < 0.09) c = PAL.rockL;
    } else if (t === G.SOIL) {
      const r8 = y % 8;
      c = r8 < 2 ? PAL.soilHi : r8 === 2 ? PAL.soilLo : PAL.soil;
      const sx = x % 10;
      if (r8 === 6 && (sx === 4 || sx === 6)) c = PAL.sprout; else if (r8 === 5 && sx === 5) c = PAL.sprout2;
      if (near(x, y, 1, v => v !== G.SOIL && v !== -1)) c = PAL.soilLo;
    } else c = PAL.grass[1];
    const i = (y * W + x) * 4;
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
  }
  cx.putImageData(img, 0, 0);
  return cv;
}

// 미니맵용 타일 색
export const TILE_COLOR = {
  [G.GRASS]: '#5d9b4a', [G.DARK]: '#3f7a3c', [G.PATH]: '#b08a5a', [G.STONE]: '#b4b0c2', [G.WATER]: '#3f7fc0',
  [G.SAND]: '#d9c18c', [G.DEEP]: '#244a29', [G.BRIDGE]: '#a8784a', [G.ROCKY]: '#8e8576', [G.FLOWERS]: '#7fb45e', [G.SOIL]: '#7a5236',
};

// ── 나무 ──
const TREE_PAL = [
  ['#2f6b3a', '#3f8a46', '#5fae58', '#8fd06e'],
  ['#2c6440', '#367f4f', '#56a465', '#86c88a'],
  ['#3d6b2f', '#4f8a3a', '#74b04e', '#a8d46a'],
];
const TRUNK = '#7a5236', TRUNK_D = '#5a3a26';
function tree(v) {
  const [G1, G2, G3, G4] = TREE_PAL[v % 3];
  const p = new Pix(38, 48);
  p.rect(14, 28, 10, 16, TRUNK); p.vline(21, 28, 43, TRUNK_D); p.vline(22, 28, 43, TRUNK_D); p.vline(15, 30, 42, light(TRUNK, 0.15));
  p.rows(43, [[[11, 14], [23, 26]], [[10, 13], [24, 27]]], TRUNK_D);
  p.ellipseBox(1, 9, 17, 18, G2); p.ellipseBox(20, 9, 17, 18, G2);
  p.ellipseBox(4, 0, 30, 26, G2);
  p.ellipseBox(4, 20, 30, 12, G1);
  p.ellipseBox(7, 3, 14, 11, G3); p.ellipseBox(3, 12, 9, 8, G3); p.ellipseBox(22, 5, 8, 6, G3);
  [[10, 5], [11, 5], [9, 6], [5, 14], [24, 6]].forEach(([x, y]) => p.set(x, y, G4));
  [[28, 16], [14, 24], [31, 22], [8, 22]].forEach(([x, y]) => p.set(x, y, dark(G1, 0.2)));
  if (v === 2) [[12, 14], [26, 12], [19, 20], [8, 18]].forEach(([x, y]) => { p.set(x, y, '#e85a5a'); p.set(x + 1, y, '#c43a3a'); }); // 열매 나무
  return p.outline();
}
const PINE_PAL = [['#1f5a3e', '#2a7048', '#3f8f5a', '#64b07a'], ['#1d5246', '#276a58', '#3a8a70', '#5eae90'], ['#2a5a34', '#357040', '#4a8c50', '#72b070']];
function pine(v) {
  const [P1, P2, P3, P4] = PINE_PAL[v % 3];
  const p = new Pix(30, 54);
  p.rect(12, 42, 6, 11, TRUNK); p.vline(16, 42, 52, TRUNK_D); p.vline(17, 42, 52, TRUNK_D);
  const tier = (top, bottom, half) => {
    for (let y = top; y <= bottom; y++) {
      const k = (y - top) / (bottom - top), w = Math.round(2 + k * half);
      p.hline(15 - w, 14 + w, y, y > bottom - 3 ? P1 : P2);
      p.hline(15 - w, 15 - w + Math.max(1, Math.floor(w / 3)), y, P3);
    }
  };
  tier(18, 45, 13); tier(8, 32, 10); tier(0, 18, 7);
  [[11, 10], [9, 22], [7, 36], [12, 4]].forEach(([x, y]) => { p.set(x, y, P4); p.set(x + 1, y, P4); });
  return p.outline();
}
function bigtree() {
  const p = new Pix(84, 100);
  const B1 = '#6a4a30', B2 = '#7f5a3a', B3 = '#94704a';
  p.rect(30, 52, 24, 44, B2); p.rect(46, 52, 8, 44, B1); p.vline(33, 56, 92, B3); p.vline(40, 60, 90, B1);
  p.rows(90, [[[22, 30], [54, 62]], [[18, 29], [55, 66]], [[16, 26], [58, 68]], [[14, 22], [62, 70]]], B1);
  p.ellipse(42, 62, 6, 9, '#3a2418'); // 나무 구멍
  const L = ['#2a5f4a', '#357a5a', '#4a9a6a', '#78c48a'];
  p.ellipseBox(0, 20, 40, 40, L[1]); p.ellipseBox(44, 20, 40, 40, L[1]); p.ellipseBox(10, 0, 64, 50, L[1]);
  p.ellipseBox(6, 40, 72, 22, L[0]);
  p.ellipseBox(16, 6, 28, 20, L[2]); p.ellipseBox(4, 26, 18, 14, L[2]); p.ellipseBox(52, 10, 20, 14, L[2]);
  [[20, 10], [22, 9], [8, 30], [56, 14], [30, 20]].forEach(([x, y]) => p.set(x, y, L[3]));
  p.outline();
  // 별빛 (빛나는 점)
  [[18, 30], [60, 26], [40, 14], [30, 46], [66, 44], [12, 44], [48, 36]].forEach(([x, y]) => { p.set(x, y, '#fff6b0'); p.set(x + 1, y, '#ffe27a'); p.set(x, y + 1, '#ffe27a'); });
  return p;
}
function bush(v) {
  const p = new Pix(20, 14);
  const [G1, G2, G3] = TREE_PAL[v % 3];
  p.ellipseBox(1, 2, 18, 12, G2); p.ellipseBox(3, 2, 9, 6, G3); p.hline(3, 16, 12, G1);
  p.outline();
  if (v === 1) [[6, 6], [12, 5], [14, 9], [8, 9]].forEach(([x, y]) => p.set(x, y, '#c85adc'));
  if (v === 2) [[6, 6], [12, 5], [14, 9]].forEach(([x, y]) => p.set(x, y, '#ffffff'));
  return p;
}
function rock(v) {
  const p = new Pix(20, 15);
  const R = ['#8a8494', '#9a94a4', '#7a8478'][v % 3];
  p.ellipseBox(1, 2, 18, 12, R); p.ellipseBox(3, 2, 10, 6, light(R, 0.25)); p.hline(3, 16, 13, dark(R, 0.3));
  if (v === 2) { p.ellipseBox(4, 1, 10, 4, '#5f9a4a'); p.set(6, 2, '#86c06a'); }
  return p.outline();
}
function stump() {
  const p = new Pix(16, 12);
  p.rect(2, 4, 12, 7, TRUNK); p.ellipseBox(2, 1, 12, 6, '#c9a070'); p.ellipseBox(5, 2, 6, 3, '#b08a5a'); p.set(8, 3, '#8a6a46');
  p.vline(5, 7, 10, TRUNK_D); p.vline(10, 6, 10, TRUNK_D);
  return p.outline();
}
function log() {
  const p = new Pix(32, 13);
  p.rect(4, 2, 26, 9, TRUNK); p.hline(4, 29, 3, light(TRUNK, 0.2)); p.hline(4, 29, 9, TRUNK_D);
  p.ellipseBox(0, 1, 8, 11, '#c9a070'); p.ellipseBox(2, 3, 4, 6, '#b08a5a');
  p.set(14, 5, '#5f9a4a'); p.set(15, 5, '#5f9a4a'); p.set(22, 4, '#5f9a4a');
  return p.outline();
}
function reeds() {
  const p = new Pix(14, 16);
  [[3, 6], [6, 3], [9, 5], [11, 8]].forEach(([x, top]) => {
    p.vline(x, top, 15, '#4f8a3a');
    if (x !== 11) { p.rect(x, top, 1, 4, '#7a4a2a'); p.set(x, top - 1, '#4f8a3a'); }
  });
  p.set(2, 12, '#6aa84a'); p.set(12, 11, '#6aa84a');
  return p;
}
function flowerbed() {
  const p = new Pix(36, 18);
  p.rect(0, 6, 36, 12, '#9894a8'); p.rect(2, 7, 32, 8, '#6a4a30'); p.hline(0, 35, 6, '#b4b0c2'); p.hline(0, 35, 17, '#77738a');
  const cols = ['#f2a0c0', '#ffe27a', '#b8a6f0', '#ff9a7a', '#ffffff'];
  for (let i = 0; i < 9; i++) {
    const x = 4 + i * 3.6, y = 3 + (i % 2) * 3;
    p.vline(Math.round(x), y + 2, 13, '#4f9a45');
    p.ellipse(x + 0.5, y + 1, 1.8, 1.8, cols[i % 5]); p.set(Math.round(x), y + 1, '#ffd25a');
  }
  return p.outline();
}
function lamp() {
  const p = new Pix(12, 36);
  const I = '#3a3448', I2 = '#544c66';
  p.rect(3, 31, 6, 4, I); p.vline(5, 12, 31, I); p.vline(6, 12, 31, I2);
  p.rect(2, 4, 8, 9, I); p.rect(3, 5, 6, 7, '#ffe08a'); p.rect(4, 6, 4, 4, '#fff6c8');
  p.hline(1, 10, 3, I); p.hline(3, 8, 2, I); p.set(5, 1, I); p.set(6, 1, I);
  return p.outline();
}
function bench() {
  const p = new Pix(30, 18);
  const W1 = '#a8784a', W2 = '#8a5e3a', I = '#3a3448';
  p.rect(1, 2, 28, 3, W1); p.rect(1, 5, 28, 2, W2); p.hline(1, 28, 2, light(W1, 0.2));
  p.rect(0, 9, 30, 3, W1); p.hline(0, 29, 9, light(W1, 0.2)); p.hline(0, 29, 11, W2);
  p.rect(3, 2, 2, 15, I); p.rect(25, 2, 2, 15, I);
  return p.outline();
}
function pillar() {
  const p = new Pix(18, 42);
  const S1 = '#c8c4d8', S2 = '#a8a4b8', S3 = '#8a8698';
  p.rect(1, 34, 16, 7, S2); p.hline(1, 16, 34, S1);
  p.rect(3, 12, 12, 22, S1); p.vline(12, 12, 33, S2); p.vline(13, 12, 33, S2); p.vline(4, 12, 33, '#dedaea');
  p.rect(2, 9, 14, 3, S2); p.hline(2, 15, 9, S1);
  p.ellipse(9, 5, 4.5, 4.5, '#6a8af0'); p.ellipse(8, 4, 2, 2, '#b8c8ff'); p.set(7, 3, '#ffffff');
  [5, 8, 11].forEach(y => p.hline(3, 14, 16 + y * 1.5, S3));
  return p.outline();
}
function fountain() {
  const p = new Pix(68, 54);
  const S1 = '#c8c4d8', S2 = '#a8a4b8', S3 = '#8a8698';
  p.ellipse(34, 38, 33, 15, S2); p.ellipse(34, 36, 33, 14, S1);
  p.ellipse(34, 37, 28, 11, '#3f7fc0'); p.ellipse(34, 39, 24, 8, '#3672b4');
  p.ellipse(34, 52, 30, 2, S3);
  for (let x = 3; x < 66; x += 6) p.set(x, 37 + Math.round(Math.sqrt(Math.max(0, 1 - ((x - 34) / 33) ** 2)) * 12), S3);
  [[18, 34], [46, 40], [28, 42], [40, 33]].forEach(([x, y]) => p.hline(x, x + 4, y, '#8cc0ec'));
  // 가운데 기둥과 위 그릇
  p.rect(30, 16, 8, 22, S1); p.vline(36, 16, 37, S2); p.vline(37, 16, 37, S2);
  p.ellipse(34, 16, 12, 4, S2); p.ellipse(34, 15, 12, 3.5, S1); p.ellipse(34, 15, 9, 2.2, '#5592cf');
  p.rect(32, 4, 4, 11, S1); p.ellipse(34, 4, 3.5, 3.5, '#6a8af0'); p.set(33, 3, '#d8e4ff');
  // 물줄기
  [[25, 18], [23, 22], [22, 27], [43, 18], [45, 22], [46, 27]].forEach(([x, y]) => { p.set(x, y, '#a8d4f2'); p.set(x, y + 1, '#d8ecff'); });
  return p.outline();
}
function well() {
  const p = new Pix(30, 34);
  const S1 = '#a8a4b8', S2 = '#8a8698', W = '#8a5e3a';
  p.rect(2, 18, 26, 14, S1); p.ellipse(15, 18, 13, 4, S2); p.ellipse(15, 18, 10, 2.6, '#243a5a');
  for (let y = 21; y < 32; y += 4) p.hline(2, 27, y, S2);
  p.rect(3, 6, 2, 14, W); p.rect(25, 6, 2, 14, W);
  p.rows(0, [[13, 16], [10, 19], [7, 22], [4, 25], [1, 28], [1, 28]], '#a83a3a'); p.hline(1, 28, 5, '#7a2828');
  p.hline(5, 25, 10, '#5a3a26'); p.rect(14, 10, 2, 5, '#6a6478');
  return p.outline();
}

// ── 건물 ──
function bricks(p, x0, y0, w, h, base, line, rowH = 5, bw = 10) {
  p.rect(x0, y0, w, h, base);
  for (let y = y0; y < y0 + h; y++) {
    const row = Math.floor((y - y0) / rowH);
    if ((y - y0) % rowH === 0) { p.hline(x0, x0 + w - 1, y, line); continue; }
    for (let x = x0 + ((row % 2) * bw) / 2; x < x0 + w; x += bw) p.set(Math.round(x), y, line);
  }
}
function archWindow(p, x, y, w, h, glass = '#7fa8e8', frame = '#5a4a3a') {
  const r = w / 2;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const inArch = j >= r || Math.hypot(i + 0.5 - r, j + 0.5 - r) <= r;
    if (!inArch) continue;
    const edge = i === 0 || i === w - 1 || j === h - 1 || (j < r && Math.hypot(i + 0.5 - r, j + 0.5 - r) > r - 1.2);
    p.set(x + i, y + j, edge ? frame : glass);
  }
  p.vline(x + Math.floor(w / 2), y + 2, y + h - 2, frame);
  p.hline(x + 1, x + w - 2, y + Math.floor(h * 0.6), frame);
  p.set(x + 2, y + Math.ceil(r), light(glass, 0.6)); p.set(x + 2, y + Math.ceil(r) + 1, light(glass, 0.6));
}
function rectWindow(p, x, y, w, h, glass, frame) {
  p.rect(x, y, w, h, frame); p.rect(x + 1, y + 1, w - 2, h - 2, glass);
  p.vline(x + Math.floor(w / 2), y + 1, y + h - 2, frame); p.hline(x + 1, x + w - 2, y + Math.floor(h / 2), frame);
  p.set(x + 2, y + 2, light(glass, 0.5));
}
function door(p, x, y, w, h, wood = '#8a5e3a', arch = true) {
  const r = w / 2;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (arch && j < r && Math.hypot(i + 0.5 - r, j + 0.5 - r) > r) continue;
    p.set(x + i, y + j, (i % 5 === 0 && i > 0 && i < w - 1) ? dark(wood, 0.25) : wood);
  }
  p.vline(x + Math.floor(w / 2), y + 3, y + h - 1, dark(wood, 0.4));
  p.set(x + Math.floor(w / 2) - 3, y + Math.floor(h * 0.6), '#ffd25a'); p.set(x + Math.floor(w / 2) + 2, y + Math.floor(h * 0.6), '#ffd25a');
}
function roofRows(p, x0, x1, y0, y1, inset, base, line) {
  for (let y = y0; y <= y1; y++) {
    const k = (y1 - y) / Math.max(1, y1 - y0), a = Math.round(x0 + inset * k), b = Math.round(x1 - inset * k);
    p.hline(a, b, y, (y - y0) % 4 === 0 ? line : base);
    if ((y - y0) % 4 === 2) for (let x = a + ((y >> 2) % 2) * 3; x <= b; x += 6) p.set(x, y, line);
  }
}
function banner(p, x, y, color) {
  p.hline(x - 1, x + 10, y, '#5a4a3a');
  p.rect(x, y + 1, 10, 18, color); p.vline(x + 9, y + 1, y + 18, dark(color, 0.3));
  p.rows(y + 19, [[[x, x + 3], [x + 6, x + 9]], [[x, x + 2], [x + 7, x + 9]]], color);
  p.ellipse(x + 5, y + 8, 2.6, 2.6, '#ffe27a'); p.set(x + 5, y + 8, '#ffffff');
}
const DEPTC = { alchemy: '#4cae64', magic: '#5a6fe6', magitech: '#e58a38' };

const WALL = { W1: '#e3dac8', WL: '#cfc4ae', WD: '#b8ad98', BASE: '#a89e8c' };
const SLATE = ['#3d4a78', '#2e385e'];
function shadeRight(p, x1, y0, y1, n, c) { for (let i = 0; i < n; i++) p.vline(x1 - i, y0, y1, c); }
function cone(p, cx, y0, y1, half, c, cl) { for (let y = y0; y <= y1; y++) { const w = Math.round((y - y0) / (y1 - y0) * half); p.hline(cx - w, cx + w - 1, y, (y - y0) % 4 === 0 ? cl : c); p.hline(cx - w, cx - w + Math.floor(w / 3), y, light(c, 0.12)); } }
function flag(p, x, y, color) { p.vline(x, y, y + 14, '#5a4a3a'); p.rows(y, [[x + 1, x + 8], [x + 1, x + 10], [x + 1, x + 9], [x + 1, x + 7]], color); }
function ivy(p, x, y, n, seed) { for (let i = 0; i < n; i++) { const a = (seed * 7 + i * 13) % 17, b = (seed * 5 + i * 11) % 23; p.ellipse(x + a, y + b, 3, 2.4, i % 3 ? '#4f8a3a' : '#5fae58'); } }
function steps(p, cx, y, w, n, colors = ['#c8c4d8', '#b4b0c4', '#9894a8']) { for (let i = 0; i < n; i++) { const ww = w + i * 8; p.rect(cx - ww / 2, y + i * 4, ww, 4, colors[i % 3]); p.hline(cx - ww / 2, cx + ww / 2 - 1, y + i * 4, light(colors[i % 3], 0.3)); } }
function crest(p, cx, cy) {
  p.rows(cy - 10, [[cx - 9, cx + 8], [cx - 9, cx + 8], [cx - 9, cx + 8], [cx - 9, cx + 8], [cx - 9, cx + 8], [cx - 9, cx + 8], [cx - 9, cx + 8], [cx - 8, cx + 7], [cx - 8, cx + 7], [cx - 7, cx + 6], [cx - 6, cx + 5], [cx - 5, cx + 4], [cx - 3, cx + 2], [cx - 1, cx]], '#3d4a78');
  p.rect(cx - 8, cy - 9, 8, 6, DEPTC.alchemy); p.rect(cx, cy - 9, 8, 6, DEPTC.magitech); p.rect(cx - 6, cy - 3, 12, 6, DEPTC.magic);
  [[0, -2], [-1, 0], [0, 0], [1, 0], [0, 1], [-2, 0], [2, 0], [0, -1]].forEach(([x, y]) => p.set(cx + x, cy + y, '#ffe27a'));
}

function academy() {
  const p = new Pix(416, 288);
  const { W1, WL, WD, BASE } = WALL, [ROOF, ROOFL] = SLATE;
  // 양쪽 날개 (2층)
  for (const [x0, x1] of [[30, 150], [266, 386]]) {
    bricks(p, x0, 150, x1 - x0, 136, W1, WL, 6, 14);
    roofRows(p, x0 - 6, x1 + 5, 106, 152, 20, ROOF, ROOFL);
    p.hline(x0, x1 - 1, 153, WD); p.hline(x0, x1 - 1, 154, WD);
    p.hline(x0, x1 - 1, 210, WD); p.hline(x0, x1 - 1, 211, BASE);
    for (let wx = x0 + 10; wx + 16 <= x1 - 4; wx += 27) { archWindow(p, wx, 166, 16, 32); archWindow(p, wx, 224, 16, 32); }
    for (let wx = x0 + 22; wx + 14 <= x1 - 10; wx += 40) { p.rect(wx, 118, 14, 18, W1); rectWindow(p, wx + 2, 122, 10, 12, '#8fb8f0', '#5a4a3a'); cone(p, wx + 7, 108, 120, 9, ROOF, ROOFL); }
    p.rect(x0, 278, x1 - x0, 8, BASE); p.hline(x0, x1 - 1, 278, WD);
  }
  ivy(p, 34, 240, 8, 1); ivy(p, 360, 236, 8, 2);
  // 양 끝 둥근 탑
  [[0, DEPTC.magic], [372, DEPTC.alchemy]].forEach(([tx, col]) => {
    bricks(p, tx + 2, 122, 40, 164, W1, WL, 6, 12);
    shadeRight(p, tx + 41, 122, 285, 5, WD); p.vline(tx + 3, 122, 285, light(W1, 0.3));
    cone(p, tx + 22, 52, 126, 26, ROOF, ROOFL);
    flag(p, tx + 22, 38, col);
    archWindow(p, tx + 14, 146, 14, 26); archWindow(p, tx + 14, 196, 14, 26); archWindow(p, tx + 14, 244, 14, 24);
    p.rect(tx + 2, 278, 40, 8, BASE);
  });
  // 시계탑 (가운데 건물 뒤)
  bricks(p, 180, 28, 56, 90, W1, WL, 6, 12); shadeRight(p, 235, 28, 117, 4, WD);
  cone(p, 208, 0, 32, 34, ROOF, ROOFL);
  p.vline(207, 0, 3, '#ffd25a');
  p.ellipse(208, 62, 17, 17, '#c9a24a'); p.ellipse(208, 62, 14, 14, '#fff8e4');
  for (let a = 0; a < 12; a++) p.set(Math.round(208 + Math.cos(a / 6 * Math.PI) * 11), Math.round(62 + Math.sin(a / 6 * Math.PI) * 11), '#5a4a3a');
  p.vline(208, 53, 62, '#3a2418'); p.hline(208, 215, 62, '#3a2418');
  archWindow(p, 200, 88, 16, 22, '#8fb8f0');
  // 가운데 건물 (박공 지붕)
  bricks(p, 148, 112, 120, 174, W1, WL, 6, 14); shadeRight(p, 267, 112, 285, 4, WD);
  for (let y = 64; y <= 116; y++) { const w = Math.round((y - 64) / 52 * 68); p.hline(208 - w, 207 + w, y, (y - 64) % 4 === 0 ? ROOFL : ROOF); }
  for (let y = 74; y <= 112; y++) { const w = Math.round((y - 74) / 38 * 50); p.hline(208 - w, 207 + w, y, W1); }
  p.hline(140, 275, 116, WD); p.hline(140, 275, 117, BASE);
  // 장미창
  p.ellipse(208, 96, 13, 13, '#5a4a3a');
  const glassC = ['#e8604a', '#5a6fe6', '#4cae64', '#e8c25a', '#b86ad8', '#e58a38'];
  for (let a = 0; a < 6; a++) for (let rr = 3; rr < 12; rr++) { const t = (a + 0.5) / 6 * Math.PI * 2; p.ellipse(208 + Math.cos(t) * rr * 0.75, 96 + Math.sin(t) * rr * 0.75, 2.4, 2.4, glassC[a]); }
  p.ellipse(208, 96, 3, 3, '#fff6c8');
  crest(p, 208, 146);
  banner(p, 156, 132, DEPTC.alchemy); banner(p, 250, 132, DEPTC.magitech);
  archWindow(p, 154, 176, 16, 34); archWindow(p, 246, 176, 16, 34);
  // 정문
  p.rect(176, 206, 64, 80, BASE); p.rect(178, 208, 60, 4, light(BASE, 0.25));
  door(p, 184, 216, 48, 70, '#7a4e30');
  p.hline(184, 231, 230, '#c9a24a'); p.hline(184, 231, 262, '#c9a24a');
  p.rect(148, 278, 120, 8, BASE);
  p.outline();
  steps(p, 208, 276, 64, 3);
  return p;
}
function dormhouse() {
  const p = new Pix(224, 172);
  const B = '#b0705a', BL = '#965a48', ROOF = '#8a3b3b', ROOFL = '#6e2c2e', TRIM = '#e8dcc4';
  for (const cx of [38, 176]) { p.rect(cx, 4, 14, 40, '#8a5a4a'); p.rect(cx - 2, 2, 18, 4, '#6a4038'); }
  bricks(p, 6, 84, 212, 86, B, BL, 5, 10); shadeRight(p, 217, 92, 169, 3, BL);
  roofRows(p, 0, 223, 18, 90, 50, ROOF, ROOFL);
  p.hline(0, 223, 90, TRIM); p.hline(0, 223, 91, TRIM);
  for (const dx of [46, 100, 154]) {
    p.rect(dx, 42, 24, 30, TRIM); rectWindow(p, dx + 3, 48, 18, 18, '#ffd98a', '#7a4a3a');
    for (let y = 30; y <= 44; y++) { const w = Math.round((y - 30) / 14 * 15); p.hline(dx + 12 - w, dx + 11 + w, y, ROOFL); }
  }
  for (const wx of [16, 48, 156, 188]) {
    rectWindow(p, wx, 98, 20, 18, '#ffd98a', '#6a3a2a');
    p.rect(wx - 1, 117, 22, 3, '#7a4a2a'); [2, 6, 10, 14, 18].forEach((d, i) => p.set(wx + d, 116, ['#f2a0c0', '#ffe27a', '#ffffff'][i % 3]));
    rectWindow(p, wx, 134, 20, 18, '#ffd98a', '#6a3a2a');
  }
  // 현관
  p.rect(82, 94, 60, 76, TRIM);
  p.rect(98, 98, 28, 14, '#7a4a2a'); p.ellipse(112, 105, 4, 4, '#ffe27a'); p.ellipse(113, 104, 3, 3, '#7a4a2a'); // 달 간판
  p.rows(116, [[76, 147], [77, 146], [78, 145], [78, 145], [79, 144]], '#4a6a8a');
  for (let x = 78; x < 146; x += 8) p.vline(x, 117, 120, '#6a8aaa');
  [86, 132].forEach(x => { p.rect(x, 121, 6, 46, '#f4ecdc'); p.vline(x + 5, 121, 166, '#d0c4ac'); });
  door(p, 100, 128, 24, 42, '#6a8a4a');
  p.outline();
  steps(p, 112, 166, 32, 2);
  return p;
}
function library() {
  const p = new Pix(224, 176);
  const S1 = '#e6d6b0', SL = '#d0bd92', SD = '#bba67c', COL = '#f4ead0';
  p.ellipse(112, 40, 26, 24, '#5aa08a'); p.ellipse(104, 32, 10, 10, '#78c0a8'); p.rect(86, 40, 52, 10, '#5aa08a');
  p.rect(108, 6, 8, 12, '#4a8a74'); p.ellipse(112, 6, 4, 4, '#e8c25a');
  for (let y = 40; y <= 82; y++) { const w = Math.round((y - 40) / 42 * 106); p.hline(112 - w, 111 + w, y, (y - 40) % 5 === 0 ? SD : S1); }
  for (let y = 52; y <= 78; y++) { const w = Math.round((y - 52) / 26 * 70); p.hline(112 - w, 111 + w, y, SL); }
  // 책 문양
  p.rect(100, 62, 11, 12, '#8a3b3b'); p.rect(113, 62, 11, 12, '#3d4a78'); p.vline(112, 61, 74, '#e8c25a'); p.hline(101, 110, 64, '#f4ead0'); p.hline(114, 123, 64, '#f4ead0');
  p.rect(6, 82, 212, 12, SL); p.hline(6, 217, 82, COL); p.hline(6, 217, 93, SD);
  bricks(p, 12, 94, 200, 72, S1, SL, 8, 20); shadeRight(p, 211, 94, 165, 3, SD);
  for (const wx of [18, 190]) archWindow(p, wx, 104, 16, 44, '#c8a860', '#6a4a30');
  for (const wx of [54, 156]) archWindow(p, wx, 108, 14, 40, '#c8a860', '#6a4a30');
  for (const cx of [40, 72, 142, 174]) {
    p.rect(cx, 96, 10, 66, COL); p.vline(cx + 8, 96, 161, SL); p.vline(cx + 9, 96, 161, SD); p.vline(cx + 2, 96, 161, '#fffaf0');
    p.rect(cx - 2, 94, 14, 4, SL); p.rect(cx - 2, 160, 14, 4, SL);
  }
  p.rect(92, 112, 40, 54, SD); door(p, 96, 118, 32, 48, '#6a3a2a');
  p.rect(6, 162, 212, 6, SD);
  p.outline();
  steps(p, 112, 164, 96, 3);
  return p;
}
function dining() {
  const p = new Pix(208, 160);
  const PL = '#efe6d2', BM = '#6a4a30', ROOF = '#a8483a', ROOFL = '#86362c';
  p.rect(150, 0, 14, 40, '#8a6a5a'); p.rect(148, 0, 18, 3, '#5a4038');
  p.ellipse(158, -4, 8, 4, '#e8e4f0'); p.ellipse(168, -8, 6, 3, '#d8d4e4');
  roofRows(p, 0, 207, 18, 84, 40, ROOF, ROOFL);
  p.rect(8, 82, 192, 76, PL);
  for (let x = 8; x <= 200; x += 24) p.rect(x, 82, 3, 76, BM);
  [82, 118, 155].forEach(y => p.rect(8, y, 192, 3, BM));
  for (let x = 8; x < 200; x += 48) for (let i = 0; i < 24; i++) { p.set(x + 3 + i, 117 - Math.round(i * 34 / 24), BM); p.set(x + 4 + i, 117 - Math.round(i * 34 / 24), BM); }
  // 가운데 박공
  for (let y = 52; y <= 86; y++) { const w = Math.round((y - 52) / 34 * 40); p.hline(104 - w, 103 + w, y, (y - 52) % 4 === 0 ? ROOFL : ROOF); }
  for (let y = 62; y <= 84; y++) { const w = Math.round((y - 62) / 22 * 28); p.hline(104 - w, 103 + w, y, PL); }
  p.vline(104, 62, 84, BM); p.hline(80, 127, 84, BM);
  for (const wx of [20, 44, 140, 164]) { rectWindow(p, wx, 90, 18, 22, '#ffd98a', BM); rectWindow(p, wx, 126, 18, 22, '#ffd98a', BM); }
  p.rect(90, 96, 28, 16, '#7a4a2a'); p.ellipse(104, 105, 7, 4, '#f4ead0'); p.rect(97, 100, 14, 5, '#f4ead0'); p.ellipse(104, 99, 4, 2, '#e58a38'); // 그릇 간판
  door(p, 92, 122, 24, 36, '#7a4e30');
  p.outline();
  steps(p, 104, 156, 28, 1);
  return p;
}
function greenhouse() {
  const p = new Pix(192, 132);
  const F = '#e8f0ec', GL = '#a8dcc8', HI = '#d8f4ea';
  for (let y = 8; y <= 64; y++) for (let x = 2; x < 190; x++) {
    const dx = (x + 0.5 - 96) / 94, dy = (y - 64) / 56;
    if (dx * dx + dy * dy > 1) continue;
    p.set(x, y, (x % 18 === 0 || y % 11 === 9) ? F : ((x + y) % 27 < 3 ? HI : GL));
  }
  p.rect(2, 64, 188, 56, GL);
  for (let x = 2; x < 190; x += 18) p.vline(x, 64, 119, F);
  p.hline(2, 189, 64, F); p.hline(2, 189, 90, F);
  for (let i = 0; i < 12; i++) { const x = 10 + i * 15.5; p.ellipse(x, 104, 7, 10, i % 2 ? '#4f9a45' : '#5fae58'); p.ellipse(x - 1, 98, 3, 4, '#7cc45e'); if (i % 3 === 0) p.set(x + 2, 100, '#f2a0c0'); if (i % 4 === 1) p.set(x - 2, 102, '#ffe27a'); }
  for (let i = 0; i < 5; i++) p.ellipse(30 + i * 34, 52, 8, 6, '#6aa84a');
  for (let y = 66; y < 118; y++) for (let x = 3; x < 189; x++) if ((x + y) % 31 < 2) p.set(x, y, HI);
  p.rect(0, 118, 192, 12, '#9894a8'); p.hline(0, 191, 118, '#b4b0c2');
  for (let x = 4; x < 188; x += 12) p.vline(x, 119, 129, '#77738a');
  p.rect(82, 74, 28, 56, F); door(p, 84, 76, 24, 54, '#4cae64', true);
  for (let y = 82; y < 126; y += 8) p.hline(85, 106, y, '#3a8a50');
  banner(p, 120, 72, DEPTC.alchemy); banner(p, 62, 72, DEPTC.alchemy);
  p.outline('#2a4a3a');
  return p;
}
function workshop() {
  const p = new Pix(176, 156);
  const B = '#7a5a50', BL = '#634840', M = '#6a7078', ML = '#555a62', OR = '#e58a38', CU = '#c87a3a';
  p.rect(128, 0, 14, 50, ML); p.rect(126, 0, 18, 4, '#3a3e46'); p.rect(30, 12, 10, 36, ML); p.rect(28, 10, 14, 4, '#3a3e46');
  p.ellipse(135, -3, 8, 4, '#d8d4e4'); p.ellipse(146, -8, 6, 3, '#c8c4d4');
  bricks(p, 6, 76, 164, 78, B, BL, 5, 10); shadeRight(p, 169, 76, 153, 3, BL);
  roofRows(p, 0, 175, 28, 80, 30, M, ML);
  for (let x = 8; x < 170; x += 8) p.set(x, 78, '#9aa0a8');
  const gx = 88, gy = 52;
  for (let a = 0; a < 10; a++) { const t = a / 10 * Math.PI * 2; p.ellipse(gx + Math.cos(t) * 15, gy + Math.sin(t) * 15, 3.5, 3.5, OR); }
  p.ellipse(gx, gy, 14, 14, OR); p.ellipse(gx, gy, 6, 6, '#3a2418'); p.ellipse(gx - 4, gy - 4, 3, 3, light(OR, 0.4));
  for (const wx of [16, 136]) { rectWindow(p, wx, 90, 24, 20, '#ffb870', '#3a2e2a'); rectWindow(p, wx, 120, 24, 18, '#ffb870', '#3a2e2a'); }
  p.rect(50, 82, 4, 72, CU); p.rect(50, 92, 12, 4, CU); p.ellipse(52, 110, 4, 4, '#e8a060');
  p.rect(60, 100, 56, 54, '#3a2e2a'); p.rect(62, 102, 52, 52, '#8a6a4a');
  for (let y = 108; y < 154; y += 9) p.hline(62, 113, y, ML);
  p.vline(88, 102, 153, '#5a4030');
  p.outline();
  return p;
}
function observatory() {
  const p = new Pix(112, 208);
  const S1 = '#d2cee0', S2 = '#b4b0c4', S3 = '#9894a8', D = '#4a5ab0', DL = '#6a7ad0';
  for (let y = 8; y <= 76; y++) for (let x = 4; x < 108; x++) {
    const dx = (x + 0.5 - 56) / 52, dy = (y - 76) / 68;
    if (dx * dx + dy * dy <= 1) p.set(x, y, x < 38 && y < 56 ? DL : D);
  }
  for (let y = 12; y <= 76; y++) p.hline(52, 59, y, '#22172b');
  p.rect(60, 20, 30, 7, '#8a8698'); p.rect(86, 17, 8, 13, '#6a6478');
  [[22, 36], [38, 20], [76, 40], [86, 60], [26, 60]].forEach(([x, y]) => { p.set(x, y, '#ffe27a'); p.set(x + 1, y, '#fff6c8'); });
  bricks(p, 12, 76, 88, 130, S1, S2, 6, 12);
  for (let i = 0; i < 6; i++) p.vline(99 - i, 76, 205, i < 3 ? S3 : S2);
  for (let i = 0; i < 3; i++) p.vline(13 + i, 76, 205, i === 0 ? S2 : light(S1, 0.2));
  p.rect(4, 76, 104, 6, S3); for (let x = 6; x < 106; x += 6) p.vline(x, 70, 76, S3); p.hline(4, 107, 70, S3);
  archWindow(p, 46, 92, 20, 30, '#8fb8f0');
  const st = [[0, -6], [1, -4], [-1, -4], [2, -2], [-2, -2], [5, -1], [-5, -1], [4, -1], [-4, -1], [3, -1], [-3, -1], [0, 0], [1, 1], [-1, 1], [2, 3], [-2, 3], [3, 4], [-3, 4], [0, 2]];
  st.forEach(([x, y]) => p.set(56 + x, 140 + y, '#ffe27a'));
  archWindow(p, 22, 128, 12, 20, '#8fb8f0'); archWindow(p, 78, 128, 12, 20, '#8fb8f0');
  p.rect(40, 164, 32, 42, S3); door(p, 44, 168, 24, 38, '#3a4a8a');
  banner(p, 20, 160, DEPTC.magic); banner(p, 82, 160, DEPTC.magic);
  p.outline();
  return p;
}
function gazebo() {
  const p = new Pix(72, 76);
  const R = '#4a8a8a', RL = '#3a6e70', W = '#f4ecdc';
  p.ellipse(36, 68, 34, 7, '#a8784a'); p.ellipse(36, 67, 32, 5.5, '#b4844f');
  [6, 22, 50, 66].forEach(x => { p.rect(x - 2, 30, 4, 38, W); p.vline(x + 1, 30, 67, '#d0c4ac'); });
  p.hline(6, 66, 56, W); p.hline(6, 66, 60, '#d0c4ac');
  for (let y = 4; y <= 32; y++) { const w = Math.round((y - 4) / 28 * 36); p.hline(36 - w, 35 + w, y, (y % 4 === 0) ? RL : R); }
  p.hline(0, 71, 32, RL); p.hline(0, 71, 33, RL);
  p.vline(35, 0, 4, '#e8c25a'); p.set(35, 0, '#fff6c8');
  return p.outline();
}
function statue() {
  const p = new Pix(34, 58);
  const BZ = '#6a9a8a', BZD = '#4f7a6c', BZL = '#8abcaa', S1 = '#c8c4d8', S2 = '#a8a4b8';
  p.rect(2, 40, 30, 17, S2); p.rect(4, 38, 26, 4, S1); p.hline(2, 31, 56, '#8a8698');
  p.rect(6, 44, 22, 8, '#b4b0c2'); p.hline(8, 25, 47, '#e8c25a');
  p.rows(14, [[13, 20], [12, 21], [12, 21], [11, 22], [11, 22], [10, 23], [10, 23], [9, 24], [9, 24], [8, 25], [8, 25], [7, 26], [7, 26], [7, 26], [6, 27], [6, 27], [6, 27], [6, 27], [6, 27], [6, 27], [6, 27], [6, 27], [6, 27], [6, 27]], BZ);
  p.ellipse(16.5, 9, 5, 5, BZ); p.rows(1, [[16, 17], [15, 18], [14, 19], [13, 20]], BZD);
  p.vline(25, 2, 38, BZD); p.vline(26, 2, 38, BZD); p.ellipse(26, 2, 3, 3, '#7ad0ff'); p.set(25, 1, '#ffffff');
  p.vline(20, 16, 36, BZD); p.vline(11, 18, 36, BZL);
  return p.outline();
}
const STALL_C = ['#d0473f', '#3d6ac0', '#4cae64', '#e8a040'];
function stall(v) {
  const p = new Pix(52, 50), c = STALL_C[v % 4];
  p.rect(4, 30, 44, 16, '#a8784a'); p.hline(4, 47, 30, '#c9a070'); p.hline(4, 47, 45, '#7a5236');
  [5, 45].forEach(x => p.rect(x, 14, 3, 34, '#7a5236'));
  for (let x = 2; x < 50; x++) { const stripe = Math.floor((x - 2) / 6) % 2; p.vline(x, 6, 18, stripe ? '#fff4e4' : c); }
  for (let x = 2; x < 50; x += 6) p.ellipse(x + 3, 19, 3, 2, Math.floor((x - 2) / 6) % 2 ? '#fff4e4' : c);
  p.hline(2, 49, 5, dark(c, 0.3));
  const goods = [['#e85a5a', '#ffe27a', '#7cc45e'], ['#7fa8e8', '#c85adc', '#5fe0d0'], ['#8a5a3a', '#e8c25a', '#f2a0c0'], ['#ffd98a', '#e58a38', '#ffffff']][v % 4];
  for (let i = 0; i < 7; i++) { const gx = 9 + i * 5.5; p.ellipse(gx, 28, 2.2, 2.2, goods[i % 3]); p.set(Math.round(gx) - 1, 27, '#ffffff'); }
  return p.outline();
}
function hedge() {
  const p = new Pix(32, 22);
  p.rect(0, 6, 32, 15, '#2f6b3a');
  for (let x = 0; x < 32; x += 6) p.ellipse(x + 3, 7, 4, 4, '#3f8a46');
  for (let i = 0; i < 14; i++) p.set((i * 7) % 31, 9 + (i * 5) % 10, '#5fae58');
  p.hline(0, 31, 20, '#24452a');
  return p.outline();
}
function fence() {
  const p = new Pix(32, 18);
  const Wd = '#c9a070', Wd2 = '#9a7448';
  [1, 15, 29].forEach(x => { p.rect(x, 3, 3, 14, Wd); p.vline(x + 2, 3, 16, Wd2); p.set(x + 1, 2, Wd); });
  p.rect(0, 6, 32, 2, Wd); p.rect(0, 11, 32, 2, Wd); p.hline(0, 31, 7, Wd2); p.hline(0, 31, 12, Wd2);
  return p.outline();
}
function dummy() {
  const p = new Pix(20, 34);
  p.rect(9, 18, 3, 15, '#7a5236'); p.rect(3, 12, 14, 3, '#7a5236');
  p.ellipseBox(4, 8, 12, 16, '#d8c070'); p.hline(5, 14, 16, '#b8a050');
  p.ellipse(10, 6, 4.5, 4.5, '#d8c070'); p.set(8, 5, '#3a2418'); p.set(11, 5, '#3a2418');
  p.ellipse(10, 15, 3, 3, '#d0473f'); p.ellipse(10, 15, 1.6, 1.6, '#ffffff');
  p.rect(6, 32, 9, 2, '#5a3a26');
  return p.outline();
}
function crate() {
  const p = new Pix(16, 16);
  p.rect(1, 3, 14, 12, '#a8784a'); p.rect(1, 3, 14, 2, '#c9a070'); p.vline(1, 3, 14, '#7a5236'); p.vline(14, 3, 14, '#7a5236'); p.hline(1, 14, 14, '#7a5236');
  for (let i = 0; i < 10; i++) p.set(3 + i, 5 + i, '#7a5236');
  return p.outline();
}
function barrel() {
  const p = new Pix(14, 18);
  p.ellipseBox(1, 2, 12, 15, '#9a6c42'); p.ellipseBox(2, 1, 10, 4, '#b4844f'); p.hline(1, 12, 6, '#555a62'); p.hline(1, 12, 13, '#555a62'); p.vline(4, 4, 15, '#b4844f');
  return p.outline();
}
function noticeboard() {
  const p = new Pix(36, 34);
  p.rect(5, 18, 3, 15, '#7a5236'); p.rect(28, 18, 3, 15, '#7a5236');
  p.rect(1, 3, 34, 20, '#7a5236'); p.rect(3, 5, 30, 16, '#c9a070');
  p.rows(0, [[4, 31], [2, 33], [1, 34]], '#8a3b3b');
  [[5, 7, '#fffaf0'], [14, 6, '#ffe8a0'], [23, 8, '#d8ecff'], [8, 13, '#ffd8e6']].forEach(([x, y, c]) => { p.rect(x, y, 7, 7, c); p.hline(x + 1, x + 5, y + 2, '#9894a8'); p.hline(x + 1, x + 4, y + 4, '#9894a8'); p.set(x + 3, y, '#d0473f'); });
  return p.outline();
}
function sakura(v) {
  const L = [['#b85a7a', '#d87898', '#f0a0bc', '#ffd8e6'], ['#c06a88', '#e08aa8', '#f6b4cc', '#ffe8f0']][v % 2];
  const p = new Pix(40, 50);
  p.rect(16, 30, 8, 16, '#5a3a3a'); p.vline(21, 30, 45, '#3e2626'); p.rows(45, [[[12, 16], [23, 27]], [[11, 15], [24, 28]]], '#3e2626');
  p.ellipseBox(1, 10, 18, 18, L[1]); p.ellipseBox(21, 10, 18, 18, L[1]); p.ellipseBox(4, 0, 32, 27, L[1]); p.ellipseBox(4, 21, 32, 12, L[0]);
  p.ellipseBox(8, 3, 14, 10, L[2]); p.ellipseBox(3, 13, 9, 8, L[2]); p.ellipseBox(24, 5, 9, 7, L[2]);
  [[10, 5], [12, 5], [6, 15], [26, 7], [18, 12], [30, 18]].forEach(([x, y]) => p.set(x, y, L[3]));
  return p.outline();
}
function flowerpot(v) {
  const p = new Pix(12, 14);
  p.rows(8, [[2, 9], [2, 9], [3, 8], [3, 8], [3, 8]], '#b8603a'); p.hline(1, 10, 7, '#d0784a');
  p.ellipse(6, 4, 4, 3.5, '#4f9a45');
  const c = ['#f2a0c0', '#ffe27a', '#b8a6f0'][v % 3];
  [[4, 3], [7, 2], [8, 5]].forEach(([x, y]) => p.set(x, y, c));
  return p.outline();
}

const MAKERS = {
  tree, pine, bush, rock, bigtree: () => bigtree(), stump: () => stump(), log: () => log(), reeds: () => reeds(),
  flowerbed: () => flowerbed(), lamp: () => lamp(), bench: () => bench(), pillar: () => pillar(), fountain: () => fountain(),
  well: () => well(), sign: () => signpost(), academy: () => academy(), dormhouse: () => dormhouse(), greenhouse: () => greenhouse(),
  workshop: () => workshop(), observatory: () => observatory(), library: () => library(), dining: () => dining(),
  gazebo: () => gazebo(), statue: () => statue(), stall, hedge: () => hedge(), fence: () => fence(), dummy: () => dummy(),
  crate: () => crate(), barrel: () => barrel(), noticeboard: () => noticeboard(), sakura, flowerpot,
};
const VARIANTS = new Set(['tree', 'pine', 'bush', 'rock', 'stall', 'sakura', 'flowerpot']);
const NV = { stall: 4, sakura: 2 };
export function objSprite(k, v = 0) { return MAKERS[k](VARIANTS.has(k) ? v % (NV[k] || 3) : 0); }
export const objKey = (k, v) => (VARIANTS.has(k) ? `${k}:${v % (NV[k] || 3)}` : k);
