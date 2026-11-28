// SD 캐릭터 (v0.9)
// 얼굴·눈·몸은 사용자가 승인한 레퍼런스 정면 픽셀 그대로 두고, 머리만 레이어로 새로 그린다.
// 순서: 뒷머리 → 얼굴/몸 → 앞머리(둥근 돔 + 앞머리 + 옆머리) → 장식 → 검은 외곽선 → 엘프 귀
// 좌표: 얼굴 기준 x 0~26 (가운데 13), 거울은 x → 26-x. 캔버스 여백은 트윈테일·만두머리·포니테일 자리.
import { Pix, dark, light, mix } from './engine.js';

export const W = 37, H = 37;
const DX = 5, DY = 3;

//  K 외곽선  h 머리  d 머리 가닥/그늘  D 가장 진함  L 머리 윤기  r 머리끈(학부색)
//  s 피부  t 피부 그늘  S 밝은 피부  W 흰자  g 회색 흰자  i 홍채  I 홍채 진함  l 홍채 밝음  p 눈밑
//  c 셔츠  C 셔츠 그늘  u/U/V 하의  z 신발
// 얼굴·몸 (왼쪽 절반, x 0~13). 12~15행 이마는 앞머리가 덮는다.
const FACE = {
  12: '......ssssssss',
  13: '......ssssssss',
  14: '......ssssssss',
  15: '......ssssssss',
  16: '......sKKKKsss', // 속눈썹
  17: '......KKgIIsss',
  18: '......KKWiisss',
  19: '......slWplsss',
  20: '.......stsssss', // 턱
  21: '........KKKKKK', // 턱 아래 선
  22: '........KKctCt', // ↓ 레퍼런스 몸
  23: '.......KKKcccr',
  24: '.......KKscKcc',
  25: '.......KsccKcc',
  26: '......KsccKuuu',
  27: '......KtcKUUUU',
  28: '.......KKVVUUV',
  29: '........KSsssK',
  30: '.........KssK.',
  31: '.........KzK..',
  32: '.........KKK..',
};

// 둥근 머리 윤곽: [행, 왼쪽 끝 x] (오른쪽은 거울)
const DOME = [[1, 10], [2, 8], [3, 6], [4, 5], [5, 4], [6, 3], [7, 3], [8, 2], [9, 2], [10, 2], [11, 2], [12, 2]];

// 앞머리 끝 행 (x 6~13, 거울). swept 는 x 6~20 전체.
const BANGS = {
  clump: [16, 15, 15, 14, 13, 14, 15, 15], // 덩어리 세 개
  part: [16, 15, 15, 14, 14, 13, 12, 11],  // 가운데 가르마
  blunt: [15, 15, 14, 15, 15, 14, 15, 15], // 일자에 가까운 앞머리
  messy: [16, 15, 14, 12, 14, 15, 15, 13], // 남자 앞머리: 뾰족한 덩어리 셋, 틈은 둘만
  swept: { full: [16, 15, 15, 15, 14, 14, 13, 13, 12, 12, 12, 13, 12, 13, 14] }, // 옆 가르마
};

export const STYLES = {
  long: { name: '긴 생머리', bang: 'clump', side: 'taper', end: 23, back: 'long', ahoge: true },
  wavy: { name: '웨이브', bang: 'part', side: 'wavy', end: 22, back: 'wavy' },
  hime: { name: '히메컷', bang: 'blunt', side: 'cut', end: 20, back: 'long' },
  bob: { name: '단발', bang: 'clump', side: 'curl', end: 20, ahoge: true },
  twin: { name: '트윈테일', bang: 'clump', side: 'taper', end: 18, back: 'twin' },
  buns: { name: '만두머리', bang: 'blunt', side: 'taper', end: 18, back: 'buns' },
  pony: { name: '사이드 포니테일', bang: 'part', side: 'taper', end: 18, back: 'pony' },
  braids: { name: '땋은 머리', bang: 'clump', side: 'taper', end: 16, extra: 'braids' },
  short: { name: '짧은 머리', bang: 'messy', side: 'taper', end: 14, top: 'tuft', male: true },
  spiky: { name: '삐죽 머리', bang: 'messy', side: 'taper', end: 14, top: 'spikes', male: true },
  swept: { name: '옆 가르마', bang: 'swept', side: 'taper', end: 15, male: true },
  curtain: { name: '가운데 가르마', bang: 'part', side: 'taper', end: 16, male: true },
  wolf: { name: '울프컷', bang: 'messy', side: 'layer', end: 19, back: 'nape', top: 'tuft', male: true },
};

export const SKIN = {
  fair: ['#f6ebe5', '#d4ae9f'],
  peach: ['#fbe0cc', '#dcab92'],
  tan: ['#e6b892', '#c08a68'],
  deep: ['#a8745a', '#7c503b'],
};

export const HAIR = {
  indigo: '#646cc2', brown: '#8a5a3c', black: '#3e3a52', blonde: '#e8c56c', silver: '#c9cde0',
  pink: '#e996b8', red: '#c95446', mint: '#6cc2a8', violet: '#9070d4',
};

export const EYE = { violet: '#8f5ef0', green: '#3aa864', blue: '#3f86de', amber: '#e8962e', red: '#de4a5e', gray: '#7a84a4' };

export const DEPT = {
  alchemy: { name: '연금술학부', en: 'Alchemy', color: '#4cae64', emblem: 'flask' },
  magic: { name: '마법학부', en: 'Magic', color: '#5a6fe6', emblem: 'star' },
  magitech: { name: '마공학부', en: 'Magitech', color: '#e58a38', emblem: 'gear' },
};

function canvasOps() {
  const g = Array.from({ length: H }, () => Array(W).fill('.'));
  const P = (x, y, c) => { const X = x + DX, Y = y + DY; if (X >= 0 && Y >= 0 && X < W && Y < H) g[Y][X] = c; };
  const get = (x, y) => { const X = x + DX, Y = y + DY; return X >= 0 && Y >= 0 && X < W && Y < H ? g[Y][X] : '.'; };
  const M = (x, y, c) => { P(x, y, c); P(26 - x, y, c); };
  const MS = (y, a, b, c) => { for (let x = a; x <= b; x++) M(x, y, c); };
  return { g, P, get, M, MS };
}

// ── 뒷머리 (얼굴·몸 뒤) ──
const BACK = {
  long({ MS, M }) {
    for (let y = 10; y <= 26; y++) MS(y, 1, 6, 'd');
    MS(27, 1, 2, 'd'); MS(27, 4, 5, 'd'); M(2, 28, 'd'); M(4, 28, 'd');
    for (let y = 13; y <= 27; y++) M(3, y, 'D');
    for (let y = 17; y <= 25; y++) M(5, y, 'D');
  },
  wavy({ MS, M }) {
    const wave = [0, 0, -1, -1, 0, 0, 1, 1];
    for (let y = 10; y <= 27; y++) {
      const o = wave[y % 8];
      MS(y, 1 + o, 6, 'd');
      M(3 + o, y, 'D');
    }
    MS(28, 1, 3, 'd'); M(2, 29, 'd'); MS(28, 5, 6, 'd');
  },
  twin({ MS, M }) {
    // 귀 높이에서 묶어 바깥으로 둥글게 부풀었다가 끝이 안으로 말린다
    const tail = [[7, 0, 3], [8, -1, 3], [9, -2, 2], [10, -3, 1], [11, -3, 1], [12, -4, 1], [13, -4, 0], [14, -4, 0], [15, -4, 0],
      [16, -4, 0], [17, -4, 0], [18, -4, 0], [19, -4, 0], [20, -3, 0], [21, -3, -1], [22, -2, 0], [23, -1, 0], [24, 0, 0]];
    tail.forEach(([y, a, b]) => MS(y, a, b, 'h'));
    for (let y = 12; y <= 20; y++) M(-2, y, 'd');
    M(-1, 21, 'd'); M(-1, 22, 'd'); M(0, 23, 'd');
    M(-3, 12, 'L'); M(-3, 13, 'L');
  },
  buns({ M }) {
    for (let y = -2; y <= 4; y++) for (let x = 1; x <= 8; x++) {
      if (((x - 4.5) / 3.6) ** 2 + ((y - 1) / 3.3) ** 2 <= 1) M(x, y, 'h');
    }
    [[3, 0], [4, -1], [5, -1], [6, 0], [6, 1], [5, 2], [4, 2]].forEach(([x, y]) => M(x, y, 'd'));
    M(2, 2, 'd'); M(2, 3, 'd');
  },
  pony({ P }) {
    // 정수리 오른쪽에서 바깥으로 휘어 나와 아래로 늘어지고, 끝은 안쪽으로
    const t = [[2, 20, 23], [3, 21, 25], [4, 23, 27], [5, 24, 28], [6, 25, 29], [7, 26, 30], [8, 26, 30], [9, 26, 30], [10, 26, 30],
      [11, 26, 30], [12, 26, 30], [13, 26, 29], [14, 26, 29], [15, 26, 29], [16, 25, 28], [17, 25, 28], [18, 24, 27], [19, 24, 26], [20, 23, 25], [21, 23, 24]];
    t.forEach(([y, a, b]) => { for (let x = a; x <= b; x++) P(x, y, 'h'); });
    [[26, 5], [27, 6], [28, 7], [28, 8], [28, 9], [28, 10], [28, 11], [27, 12], [27, 13], [27, 14], [26, 15], [26, 16], [25, 17], [25, 18]].forEach(([x, y]) => P(x, y, 'd'));
    P(29, 8, 'L'); P(29, 9, 'L');
  },
  nape({ MS }) {
    const bottom = [20, 22, 23, 21, 22];
    bottom.forEach((b, i) => { for (let y = 14; y <= b; y++) MS(y, 1 + i, 1 + i, 'd'); });
  },
};

// ── 앞머리 ──
function frontHair(st, ops) {
  const { P, M, MS, get } = ops;
  const hairSet = new Set();
  const H_ = (x, y, c = 'h') => { P(x, y, c); hairSet.add(`${x},${y}`); };
  const HM = (x, y, c = 'h') => { H_(x, y, c); H_(26 - x, y, c); };
  const isHair = (x, y) => hairSet.has(`${x},${y}`);

  // 남자 머리는 옆이 1px 더 슬림
  const dome = st.male ? DOME.map(([y, a]) => [y, Math.max(a, y >= 8 ? 3 : a)]) : DOME;
  dome.forEach(([y, a]) => { for (let x = a; x <= 13; x++) HM(x, y); });

  // 앞머리
  const b = BANGS[st.bang];
  const bot = Array(27).fill(12);
  if (Array.isArray(b)) b.forEach((v, i) => { bot[6 + i] = v; bot[20 - i] = v; });
  else b.full.forEach((v, i) => { bot[6 + i] = v; });
  for (let x = 6; x <= 20; x++) {
    for (let y = bot[x] + 1; y <= 12; y++) { P(x, y, 's'); hairSet.delete(`${x},${y}`); }
    for (let y = 13; y <= bot[x]; y++) H_(x, y);
  }

  // 옆머리
  const e = st.end;
  if (st.side === 'taper') {
    for (let y = 13; y <= e; y++) MS(y, y === e ? 4 : y === e - 1 ? 3 : 2, 5, 'h'), [2, 3, 4, 5].forEach(x => { if (get(x, y) === 'h') { hairSet.add(`${x},${y}`); hairSet.add(`${26 - x},${y}`); } });
  } else if (st.side === 'curl') {
    for (let y = 13; y <= e; y++) for (let x = 2; x <= 5; x++) HM(x, y);
    for (let x = 3; x <= 6; x++) HM(x, e + 1);
    HM(6, e); HM(6, e - 1);
  } else if (st.side === 'cut') {
    for (let y = 13; y <= 14; y++) for (let x = 2; x <= 5; x++) HM(x, y);
    for (let y = 13; y <= e; y++) for (let x = 3; x <= 5; x++) HM(x, y);
  } else if (st.side === 'wavy') {
    const wave = [0, 0, -1, -1, 0, 0, 1, 1];
    for (let y = 13; y <= e; y++) { const o = wave[y % 8]; for (let x = 2 + o; x <= 5 + Math.max(0, o); x++) HM(x, y); }
    HM(3, e + 1); HM(4, e + 1);
  } else if (st.side === 'layer') {
    const ends = [16, 18, 19, 17]; // x 2~5
    ends.forEach((en, i) => { for (let y = 13; y <= en; y++) HM(2 + i, y); });
  }

  // 정수리 장식
  // 삐침은 머리에 붙은 삼각형 덩어리로 (떨어진 점 X)
  if (st.top === 'spikes') {
    [[8, 1], [9, 1], [10, 1], [8, 0], [9, 0], [8, -1], // 왼쪽 삐침
      [11, 0], [12, 0], [13, 0], [12, -1], [13, -1], [13, -2], // 가운데 삐침
      [6, 2], [7, 2], [5, 2], [5, 1], [4, 1]].forEach(([x, y]) => HM(x, y)); // 옆 삐침
  }
  if (st.top === 'tuft') [[10, 0], [11, 0], [12, 0], [13, 0], [11, -1], [12, -1], [12, -2]].forEach(([x, y]) => H_(x, y));

  // ── 음영 ──
  // 가닥 (왼쪽 절반, 거울)
  // 가닥은 한쪽에 2개만: 앞머리로 이어지는 짧은 선 + 옆머리를 가르는 선
  const strands = [
    [[9, 7], [9, 8], [9, 9], [9, 10], [9, 11], [9, 12], [9, 13]],
    [[5, 10], [5, 11], [5, 12], [4, 13], [4, 14], [4, 15], [4, 16], [4, 17], [4, 18], [4, 19], [4, 20], [4, 21], [4, 22]],
  ];
  strands.forEach(line => line.forEach(([x, y]) => { if (isHair(x, y)) HM(x, y, 'd'); }));
  if (st.bang === 'part' || st.bang === 'swept') {
    const px = st.bang === 'part' ? 13 : 9;
    for (let y = 2; y <= 6; y++) if (isHair(px, y)) P(px, y, 'd');
  }
  // 앞머리 끝만 살짝 그늘 (바깥 테두리 그늘은 외곽선과 겹쳐서 뺌)
  hairSet.forEach(k => {
    const [x, y] = k.split(',').map(Number);
    if (y >= 13 && !isHair(x, y + 1)) P(x, y, 'd');
  });
  // 윤기 (천사링)
  [[6, 5], [7, 5], [8, 4], [9, 4], [5, 6]].forEach(([x, y]) => { if (isHair(x, y) && get(x, y) === 'h') HM(x, y, 'L'); });

  // 땋은 머리 (앞쪽으로 늘어짐)
  if (st.extra === 'braids') {
    // 땋은 매듭이 3행마다 볼록하게: 좁은 행(진한 마디) → 넓은 행 2개(대각선 결)
    for (let y = 17; y <= 26; y++) {
      const k = (y - 17) % 3;
      if (k === 0) { MS(y, 3, 4, 'd'); }
      else if (k === 1) { MS(y, 2, 5, 'h'); M(2, y, 'L'); M(5, y, 'd'); }
      else { MS(y, 2, 5, 'h'); M(4, y, 'd'); }
    }
    MS(27, 3, 4, 'r'); M(2, 27, 'R'); M(5, 27, 'R');
    MS(28, 2, 5, 'h'); MS(29, 1, 6, 'h'); M(3, 29, 'd'); M(1, 29, 'd'); M(6, 29, 'd');
    MS(30, 2, 2, 'h'); MS(30, 5, 5, 'h');
  }
  if (st.ahoge) { P(13, 0, 'h'); P(13, -1, 'h'); P(14, -2, 'h'); P(15, -2, 'h'); }
}

// 리본 (학부색): 가운데 매듭 + 양쪽 날개
function decorate(st, { P, M }) {
  if (st.back === 'twin') {
    [[0, 6], [0, 7], [2, 6], [2, 7]].forEach(([x, y]) => M(x, y, 'r'));
    M(1, 7, 'R'); M(1, 6, 'R');
  }
  if (st.back === 'pony') {
    [[20, 2], [20, 3], [22, 2], [22, 3]].forEach(([x, y]) => P(x, y, 'r'));
    P(21, 2, 'R'); P(21, 3, 'R');
  }
}

function outline(g) {
  const add = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (g[y][x] !== '.') continue;
    const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
      const X = x + dx, Y = y + dy;
      return X >= 0 && Y >= 0 && X < W && Y < H && g[Y][X] !== '.';
    });
    if (n) add.push([x, y]);
  }
  add.forEach(([x, y]) => { g[y][x] = 'K'; });
}

function elfEars({ M, MS }) {
  MS(16, 0, 6, 'K');
  M(0, 17, 'K'); M(1, 17, 't'); MS(17, 2, 5, 's'); M(6, 17, 'K');
  MS(18, 1, 2, 'K'); M(3, 18, 't'); MS(18, 4, 5, 's'); M(6, 18, 'K');
  MS(19, 3, 5, 'K');
}

export function student(o = {}) {
  const { skin = 'fair', hair = HAIR.indigo, eye = EYE.violet, dept = 'magic', ears = 'human', style = 'long' } = o;
  const st = STYLES[style] ?? STYLES.long;
  const ops = canvasOps();
  BACK[st.back]?.(ops);
  Object.entries(FACE).forEach(([y, row]) => [...row].forEach((ch, x) => { if (ch !== '.') ops.M(x, +y, ch); }));
  frontHair(st, ops);
  decorate(st, ops);
  outline(ops.g);
  if (ears === 'elf') elfEars(ops);

  const [s, t0] = SKIN[skin];
  const t = mix(t0, s, 0.5);
  const Dc = DEPT[dept].color;
  const bottom = mix(Dc, '#2b2e52', 0.55);
  const ink = '#0b0d33';
  const pal = {
    K: '#07060b',
    h: hair, d: mix(hair, ink, 0.42), D: mix(hair, ink, 0.68), L: mix(hair, '#ffffff', 0.38),
    s, t, S: mix(s, '#ffffff', 0.6),
    W: '#ffffff', g: '#a4a4a4',
    i: eye, I: mix(eye, '#120830', 0.62),
    l: light(eye, 0.55), p: mix(light(eye, 0.55), '#ffd6f0', 0.55),
    c: '#f9f9fb', C: '#c8c4da', r: Dc, R: dark(Dc, 0.35),
    u: mix(bottom, '#ffffff', 0.3), U: bottom, V: dark(bottom, 0.45),
    z: '#7a4a34',
  };
  const p = new Pix(W, H);
  ops.g.forEach((row, y) => row.forEach((ch, x) => { if (pal[ch]) p.set(x, y, pal[ch]); }));
  return p;
}
