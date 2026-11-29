// 기숙사 가구, 채집 아이콘, 몬스터 (3/4 탑다운 시점)
import { Pix, dark, light, rng, OUTLINE } from './engine.js';

export const WOOD = { top: '#b67d50', front: '#8a5a3a', dark: '#62402c', light: '#d39a69' };
const GOLD = '#e8b84f', GOLD_D = '#b07f2e';
const BOOKS = ['#b84a4a', '#3f6fb8', '#4f9a5a', '#c9a24a', '#7a4fa8', '#d07a3a', '#2f8c8c', '#a64a7a', '#e0d6c0'];

function overlay(base, top) { return base.blit(top.outline(), 0, 0); }

export function bed(Q = '#a35a96') {
  const p = new Pix(38, 52);
  // 헤드보드
  p.rows(0, [[6, 31], [4, 33]], WOOD.front);
  p.rect(2, 2, 34, 10, WOOD.front);
  p.rect(6, 3, 26, 7, WOOD.top);
  p.hline(6, 31, 3, WOOD.light);
  p.rect(2, 0, 3, 13, WOOD.dark); p.rect(33, 0, 3, 13, WOOD.dark);
  p.vline(2, 0, 12, WOOD.front); p.vline(33, 0, 12, WOOD.front);
  p.set(17, 5, GOLD); p.set(18, 5, GOLD); p.set(17, 6, GOLD_D); p.set(18, 6, GOLD_D);
  // 매트리스, 베개
  p.rect(3, 12, 32, 29, '#efe8f2');
  p.vline(34, 12, 40, '#cfc4dc');
  p.rect(9, 13, 20, 7, '#fbf8ff');
  p.hline(9, 28, 19, '#dcd2e8'); p.vline(28, 13, 19, '#e6ddef');
  [[9, 13], [28, 13], [9, 19], [28, 19]].forEach(([x, y]) => p.set(x, y, '#efe8f2'));
  // 이불
  p.rect(3, 22, 32, 19, Q);
  p.hline(3, 34, 22, '#f7f2fa');
  p.rect(3, 23, 32, 2, light(Q, 0.22));
  p.hline(3, 34, 25, dark(Q, 0.15));
  p.rect(33, 23, 2, 18, dark(Q, 0.2));
  const r = rng(7);
  for (let y = 28; y <= 38; y += 5) for (let x = 6 + ((y / 5) % 2) * 4; x <= 31; x += 8) {
    p.set(x, y, GOLD); p.set(x - 1, y, light(Q, 0.35)); p.set(x + 1, y, light(Q, 0.35)); p.set(x, y - 1, light(Q, 0.35)); p.set(x, y + 1, light(Q, 0.35));
  }
  // 이불 앞면, 침대 프레임
  p.rect(3, 41, 32, 2, dark(Q, 0.25));
  p.rect(3, 43, 32, 5, WOOD.front);
  p.hline(3, 34, 43, WOOD.top);
  p.hline(3, 34, 47, WOOD.dark);
  p.rect(3, 48, 3, 2, WOOD.dark); p.rect(32, 48, 3, 2, WOOD.dark);
  return p.outline();
}

export function bookshelf(seed = 3) {
  const p = new Pix(32, 54);
  const r = rng(seed);
  p.rect(1, 0, 30, 4, WOOD.top);
  p.hline(1, 30, 0, WOOD.light);
  p.rect(1, 4, 30, 49, WOOD.front);
  p.vline(1, 4, 52, WOOD.light);
  p.vline(30, 4, 52, WOOD.dark);
  const bays = [[7, 18], [22, 33], [37, 48]];
  bays.forEach(([t, b], bi) => {
    p.rect(4, t, 24, b - t + 1, '#45291f');
    p.hline(4, 27, t, '#331d17');
    let x = 4;
    while (x < 27) {
      if (bi === 1 && x > 18) { // 수정구와 받침
        p.rect(21, b - 1, 5, 2, GOLD_D);
        p.ellipseBox(20, b - 8, 7, 7, '#8fb8ee');
        p.set(22, b - 7, '#ffffff'); p.set(21, b - 6, '#d6e8ff'); p.set(24, b - 4, '#c6a6f0');
        break;
      }
      if (bi === 2 && x > 17) { // 눕혀 쌓은 책
        [['#b84a4a', 0], ['#3f6fb8', 1], ['#c9a24a', 0]].forEach(([c, o], k) => {
          p.rect(19 + o, b - 2 - k * 3, 8, 3, c); p.hline(19 + o, 26 + o, b - 2 - k * 3, light(c, 0.3));
        });
        break;
      }
      const w = 2 + Math.floor(r() * 2);
      const h = 7 + Math.floor(r() * 4);
      if (r() < 0.12) { x += 1; continue; }
      const c = BOOKS[Math.floor(r() * BOOKS.length)];
      p.rect(x, b - h + 1, w, h, c);
      p.vline(x, b - h + 1, b, light(c, 0.3));
      p.hline(x, x + w - 1, b - h + 3, dark(c, 0.35));
      if (w === 3) p.set(x + 1, b - h + 6, GOLD);
      x += w;
    }
  });
  p.rect(4, 19, 24, 2, WOOD.top); p.hline(4, 27, 20, WOOD.front);
  p.rect(4, 34, 24, 2, WOOD.top); p.hline(4, 27, 35, WOOD.front);
  p.rect(4, 49, 24, 3, WOOD.top);
  p.hline(1, 30, 53, WOOD.dark);
  return p.outline();
}

export function desk() {
  const p = new Pix(40, 42);
  p.rect(1, 6, 38, 13, WOOD.top);
  p.hline(1, 38, 6, WOOD.light);
  p.hline(1, 38, 10, dark(WOOD.top, 0.08)); p.hline(1, 38, 14, dark(WOOD.top, 0.08));
  p.hline(1, 38, 19, WOOD.light);
  p.rect(1, 20, 38, 12, WOOD.front);
  p.rect(14, 22, 12, 7, WOOD.top); p.hline(14, 25, 28, WOOD.dark);
  p.set(19, 25, GOLD); p.set(20, 25, GOLD);
  p.rect(1, 32, 3, 8, WOOD.dark); p.rect(36, 32, 3, 8, WOOD.dark);
  p.outline();
  // 책상 위 소품 (각자 외곽선)
  const t = new Pix(40, 42);
  t.rect(5, 9, 12, 7, '#f5ecd6'); t.vline(10, 9, 15, '#c9b48e'); t.vline(11, 9, 15, '#e3d6b6');
  [11, 13].forEach(y => { t.hline(6, 9, y, '#a89a80'); t.hline(12, 15, y, '#a89a80'); });
  t.rect(4, 15, 14, 1, '#7a3b3b');
  const t2 = new Pix(40, 42);
  t2.rect(21, 7, 4, 7, '#e5f2f7'); t2.rect(21, 10, 4, 4, '#e0527a'); t2.set(21, 10, '#f58aa8');
  t2.rect(22, 5, 2, 2, '#a8774f');
  t2.set(22, 8, '#ffffff');
  const t3 = new Pix(40, 42);
  t3.rect(29, 11, 5, 2, GOLD_D); t3.rect(30, 5, 3, 6, '#f3ead2'); t3.vline(32, 5, 10, '#d8cba8');
  const t4 = new Pix(40, 42);
  t4.rect(18, 12, 2, 3, '#2a2040'); t4.set(19, 10, '#f3ead2'); t4.set(19, 9, '#f3ead2'); t4.set(20, 8, '#f3ead2');
  [t, t2, t3, t4].forEach(o => overlay(p, o));
  p.set(31, 3, '#ffd25a'); p.set(31, 4, '#ff8a3a'); p.set(30, 4, '#ffd25a'); p.set(31, 2, '#fff1a8');
  return p;
}

export function chair(C = '#a35a96') {
  const p = new Pix(18, 26);
  p.rect(3, 0, 12, 11, WOOD.front);
  p.hline(3, 14, 0, WOOD.light);
  p.rect(5, 3, 2, 7, WOOD.dark); p.rect(11, 3, 2, 7, WOOD.dark);
  p.rect(2, 11, 14, 5, C); p.hline(2, 15, 11, light(C, 0.3)); p.hline(2, 15, 15, dark(C, 0.25));
  p.rect(2, 16, 14, 2, WOOD.front);
  p.rect(2, 18, 2, 6, WOOD.dark); p.rect(14, 18, 2, 6, WOOD.dark);
  return p.outline();
}

export function cauldron() {
  const p = new Pix(30, 32);
  p.rect(6, 25, 3, 4, '#2a2733'); p.rect(21, 25, 3, 4, '#2a2733');
  p.ellipseBox(3, 10, 24, 18, '#3a3646');
  p.ellipseBox(5, 12, 9, 12, '#4d485e');
  p.set(7, 14, '#6e6884'); p.set(7, 15, '#6e6884'); p.set(8, 13, '#6e6884');
  p.ellipseBox(3, 7, 24, 7, '#58536b');
  p.ellipseBox(5, 8, 20, 5, '#4ad06a');
  p.ellipseBox(7, 8, 14, 3, '#7ee88a');
  p.set(11, 9, '#d6ffc4'); p.set(17, 10, '#d6ffc4');
  p.outline();
  // 거품과 불
  [[10, 4], [16, 1], [19, 5]].forEach(([x, y], i) => {
    p.set(x, y, '#9cf08f'); p.set(x + 1, y, '#9cf08f'); p.set(x, y + 1, '#9cf08f'); p.set(x + 1, y + 1, '#5fc86f');
    if (i === 1) p.set(x, y, '#e6ffd8');
  });
  [[11, '#ff8a3a'], [13, '#ffd25a'], [15, '#ff8a3a'], [17, '#ffd25a'], [19, '#ff8a3a']].forEach(([x, c], i) => {
    p.vline(x, 28 + (i % 2), 30, c); p.set(x + 1, 30, '#ff5a3a');
  });
  return p;
}

export function rug(A = '#8f3f5f', B = '#d07a6a') {
  const p = new Pix(78, 36);
  p.ellipseBox(0, 0, 78, 36, '#4a2440');
  p.ellipseBox(2, 1, 74, 34, A);
  p.ellipseBox(6, 3, 66, 30, GOLD_D);
  p.ellipseBox(7, 4, 64, 28, B);
  p.ellipseBox(15, 8, 48, 20, A);
  p.ellipseBox(23, 11, 32, 14, light(B, 0.2));
  // 가운데 별
  const cx = 39, cy = 18;
  [[0, -4], [0, -3], [-1, -2], [0, -2], [1, -2], [-4, 0], [-3, 0], [-2, -1], [-2, 0], [-2, 1], [-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 0], [0, 1], [1, -1], [1, 0], [1, 1], [2, -1], [2, 0], [2, 1], [3, 0], [4, 0], [-1, 2], [0, 2], [1, 2], [0, 3], [0, 4]]
    .forEach(([dx, dy]) => p.set(cx + dx, cy + dy, GOLD));
  for (let a = 0; a < 16; a++) {
    const x = Math.round(39 + Math.cos(a / 16 * Math.PI * 2) * 30), y = Math.round(18 + Math.sin(a / 16 * Math.PI * 2) * 12.5);
    p.set(x, y, GOLD);
  }
  return p;
}

export function plant() {
  const p = new Pix(20, 30);
  p.rect(5, 20, 10, 8, '#c0663f');
  p.vline(13, 20, 27, '#9a4b2e'); p.vline(14, 20, 27, '#9a4b2e');
  p.rect(4, 18, 12, 3, '#d9824f'); p.hline(4, 15, 18, '#eca06a');
  p.ellipseBox(2, 8, 9, 9, '#3f8a46');
  p.ellipseBox(9, 7, 9, 10, '#3f8a46');
  p.ellipseBox(5, 2, 9, 11, '#4f9f4f');
  p.ellipseBox(6, 4, 5, 5, '#79c062'); p.ellipseBox(11, 9, 4, 4, '#79c062'); p.ellipseBox(3, 10, 4, 4, '#6ab35a');
  p.outline();
  p.set(13, 3, '#f2a0c0'); p.set(14, 2, '#f2a0c0'); p.set(15, 3, '#f2a0c0'); p.set(14, 4, '#f2a0c0'); p.set(14, 3, '#ffe27a');
  return p;
}

export function windowArch() {
  const p = new Pix(62, 48);
  // 창틀
  p.ellipseBox(9, 0, 44, 18, WOOD.front);
  p.rect(9, 9, 44, 30, WOOD.front);
  // 밤하늘
  const sky = (y) => y < 14 ? '#1c2150' : y < 24 ? '#262c63' : '#353a78';
  for (let y = 3; y <= 35; y++) for (let x = 12; x <= 49; x++) {
    const inArch = y >= 10 || (((x + 0.5 - 31) / 19) ** 2 + ((y + 0.5 - 10) / 7) ** 2 <= 1);
    if (inArch) p.set(x, y, sky(y));
  }
  [[16, 12], [25, 7], [44, 18], [19, 27], [38, 30], [46, 26], [28, 22], [15, 20]].forEach(([x, y], i) => {
    p.set(x, y, i % 3 ? '#cfd6ff' : '#ffffff');
  });
  p.ellipseBox(36, 6, 9, 9, '#fff2c2'); p.ellipseBox(39, 5, 8, 8, '#1c2150');
  p.rect(30, 3, 2, 33, WOOD.front); p.rect(12, 21, 38, 2, WOOD.front);
  p.hline(12, 49, 23, dark('#353a78', 0.2));
  // 창턱
  p.rect(7, 36, 48, 3, WOOD.top); p.hline(7, 54, 36, WOOD.light); p.rect(7, 39, 48, 2, WOOD.dark);
  p.outline();
  // 커튼
  const cur = new Pix(62, 48);
  const C = '#7d3f6a';
  for (let y = 0; y <= 44; y++) {
    const wL = y < 26 ? 11 : y < 30 ? 7 : 9 + Math.min(3, (y - 30) >> 2);
    for (let x = 0; x < wL; x++) cur.set(x, y, (x % 4 === 2) ? dark(C, 0.2) : (x % 4 === 0 ? light(C, 0.12) : C));
    for (let x = 0; x < wL; x++) cur.set(61 - x, y, (x % 4 === 2) ? dark(C, 0.3) : C);
  }
  cur.rect(0, 26, 9, 2, GOLD); cur.rect(53, 26, 9, 2, GOLD_D);
  cur.hline(0, 61, 0, GOLD_D);
  return p.blit(cur.outline(), 0, 0);
}

export function potionShelf() {
  const p = new Pix(36, 24);
  p.rect(0, 17, 36, 2, WOOD.top); p.rect(0, 19, 36, 2, WOOD.front);
  p.rect(4, 21, 2, 2, WOOD.dark); p.rect(30, 21, 2, 2, WOOD.dark);
  p.outline();
  const bottle = (x, y, w, h, liquid, neck = true) => {
    const b = new Pix(36, 24);
    b.ellipseBox(x, y + (neck ? 3 : 0), w, h - (neck ? 3 : 0), '#cfe7f2');
    const ly = y + (neck ? 3 : 0) + Math.floor((h - (neck ? 3 : 0)) * 0.4);
    for (let yy = ly; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (b.get(xx, yy)) b.set(xx, yy, liquid);
    for (let yy = ly + 1; yy < y + h; yy++) b.tint(x + w - 2, yy, dark(liquid, 0.25));
    b.hline(x, x + w - 1, ly, light(liquid, 0.35));
    b.tint(x + 1, ly - 2, '#ffffff');
    if (neck) { const nx = x + (w >> 1) - 1; b.rect(nx, y + 1, 2, 3, '#cfe7f2'); b.rect(nx, y, 2, 1, '#a8774f'); }
    return b.outline();
  };
  p.blit(bottle(2, 6, 8, 11, '#e0525a'), 0, 0);
  p.blit(bottle(12, 2, 5, 15, '#4f86e0'), 0, 0);
  p.blit(bottle(19, 9, 5, 8, '#55c86a'), 0, 0);
  p.blit(bottle(26, 5, 8, 12, '#9a5bd6'), 0, 0);
  return p;
}

export function chest() {
  const p = new Pix(26, 22);
  p.rows(0, [[3, 22], [1, 24]], WOOD.top);
  p.rect(1, 2, 24, 5, WOOD.top); p.hline(3, 22, 0, WOOD.light);
  p.hline(1, 24, 6, WOOD.dark);
  p.rect(1, 7, 24, 13, WOOD.front);
  p.hline(1, 24, 19, WOOD.dark);
  [5, 19].forEach(x => { p.rect(x, 0, 2, 20, GOLD_D); p.vline(x, 0, 19, GOLD); });
  p.rect(11, 5, 4, 6, GOLD); p.set(12, 7, '#2a1b2e'); p.set(12, 8, '#2a1b2e'); p.vline(14, 5, 10, GOLD_D);
  return p.outline();
}

export function crystalBall() {
  const p = new Pix(16, 22);
  p.rows(13, [[5, 10], [4, 11], [3, 12], [3, 12], [2, 13], [2, 13]], GOLD_D);
  p.hline(4, 11, 13, GOLD);
  p.hline(2, 13, 18, '#7a5a2a');
  p.ellipseBox(2, 0, 12, 13, '#8fb8ee');
  p.ellipseBox(4, 3, 8, 8, '#a9c8f4');
  p.set(7, 6, '#c6a6f0'); p.set(8, 6, '#c6a6f0'); p.set(8, 7, '#d6e8ff'); p.set(9, 5, '#d6e8ff');
  p.set(5, 2, '#ffffff'); p.set(4, 3, '#ffffff'); p.set(5, 3, '#e6f0ff');
  p.vline(12, 4, 9, '#6d93cf');
  return p.outline();
}

export function banner(C = '#d0473f', emblem = 'flame') {
  const p = new Pix(16, 28);
  p.rect(0, 0, 16, 2, WOOD.dark); p.set(0, 0, GOLD); p.set(15, 0, GOLD);
  p.rect(2, 2, 12, 20, C);
  p.rows(22, [[[2, 6], [9, 13]], [[2, 5], [10, 13]], [[2, 4], [11, 13]]], C);
  p.vline(2, 2, 24, light(C, 0.2)); p.vline(13, 2, 24, dark(C, 0.25));
  p.hline(2, 13, 3, GOLD); p.hline(2, 13, 20, GOLD_D);
  const E = {
    flame: ['..y..', '.yy..', '.yyy.', 'yyoyy', 'yoooy', '.yoy.'],
    star: ['..y..', '..y..', 'yyyyy', '.yyy.', '.y.y.', '.....'],
    leaf: ['...yy', '..yyy', '.yyy.', 'yyo..', 'yo...', 'y....'],
    eye: ['.....', '.yyy.', 'yyoyy', 'yoooy', '.yyy.', '.....'],
    gear: ['y.y.y', '.yyy.', 'yy.yy', '.yyy.', 'y.y.y', '.....'],
    flask: ['.yyy.', '..y..', '..y..', '.yoy.', 'yoooy', 'yyyyy'],
  }[emblem];
  p.grid(5, 9, E, { y: GOLD, o: '#fff3b0' });
  return p.outline();
}

export function floatingCandle() {
  const p = new Pix(6, 14);
  p.rect(1, 5, 4, 8, '#f3ead2'); p.vline(4, 5, 12, '#d8cba8'); p.set(1, 6, '#ffffff');
  p.set(2, 4, '#f3ead2');
  p.outline();
  p.set(2, 1, '#fff1a8'); p.set(2, 2, '#ffd25a'); p.set(3, 2, '#ffd25a'); p.set(2, 3, '#ff8a3a');
  return p;
}

// 마법 램프: 받침, 기둥, 빛나는 갓
export function lamp() {
  const p = new Pix(14, 38);
  p.rect(3, 34, 8, 3, '#62402c'); p.hline(3, 10, 34, '#8a5a3a');
  p.rect(6, 14, 2, 20, '#b07f2e'); p.vline(6, 14, 33, '#e8b84f');
  p.rows(4, [[5, 8], [4, 9], [3, 10], [2, 11], [1, 12], [1, 12], [1, 12], [2, 11], [3, 10]], '#f3dc8a');
  p.hline(1, 12, 10, '#d8b85a'); p.hline(2, 11, 12, '#c9a44a');
  p.rect(4, 5, 2, 4, '#fff6d0');
  p.rect(5, 13, 4, 2, '#e8b84f');
  p.outline();
  p.set(6, 2, '#fff3b0'); p.set(7, 2, '#fff3b0'); p.set(6, 1, '#ffe27a');
  return p;
}

// 벽시계: 나무 테두리, 시계판, 진자
export function clock() {
  const p = new Pix(20, 26);
  p.ellipseBox(1, 0, 18, 18, '#8a5a3a');
  p.ellipseBox(3, 2, 14, 14, '#fbf1dc');
  [[10, 3], [16, 9], [10, 15], [4, 9]].forEach(([x, y]) => p.set(x, y, '#3a2418'));
  p.vline(10, 5, 9, '#3a2418'); p.hline(10, 13, 9, '#3a2418');
  p.set(10, 9, '#b8475f');
  p.rect(8, 17, 4, 6, '#8a5a3a'); p.vline(10, 17, 21, '#b07f2e');
  p.ellipseBox(8, 20, 4, 4, '#e8b84f');
  p.set(5, 4, '#ffffff');
  return p.outline();
}

// ─── 채집 아이콘 (16x16) ───
export function icon(kind) {
  const p = new Pix(16, 16);
  if (kind.startsWith('fish:')) {
    const [, body, fin] = kind.split(':');
    p.ellipseBox(1, 5, 11, 7, body);
    p.rows(4, [[12, 13], [12, 14], [11, 15], [11, 15], [11, 15], [12, 14], [12, 13]], fin);
    p.rows(3, [[5, 7], [4, 8]], fin);
    p.hline(2, 10, 10, light(body, 0.35)); p.set(3, 7, '#1a1030'); p.set(5, 6, light(body, 0.6)); p.vline(7, 6, 10, dark(body, 0.2));
    return p.outline();
  }
  if (kind.startsWith('potion:')) {
    const L = kind.split(':')[1];
    p.ellipseBox(3, 6, 10, 9, '#cfe7f2'); p.rect(6, 3, 4, 4, '#cfe7f2'); p.rect(6, 1, 4, 2, '#a8774f');
    for (let y = 9; y < 16; y++) for (let x = 0; x < 16; x++) if (p.get(x, y) === '#cfe7f2') p.set(x, y, y === 9 ? light(L, 0.35) : L);
    p.set(5, 8, '#ffffff'); p.set(5, 9, '#ffffff');
    return p.outline();
  }
  if (kind === 'soup') {
    p.ellipseBox(1, 7, 14, 8, '#b8603a'); p.ellipseBox(2, 6, 12, 4, '#e8b060'); p.set(5, 7, '#f0d090'); p.set(9, 8, '#6aa84a'); p.set(11, 7, '#f0e6c8');
    [[5, 2], [8, 1], [11, 3]].forEach(([x, y]) => { p.set(x, y, '#e8e4f0'); p.set(x, y + 1, '#c8c4d8'); });
    return p.outline();
  }
  if (kind === 'sludge') {
    p.ellipseBox(2, 7, 12, 8, '#2a2438'); p.ellipseBox(4, 5, 6, 5, '#3a3448'); p.set(6, 7, '#5a5070'); p.set(10, 9, '#4a8a3a'); p.set(4, 11, '#6a4a8a');
    return p.outline();
  }
  if (kind === 'herb') {
    p.vline(8, 7, 14, '#3f7a3a');
    p.ellipseBox(2, 2, 7, 5, '#5fae4f'); p.ellipseBox(8, 1, 6, 6, '#5fae4f'); p.ellipseBox(4, 7, 5, 4, '#4f9a45'); p.ellipseBox(9, 7, 5, 4, '#4f9a45');
    p.set(4, 4, '#9ad87a'); p.set(10, 3, '#9ad87a'); p.set(8, 0, '#f2e27a');
  } else if (kind === 'crystal') {
    p.rows(1, [[8, 8], [7, 9], [7, 9], [6, 10], [6, 10], [6, 10], [6, 10], [6, 10], [6, 10], [7, 9]], '#8f7af0');
    p.rows(5, [[2, 3], [2, 4], [2, 4], [2, 4], [3, 4]], '#6fc4f0');
    p.rows(6, [[12, 13], [11, 13], [11, 13], [11, 13], [11, 12]], '#6fc4f0');
    p.vline(7, 3, 9, '#c8bcff'); p.vline(10, 3, 9, '#6650c0'); p.set(2, 6, '#d0f0ff'); p.set(12, 7, '#d0f0ff');
    p.rect(1, 11, 14, 4, '#7a7488'); p.hline(1, 14, 11, '#9a94a8');
  } else if (kind === 'fish') {
    p.ellipseBox(2, 5, 10, 7, '#6a9fd0');
    p.rows(5, [[12, 13], [12, 14], [11, 14], [11, 14], [12, 14], [12, 13], [13, 13]], '#4f7fb0');
    p.hline(3, 10, 10, '#c8dff0'); p.set(4, 7, '#1a1030'); p.set(6, 6, '#a8c8e8'); p.vline(7, 6, 10, '#5a8fc0');
  } else if (kind === 'mushroom') {
    p.rect(6, 8, 4, 6, '#f3ead2'); p.vline(9, 8, 13, '#d8cba8');
    p.ellipseBox(1, 2, 14, 9, '#d0473f');
    p.hline(2, 13, 9, '#9a2f2a');
    p.ellipseBox(4, 3, 3, 2, '#ffffff'); p.set(10, 4, '#ffffff'); p.set(11, 4, '#ffffff'); p.set(8, 6, '#ffffff');
  } else if (kind === 'feather') {
    for (let i = 0; i < 11; i++) { p.set(3 + i, 13 - i, '#e8d8b0'); p.set(4 + i, 13 - i, '#f5ead0'); p.set(4 + i, 12 - i, '#b7a6e0'); p.set(5 + i, 13 - i, '#8f7ad0'); }
    p.set(2, 14, '#a8774f'); p.set(1, 15, '#a8774f');
  } else if (kind === 'stardust') {
    [[7, 1], [7, 2], [6, 3], [7, 3], [8, 3], [3, 5], [4, 5], [5, 5], [6, 5], [7, 5], [8, 5], [9, 5], [10, 5], [11, 5], [5, 6], [6, 6], [7, 6], [8, 6], [9, 6], [5, 7], [6, 7], [7, 7], [8, 7], [9, 7], [4, 8], [5, 8], [9, 8], [10, 8], [4, 9], [10, 9]]
      .forEach(([x, y]) => p.set(x, y + 2, '#f5d36a'));
    p.set(7, 7, '#fff7c8'); p.set(7, 6, '#fff7c8');
    p.set(13, 2, '#fff7c8'); p.set(2, 13, '#fff7c8'); p.set(12, 13, '#f5d36a');
  } else if (kind === 'potion' || kind === 'bigpotion') {
    const big = kind === 'bigpotion', L = big ? '#e0405a' : '#f07088';
    if (big) { p.ellipseBox(2, 5, 12, 10, '#cfe7f2'); p.rect(6, 2, 4, 4, '#cfe7f2'); p.rect(6, 1, 4, 1, '#a8774f'); p.rect(5, 0, 6, 1, '#a8774f'); }
    else { p.ellipseBox(4, 7, 8, 8, '#cfe7f2'); p.rect(6, 4, 4, 4, '#cfe7f2'); p.rect(6, 2, 4, 2, '#a8774f'); }
    for (let y = big ? 9 : 10; y < 16; y++) for (let x = 0; x < 16; x++) if (p.get(x, y) === '#cfe7f2') p.set(x, y, y === (big ? 9 : 10) ? light(L, 0.35) : L);
    p.set(big ? 4 : 5, big ? 7 : 9, '#ffffff'); p.set(big ? 4 : 5, big ? 8 : 10, '#ffffff');
    if (big) [[12, 2], [13, 3]].forEach(([x, y]) => p.set(x, y, '#ffe27a'));
  } else if (kind === 'jelly') {
    p.ellipseBox(2, 5, 12, 9, '#6ad0b0'); p.rect(2, 9, 12, 4, '#6ad0b0');
    p.ellipseBox(4, 6, 5, 3, '#b8f0dc'); p.set(5, 7, '#ffffff');
    p.hline(3, 12, 12, '#4aa890'); p.set(8, 3, '#6ad0b0'); p.set(8, 2, '#6ad0b0');
  } else if (kind === 'spore') {
    p.rect(4, 6, 8, 8, '#e8dcc0'); p.hline(4, 11, 13, '#c9b48e'); p.rect(5, 3, 6, 3, '#a8774f');
    p.ellipseBox(5, 8, 6, 4, '#b48ae0');
    [[2, 2], [13, 3], [3, 10], [13, 9], [8, 1]].forEach(([x, y]) => p.set(x, y, '#d8c0ff'));
  }
  return p.outline();
}

// ─── 몬스터 ───
export function slime(C = '#6ad0b0') {
  const p = new Pix(24, 20);
  p.ellipseBox(1, 4, 22, 15, C);
  p.rect(1, 12, 22, 6, C);
  p.ellipseBox(1, 14, 22, 5, C);
  p.ellipseBox(3, 13, 18, 6, dark(C, 0.12));
  p.ellipseBox(5, 6, 8, 5, light(C, 0.3));
  p.set(6, 7, '#ffffff'); p.set(7, 7, '#ffffff'); p.set(6, 8, '#ffffff');
  p.rect(8, 10, 2, 3, '#1a1030'); p.rect(14, 10, 2, 3, '#1a1030');
  p.set(8, 10, '#ffffff'); p.set(14, 10, '#ffffff');
  p.hline(11, 12, 14, '#1a1030');
  p.set(6, 13, light('#ff7f9a', 0.2)); p.set(17, 13, light('#ff7f9a', 0.2));
  return p.outline();
}

export function shroomling() {
  const p = new Pix(22, 24);
  p.rect(7, 12, 8, 8, '#f3ead2'); p.vline(14, 12, 19, '#d8cba8');
  p.rect(6, 20, 3, 2, '#c9b48e'); p.rect(13, 20, 3, 2, '#c9b48e');
  p.ellipseBox(1, 1, 20, 13, '#8a52c8');
  p.hline(2, 19, 12, '#5f3592'); p.hline(3, 18, 13, '#5f3592');
  p.ellipseBox(4, 3, 4, 3, '#e6d8ff'); p.ellipseBox(13, 2, 3, 3, '#e6d8ff'); p.set(10, 7, '#e6d8ff'); p.set(16, 8, '#e6d8ff');
  p.set(9, 15, '#1a1030'); p.set(9, 16, '#1a1030'); p.set(12, 15, '#1a1030'); p.set(12, 16, '#1a1030');
  p.set(8, 17, '#f5a0a8'); p.set(13, 17, '#f5a0a8');
  return p.outline();
}
