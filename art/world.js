// 큰 바깥 맵 (학원 캠퍼스, 별빛 숲): 타일 + 물체 + 채집 지점 + 몬스터 구역 + 충돌.
// 서버와 클라이언트가 똑같이 만든다 (같은 씨앗 → 같은 지도). 그림 코드는 worldart.js.
import { rng } from './engine.js';

export const T = 16; // 타일 한 칸 = 16px
export const G = { GRASS: 0, DARK: 1, PATH: 2, STONE: 3, WATER: 4, SAND: 5, DEEP: 6, BRIDGE: 7, ROCKY: 8, FLOWERS: 9, SOIL: 10 };
export const SOLID_TILE = new Set([G.WATER, G.DEEP]);
export const NATURAL = new Set([G.GRASS, G.DARK, G.PATH, G.WATER, G.SAND, G.DEEP, G.ROCKY, G.FLOWERS]); // 경계가 구불구불해도 되는 땅

// 물체: 스프라이트 크기, 발밑 충돌(스프라이트 기준 x, y, w, h), 문 위치(있으면)
export const OBJ = {
  tree: { w: 38, h: 48, block: [13, 39, 12, 6] },
  pine: { w: 30, h: 54, block: [10, 46, 10, 6] },
  sakura: { w: 40, h: 50, block: [14, 41, 12, 6] },
  bigtree: { w: 84, h: 100, block: [26, 80, 32, 14] },
  bush: { w: 20, h: 14, block: [3, 7, 14, 6] },
  rock: { w: 20, h: 15, block: [2, 7, 16, 7] },
  stump: { w: 16, h: 12, block: [2, 5, 12, 6] },
  log: { w: 32, h: 13, block: [1, 4, 30, 8] },
  reeds: { w: 14, h: 16, block: null },
  flowerbed: { w: 36, h: 18, block: [0, 6, 36, 11] },
  flowerpot: { w: 12, h: 14, block: [1, 8, 10, 5] },
  lamp: { w: 12, h: 36, block: [3, 31, 6, 4] },
  bench: { w: 30, h: 18, block: [1, 9, 28, 8] },
  sign: { w: 22, h: 24, block: [9, 18, 5, 5] },
  noticeboard: { w: 36, h: 34, block: [4, 28, 28, 5] },
  pillar: { w: 18, h: 42, block: [1, 30, 16, 11] },
  fountain: { w: 68, h: 54, block: [3, 22, 62, 30] },
  statue: { w: 34, h: 58, block: [2, 40, 30, 16] },
  gazebo: { w: 72, h: 76, block: [4, 56, 64, 18] },
  well: { w: 30, h: 34, block: [2, 18, 26, 14] },
  stall: { w: 52, h: 50, block: [2, 30, 48, 17] },
  hedge: { w: 32, h: 22, block: [0, 8, 32, 13] },
  fence: { w: 32, h: 18, block: [0, 10, 32, 6] },
  dummy: { w: 20, h: 34, block: [5, 28, 10, 5] },
  crate: { w: 16, h: 16, block: [1, 8, 14, 7] },
  barrel: { w: 14, h: 18, block: [1, 10, 12, 7] },
  academy: { w: 416, h: 288, block: [0, 150, 416, 136], door: [208, 286], name: '본관' },
  library: { w: 224, h: 176, block: [0, 94, 224, 70], door: [112, 164], name: '도서관' },
  dormhouse: { w: 224, h: 172, block: [0, 92, 224, 74], door: [112, 166], name: '기숙사' },
  dining: { w: 208, h: 160, block: [0, 84, 208, 72], door: [104, 156], name: '식당' },
  greenhouse: { w: 192, h: 132, block: [0, 64, 192, 66], door: [96, 130], name: '연금술 온실' },
  workshop: { w: 176, h: 156, block: [0, 80, 176, 74], door: [88, 154], name: '마공학 공방' },
  observatory: { w: 112, h: 208, block: [6, 140, 100, 66], door: [56, 206], name: '천문대' },
};

// ── 타일 그리기 도구 ──
function grid(tw, th, fillTile) {
  const g = { tw, th, t: new Uint8Array(tw * th).fill(fillTile) };
  g.get = (x, y) => (x < 0 || y < 0 || x >= tw || y >= th ? G.DEEP : g.t[y * tw + x]);
  g.set = (x, y, v) => { if (x >= 0 && y >= 0 && x < tw && y < th) g.t[y * tw + x] = v; };
  return g;
}
// 모양이 울퉁불퉁한 타원 (rx, ry 는 타일 단위)
function blob(g, cx, cy, rx, ry, v, r, wob = 0.22, only = null) {
  const ph = [r() * 6.28, r() * 6.28, r() * 6.28];
  for (let y = Math.floor(cy - ry * 1.4); y <= Math.ceil(cy + ry * 1.4); y++)
    for (let x = Math.floor(cx - rx * 1.4); x <= Math.ceil(cx + rx * 1.4); x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, a = Math.atan2(dy, dx);
      const k = 1 + wob * (Math.sin(3 * a + ph[0]) * 0.5 + Math.sin(5 * a + ph[1]) * 0.3 + Math.sin(2 * a + ph[2]) * 0.4);
      if (dx * dx + dy * dy <= k * k && (!only || only(g.get(x, y)))) g.set(x, y, v);
    }
}
function rectT(g, x0, y0, x1, y1, v) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g.set(x, y, v); }
// 꺾은선을 따라 길을 낸다. 물 위를 지나면 다리가 된다.
function road(g, pts, rad, v, overWater = G.BRIDGE) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 3);
    for (let s = 0; s <= n; s++) {
      const cx = x0 + (x1 - x0) * s / n, cy = y0 + (y1 - y0) * s / n;
      for (let y = Math.floor(cy - rad); y <= Math.ceil(cy + rad); y++)
        for (let x = Math.floor(cx - rad); x <= Math.ceil(cx + rad); x++) {
          if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) > rad) continue;
          const cur = g.get(x, y);
          if (cur === G.WATER || cur === G.BRIDGE) { if (overWater != null) g.set(x, y, overWater); }
          else if (cur !== G.STONE || v === G.STONE) g.set(x, y, v);
        }
    }
  }
}
// 길이 물을 건너며 생긴 다리 조각을 곧은 다리 하나로 정리한다
function straightenBridges(g) {
  const seen = new Uint8Array(g.tw * g.th), comps = [];
  for (let y = 0; y < g.th; y++) for (let x = 0; x < g.tw; x++) {
    if (g.get(x, y) !== G.BRIDGE || seen[y * g.tw + x]) continue;
    const comp = [], st = [[x, y]]; seen[y * g.tw + x] = 1;
    while (st.length) {
      const [cx, cy] = st.pop(); comp.push([cx, cy]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (g.get(nx, ny) === G.BRIDGE && !seen[ny * g.tw + nx]) { seen[ny * g.tw + nx] = 1; st.push([nx, ny]); }
      }
    }
    comps.push(comp);
  }
  for (const comp of comps) {
    const xs = comp.map(c => c[0]), ys = comp.map(c => c[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    comp.forEach(([cx, cy]) => g.set(cx, cy, G.WATER));
    // 물이 좌우로 이어지면(강이 가로로 흐르면) 다리는 세로로 놓는다
    let side = 0, ends = 0;
    for (let yy = y0; yy <= y1; yy++) { if (g.get(x0 - 1, yy) === G.WATER) side++; if (g.get(x1 + 1, yy) === G.WATER) side++; }
    for (let xx = x0; xx <= x1; xx++) { if (g.get(xx, y0 - 1) === G.WATER) ends++; if (g.get(xx, y1 + 1) === G.WATER) ends++; }
    const vert = side >= ends;
    const mid = Math.round(vert ? xs.reduce((a, b) => a + b, 0) / xs.length : ys.reduce((a, b) => a + b, 0) / ys.length);
    const isWet = t => t === G.WATER || t === G.SAND || t === G.BRIDGE;
    for (let k = -1; k <= 1; k++) {
      if (vert) {
        let a = y0, b = y1;
        while (a > 0 && isWet(g.get(mid + k, a - 1))) a--;
        while (b < g.th - 1 && isWet(g.get(mid + k, b + 1))) b++;
        for (let yy = a; yy <= b; yy++) g.set(mid + k, yy, G.BRIDGE);
        g.set(mid + k, a - 1, G.PATH); g.set(mid + k, b + 1, G.PATH);
      } else {
        let a = x0, b = x1;
        while (a > 0 && isWet(g.get(a - 1, mid + k))) a--;
        while (b < g.tw - 1 && isWet(g.get(b + 1, mid + k))) b++;
        for (let xx = a; xx <= b; xx++) g.set(xx, mid + k, G.BRIDGE);
        g.set(a - 1, mid + k, G.PATH); g.set(b + 1, mid + k, G.PATH);
      }
    }
  }
}
// 물가에 모래 테두리
function shore(g, v = G.SAND, from = [G.GRASS, G.DARK, G.FLOWERS]) {
  const add = [];
  for (let y = 0; y < g.th; y++) for (let x = 0; x < g.tw; x++) {
    if (!from.includes(g.get(x, y))) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => g.get(x + a, y + b) === G.WATER)) add.push([x, y]);
  }
  add.forEach(([x, y]) => g.set(x, y, v));
}
// 테두리 숲 (안쪽 가장자리가 들쭉날쭉)
function rim(g, width, r) {
  const ph = r() * 10;
  for (let y = 0; y < g.th; y++) for (let x = 0; x < g.tw; x++) {
    const d = Math.min(x, y, g.tw - 1 - x, g.th - 1 - y);
    const w = width + Math.round(1.2 + Math.sin(x * 0.31 + ph) * 0.9 + Math.sin(y * 0.27 + ph * 2) * 0.9);
    if (d < w) g.set(x, y, G.DEEP);
  }
}

// ── 맵 조립 ──
function finish(m) {
  m.w = m.g.tw * T; m.h = m.g.th * T;
  m.tiles = m.g.t; m.tw = m.g.tw; m.th = m.g.th;
  m.bounds = { x1: 4, x2: m.w - 4, y1: 4, y2: m.h - 2 };
  m.objs.sort((a, b) => a.y + OBJ[a.k].h - (b.y + OBJ[b.k].h));
  delete m.g;
  return m;
}
function placer(m, r) {
  const occ = new Uint8Array(m.g.tw * m.g.th); // 물체·길 근처를 비워 두기 위한 표시
  const mark = (x, y, w, h, pad = 0) => {
    for (let ty = Math.floor((y - pad) / T); ty <= Math.floor((y + h + pad) / T); ty++)
      for (let tx = Math.floor((x - pad) / T); tx <= Math.floor((x + w + pad) / T); tx++)
        if (tx >= 0 && ty >= 0 && tx < m.g.tw && ty < m.g.th) occ[ty * m.g.tw + tx] = 1;
  };
  const free = (x, y, w, h) => {
    for (let ty = Math.floor(y / T); ty <= Math.floor((y + h) / T); ty++)
      for (let tx = Math.floor(x / T); tx <= Math.floor((x + w) / T); tx++)
        if (tx < 0 || ty < 0 || tx >= m.g.tw || ty >= m.g.th || occ[ty * m.g.tw + tx]) return false;
    return true;
  };
  // 물체 놓기. 발밑 타일이 ok 목록에 있어야 한다.
  const put = (k, x, y, opt = {}) => {
    const o = OBJ[k];
    x = Math.round(x); y = Math.round(y);
    const fx = x + (o.block ? o.block[0] : 0), fy = y + (o.block ? o.block[1] : o.h - 4);
    const fw = o.block ? o.block[2] : o.w, fh = o.block ? o.block[3] : 4;
    if (opt.ok) {
      for (const [px, py] of [[fx, fy], [fx + fw, fy], [fx, fy + fh], [fx + fw, fy + fh]])
        if (!opt.ok.includes(m.g.get(Math.floor(px / T), Math.floor(py / T)))) return null;
    }
    if (opt.check !== false && !free(fx, fy, fw, fh)) return null;
    const obj = { k, x, y, v: opt.v ?? Math.floor(r() * 3) };
    if (opt.data) obj.data = opt.data;
    m.objs.push(obj);
    mark(fx, fy, fw, fh, opt.pad ?? 4);
    return obj;
  };
  return { occ, mark, free, put };
}
// 넓은 지역에 나무를 흩뿌린다
function scatter(m, P, r, kinds, ok, x0, y0, x1, y1, cell, chance) {
  for (let y = y0; y < y1; y += cell) for (let x = x0; x < x1; x += cell) {
    if (r() > chance) continue;
    const k = kinds[Math.floor(r() * kinds.length)], o = OBJ[k];
    P.put(k, x + r() * cell * 0.7 - o.w / 2, y + r() * cell * 0.7 - o.h, { ok, pad: 2 });
  }
}
function pickSpots(m, P, r, n, cx, cy, rx, ry, ok, gap = 28) {
  const out = [];
  for (let tries = 0; out.length < n && tries < n * 60; tries++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r());
    const x = Math.round(cx + Math.cos(a) * rx * d), y = Math.round(cy + Math.sin(a) * ry * d);
    const tl = m.g.get(Math.floor(x / T), Math.floor(y / T));
    if (!ok.includes(tl) || !P.free(x - 10, y - 8, 20, 10)) continue;
    if (out.some(s => Math.hypot(s.x - x, s.y - y) < gap)) continue;
    out.push({ x, y });
    P.mark(x - 10, y - 10, 20, 12, 4);
  }
  return out;
}

// 건물 문 앞 출구 (to 가 없으면 잠긴 문)
function doorExit(o, to = null, arrive = null) {
  const d = OBJ[o.k].door, x = o.x + d[0], y = o.y + d[1];
  return { x: x - 12, y: y - 2, w: 24, h: 10, to, arrive, label: OBJ[o.k].name, edge: 'door', door: { x, y } };
}

// ═════════ 학원 캠퍼스 (작고 촘촘하게) ═════════
export function buildCampus() {
  const r = rng(20261129);
  const g = grid(84, 64, G.GRASS);
  const m = { id: 'campus', name: '루멘가드 학원 마당', g, objs: [], nodes: [], monsters: [], safe: true };
  rim(g, 2, r);
  blob(g, 29, 51, 5, 3.4, G.WATER, r, 0.2);
  shore(g);
  [[58, 12, 3, 2], [24, 30, 2.5, 1.6], [54, 58, 4, 2], [8, 58, 3, 2]].forEach(([x, y, rx, ry]) => blob(g, x, y, rx, ry, G.FLOWERS, r, 0.3, t => t === G.GRASS));
  rectT(g, 62, 53, 66, 56, G.SOIL); rectT(g, 70, 53, 75, 56, G.SOIL);
  rectT(g, 34, 28, 50, 40, G.STONE);                                   // 중앙 광장
  [[34, 28], [50, 28], [34, 40], [50, 40]].forEach(([x, y]) => g.set(x, y, G.GRASS));
  road(g, [[42, 24], [42, 28]], 2.2, G.STONE);                         // 본관 → 광장
  road(g, [[42, 40], [42, 64]], 2.2, G.STONE);                         // 광장 → 남문
  road(g, [[14, 24], [14, 25.6], [70, 25.6], [70, 22]], 1.3, G.STONE); // 도서관 ─ 본관 앞 ─ 천문대
  road(g, [[14, 38], [14, 39.4], [34, 39.4]], 1.3, G.STONE);           // 기숙사 → 광장
  road(g, [[70, 38], [70, 39.4], [50, 39.4]], 1.3, G.STONE);           // 식당 → 광장
  rectT(g, 48, 45, 59, 52, G.PATH);                                    // 마법 연습장
  road(g, [[68, 52], [68, 57.5], [44, 57.5]], 1.1, G.PATH);            // 온실 → 큰길
  road(g, [[16, 54], [16, 56.5], [40, 56.5]], 1.1, G.PATH);            // 공방 → 큰길
  road(g, [[26, 39.4], [27, 45.5]], 1.0, G.PATH);                      // 호숫가 정자
  rectT(g, 31, 48, 32, 52, G.BRIDGE);                                  // 선착장

  const P = placer(m, r);
  const BC = (k, cx, by, opt = {}) => P.put(k, cx * T - OBJ[k].w / 2, by * T - OBJ[k].h, { check: false, pad: opt.pad ?? 4, v: opt.v, data: opt.data });
  const big = (k, cx, by) => BC(k, cx, by, { pad: 16 });
  const ac = big('academy', 42, 24), lib = big('library', 14, 24), obs = big('observatory', 70, 22);
  const dm = big('dormhouse', 14, 38), din = big('dining', 70, 38);
  const gh = big('greenhouse', 68, 52), ws = big('workshop', 16, 54);
  BC('gazebo', 27, 47.4, { pad: 8 });
  BC('fountain', 42, 35);
  // 본관 옆 작은 정원
  BC('statue', 25, 20.5);
  for (let x = 22; x <= 27; x += 2) { BC('hedge', x + 1, 16.6); BC('hedge', x + 1, 23.2); }
  // 장터
  [[35.2, 43.6, 0], [38.4, 43.6, 1], [45.6, 43.6, 2], [48.8, 43.6, 3]].forEach(([x, y, v]) => BC('stall', x, y, { v }));
  BC('noticeboard', 36.4, 29.6);
  [[35, 29.4], [49, 29.4], [35, 40.6], [49, 40.6]].forEach(([x, y]) => BC('lamp', x, y));
  [[39, 29.8], [45, 29.8]].forEach(([x, y]) => BC('flowerbed', x, y));
  [[37.5, 37.6], [46.5, 37.6], [38, 32.5], [46, 32.5]].forEach(([x, y]) => BC('bench', x, y));
  for (let y = 46; y <= 62; y += 4) { BC('sakura', 38.6, y, { v: y % 2 }); BC('sakura', 45.4, y, { v: (y + 1) % 2 }); }
  for (let x = 20; x <= 64; x += 9) if (Math.abs(x - 42) > 3) BC('lamp', x, 24.4);
  // 연습장 울타리와 허수아비
  for (let x = 48; x < 59; x += 2) { if (x < 52 || x > 54) BC('fence', x + 1, 45.4); BC('fence', x + 1, 53.2); }
  for (let x = 50; x <= 58; x += 2.6) BC('dummy', x, 49.6);
  [[10.5, 39.6], [17.5, 39.6], [66.5, 39.6], [73.5, 39.6], [64.6, 52.8], [71.4, 52.8]].forEach(([x, y], i) => BC('flowerpot', x, y, { v: i }));
  [[23, 53], [23.9, 54.3], [9, 54.2], [76.6, 37.6], [77.6, 38.6]].forEach(([x, y], i) => BC(i % 2 ? 'barrel' : 'crate', x, y));
  BC('well', 21, 44);
  BC('pillar', 39, 63.4); BC('pillar', 45, 63.4); BC('sign', 47.4, 60.5, { data: '별빛 숲 ▼' });
  for (let y = 12; y <= 20; y += 4) for (let x = 57; x <= 63; x += 3.2) BC('tree', x, y, { v: 2 });
  for (let i = 0; i < 12; i++) { const a = r() * 6.28; P.put('reeds', 29 * T + Math.cos(a) * 5.6 * T - 7, 51 * T + Math.sin(a) * 4 * T - 12, { ok: [G.SAND, G.GRASS] }); }
  for (let ty = 0; ty < g.th; ty++) for (let tx = 0; tx < g.tw; tx++) {
    const t = g.get(tx, ty);
    if (t === G.STONE || t === G.PATH || t === G.BRIDGE || t === G.SOIL) P.mark(tx * T, ty * T, T, T, 6);
  }
  scatter(m, P, r, ['tree', 'tree', 'pine'], [G.DEEP], 0, 0, g.tw * T, g.th * T, 20, 0.92);
  scatter(m, P, r, ['tree', 'pine', 'bush', 'bush', 'rock', 'flowerpot'], [G.GRASS, G.FLOWERS], 0, 0, g.tw * T, g.th * T, 40, 0.5);

  m.spawn = { x: 42 * T, y: 42 * T };
  const dd = doorExit(dm, 'dorm', { x: 128, y: 164 });
  m.dormDoor = dd.door;
  m.exits = [
    dd,
    { x: 42 * T - 34, y: 64 * T - 10, w: 68, h: 10, to: 'forest', arrive: { x: 48 * T, y: 4 * T + 8 }, label: '별빛 숲 ▼', edge: 'bottom' },
    ...[ac, lib, obs, din, gh, ws].map(o => doorExit(o)),
  ];
  return finish(m);
}

// ═════════ 별빛 숲: 정해진 길을 따라 지역이 이어진다 ═════════
export const FOREST_ZONES = [
  { id: 'meadow', name: '숲 입구 초원', lv: 1, cx: 48, cy: 11, rx: 12, ry: 7, ground: G.GRASS },
  { id: 'pond', name: '고요한 연못', lv: 1, cx: 17, cy: 13, rx: 10, ry: 7, ground: G.GRASS },
  { id: 'river', name: '반딧불 강가', lv: 3, cx: 77, cy: 27, rx: 15, ry: 9, ground: G.GRASS },
  { id: 'mush', name: '버섯 숲', lv: 5, cx: 47, cy: 42, rx: 14, ry: 8, ground: G.DARK },
  { id: 'crystal', name: '수정 골짜기', lv: 7, cx: 17, cy: 50, rx: 12, ry: 10, ground: G.ROCKY },
  { id: 'startree', name: '오래된 별나무', lv: 8, cx: 50, cy: 62, rx: 10, ry: 6, ground: G.FLOWERS },
];
export function buildForest() {
  const r = rng(77017);
  const g = grid(96, 72, G.DEEP);
  const m = { id: 'forest', name: '별빛 숲', g, objs: [], nodes: [], monsters: [], safe: false };
  const Z = Object.fromEntries(FOREST_ZONES.map(z => [z.id, z]));
  FOREST_ZONES.forEach(z => blob(g, z.cx, z.cy, z.rx, z.ry, z.ground, r, 0.22));
  const trails = [
    [[48, 0], [48, 6]],
    [[37, 12], [27, 13]],
    [[59, 14], [66, 21]],
    [[69, 34], [58, 39]],
    [[34, 44], [27, 47]],
    [[25, 58], [41, 62]],
    [[48, 49], [49, 57]],
  ];
  trails.forEach(t => road(g, t, 2.4, G.GRASS, null));
  road(g, [[61, 27], [70, 28.5], [80, 27.5], [92, 29]], 1.6, G.WATER, null);
  blob(g, 13, 13, 3.6, 2.6, G.WATER, r, 0.2);
  shore(g, G.SAND, [G.GRASS, G.DARK, G.FLOWERS, G.ROCKY]);
  trails.forEach(t => road(g, t, 1.1, G.PATH));
  road(g, [[48, 6], [48, 11]], 1.1, G.PATH);
  road(g, [[66, 21], [69, 24], [69, 31], [69, 34]], 1.2, G.PATH);
  road(g, [[58, 39], [47, 42], [34, 44]], 1.1, G.PATH);
  road(g, [[27, 47], [20, 52], [25, 58]], 1.0, G.PATH);
  road(g, [[41, 62], [50, 62], [49, 57]], 1.0, G.PATH);
  straightenBridges(g);

  const P = placer(m, r);
  for (let ty = 0; ty < g.th; ty++) for (let tx = 0; tx < g.tw; tx++) {
    const t = g.get(tx, ty);
    if (t === G.PATH || t === G.BRIDGE) P.mark(tx * T, ty * T, T, T, 4);
  }
  P.put('bigtree', 54 * T - 42, 61 * T - 96, { check: false, pad: 20 });
  const sign = (x, y, text) => P.put('sign', x * T - 11, y * T - 22, { check: false, data: text });
  sign(51, 7, '숲 입구 초원 · Lv 1');
  sign(60, 17, '반딧불 강가 ▶ · Lv 3');
  sign(36, 15, '◀ 고요한 연못 · Lv 1');
  sign(66, 37, '버섯 숲 ▼ · Lv 5');
  sign(35, 47, '◀ 수정 골짜기 · Lv 7');
  sign(28, 60, '오래된 별나무 ▶');
  sign(51, 52, '▼ 오래된 별나무');
  const W = [G.GRASS, G.FLOWERS], D = [G.DARK], R = [G.ROCKY];
  const node = (kind, s) => m.nodes.push({ kind, x: s.x, y: s.y });
  const spots = (z, n, ok, gap) => pickSpots(m, P, r, n, z.cx * T, z.cy * T, (z.rx - 2) * T, (z.ry - 2) * T, ok, gap);
  spots(Z.meadow, 7, W).forEach(s => node('herb', s));
  spots(Z.pond, 6, W).forEach(s => node('herb', s));
  spots(Z.river, 4, W).forEach(s => node('herb', s));
  spots(Z.river, 3, W).forEach(s => node('mush', s));
  spots(Z.mush, 11, D).forEach(s => node('mush', s));
  spots(Z.crystal, 9, R, 32).forEach(s => node('crystal', s));
  spots(Z.startree, 3, W).forEach(s => node('herb', s));
  spots(Z.startree, 3, W).forEach(s => node('crystal', s));
  const zone = z => ({ x1: (z.cx - z.rx + 2) * T, x2: (z.cx + z.rx - 2) * T, y1: (z.cy - z.ry + 2) * T, y2: (z.cy + z.ry - 2) * T });
  const mons = (kind, n, z, lv) => { for (let i = 0; i < n; i++) m.monsters.push({ kind, zone: zone(z), lv }); };
  mons('slime', 6, Z.meadow, 1);
  mons('slime', 4, Z.pond, 1);
  mons('slime', 5, Z.river, 2); mons('shroom', 3, Z.river, 1);
  mons('shroom', 7, Z.mush, 2); mons('slime', 3, Z.mush, 3);
  mons('shroom', 6, Z.crystal, 3);
  mons('shade', 4, Z.river, 2); mons('shade', 5, Z.crystal, 4); mons('shade', 2, Z.mush, 3);
  // 보스: 지역 가운데 좁은 곳에서만 움직인다
  const lair = (z, dx, dy, r) => ({ x1: (z.cx + dx - r) * T, x2: (z.cx + dx + r) * T, y1: (z.cy + dy - r * 0.6) * T, y2: (z.cy + dy + r * 0.6) * T });
  m.monsters.push({ kind: 'shroomKing', zone: lair(Z.mush, 4, 1, 4), lv: 5 });
  m.monsters.push({ kind: 'guardian', zone: lair(Z.startree, 0, 1, 4), lv: 8 });
  // 이야기에 나오는 조사 지점
  m.qobjs = [
    { id: 'scorch', name: '그을린 자국', x: 52.6 * T, y: 13 * T },
    { id: 'shard', name: '별 조각', x: 55 * T, y: 11.6 * T },
    { id: 'boots', name: '발자국', x: 57.4 * T, y: 13.4 * T },
    { id: 'stone_water', name: '물빛 돌', x: 7.6 * T, y: 13.4 * T, always: true, el: 'water' },
    { id: 'stone_nature', name: '풀빛 돌', x: 13 * T, y: 9.4 * T, always: true, el: 'nature' },
    { id: 'stone_sky', name: '하늘빛 돌', x: 18.4 * T, y: 13.4 * T, always: true, el: 'lightning' },
    { id: 'stone_star', name: '별빛 돌', x: 13 * T, y: 17.6 * T, always: true, el: 'arcane' },
    { id: 'tablet', name: '별지기의 비석', x: 21 * T, y: 11 * T, always: true },
    { id: 'gate', name: '룬 문', x: 17 * T, y: 43.5 * T, always: true },
  ];
  m.qobjs.forEach(o => P.mark(o.x - 16, o.y - 20, 32, 24, 6));
  for (let i = 0; i < 50; i++) {
    const k = ['rock', 'stump', 'log', 'bush', 'bush'][Math.floor(r() * 5)];
    P.put(k, 4 * T + r() * 88 * T, 4 * T + r() * 64 * T, { ok: [G.GRASS, G.DARK, G.ROCKY, G.FLOWERS] });
  }
  for (let i = 0; i < 30; i++) P.put('rock', 6 * T + r() * 22 * T, 42 * T + r() * 18 * T, { ok: R });
  for (let i = 0; i < 60; i++) P.put('reeds', 4 * T + r() * 88 * T, 4 * T + r() * 64 * T, { ok: [G.SAND] });
  scatter(m, P, r, ['tree', 'tree', 'pine', 'pine'], [G.DEEP], 0, 0, g.tw * T, g.th * T, 19, 0.93);
  scatter(m, P, r, ['pine', 'pine', 'tree'], [G.DARK], 0, 0, g.tw * T, g.th * T, 40, 0.45);
  scatter(m, P, r, ['tree', 'tree', 'pine', 'bush'], [G.GRASS], 0, 0, g.tw * T, g.th * T, 48, 0.42);
  scatter(m, P, r, ['pine'], [G.ROCKY], 0, 0, g.tw * T, g.th * T, 56, 0.25);

  m.zones = FOREST_ZONES.map(z => ({ id: z.id, name: z.name, lv: z.lv, x: z.cx * T, y: z.cy * T, rx: z.rx * T, ry: z.ry * T }));
  m.spawn = { x: 48 * T, y: 5 * T };
  m.exits = [{ x: 48 * T - 26, y: 0, w: 52, h: 10, to: 'campus', arrive: { x: 42 * T, y: 61 * T }, label: '▲ 학원 마당', edge: 'top' }];
  return finish(m);
}
export const zoneAt = (m, x, y) => (m.zones || []).find(z => ((x - z.x) / z.rx) ** 2 + ((y - z.y) / z.ry) ** 2 <= 1) || null;

// ── 충돌: 픽셀 단위 지도 (타일 + 물체 발밑) ──
export function buildMask(m) {
  const mask = new Uint8Array(m.w * m.h);
  for (let ty = 0; ty < m.th; ty++) for (let tx = 0; tx < m.tw; tx++) {
    if (!SOLID_TILE.has(m.tiles[ty * m.tw + tx])) continue;
    for (let y = ty * T; y < ty * T + T; y++) mask.fill(1, y * m.w + tx * T, y * m.w + tx * T + T);
  }
  for (const o of m.objs) {
    const b = OBJ[o.k].block;
    if (!b) continue;
    const x0 = Math.max(0, o.x + b[0]), x1 = Math.min(m.w, o.x + b[0] + b[2]);
    for (let y = Math.max(0, o.y + b[1]); y < Math.min(m.h, o.y + b[1] + b[3]); y++) mask.fill(1, y * m.w + x0, y * m.w + x1);
  }
  // 다리는 물 위라도 지나갈 수 있다
  for (let ty = 0; ty < m.th; ty++) for (let tx = 0; tx < m.tw; tx++) {
    if (m.tiles[ty * m.tw + tx] !== G.BRIDGE) continue;
    for (let y = ty * T; y < ty * T + T; y++) mask.fill(0, y * m.w + tx * T, y * m.w + tx * T + T);
  }
  return mask;
}
export function solidAt(m, x, y) {
  x |= 0; y |= 0;
  if (x < 0 || y < 0 || x >= m.w || y >= m.h) return true;
  if (!m.mask) m.mask = buildMask(m);
  return m.mask[y * m.w + x] === 1;
}
