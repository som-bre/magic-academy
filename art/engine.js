// 픽셀 아트 엔진: 모든 도트는 코드로 한 픽셀씩 찍는다.
// Pix = 투명 배경 위의 픽셀 버퍼. 레이어를 겹치고 외곽선을 자동으로 두른다.

export function hex(c) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function toHex(rgb) {
  return '#' + rgb.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
export function mix(a, b, t) {
  const A = hex(a), B = hex(b);
  return toHex(A.map((v, i) => v + (B[i] - v) * t));
}
// 그림자는 보랏빛 남색 쪽으로, 하이라이트는 따뜻한 크림색 쪽으로 섞는다 (도트 특유의 색감)
export const dark = (c, t = 0.3) => mix(c, '#1a1030', t);
export const light = (c, t = 0.3) => mix(c, '#fff4dc', t);

export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export const OUTLINE = '#22172b';

export class Pix {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.d = new Array(w * h).fill(null);
  }
  in(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  set(x, y, c) { x |= 0; y |= 0; if (c && this.in(x, y)) this.d[y * this.w + x] = c; }
  get(x, y) { return this.in(x, y) ? this.d[y * this.w + x] : null; }
  clear(x, y) { if (this.in(x, y)) this.d[y * this.w + x] = null; }
  // 이미 칠해진 픽셀만 바꾼다
  tint(x, y, c) { if (this.get(x, y)) this.set(x, y, c); }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  hline(x1, x2, y, c) { for (let x = x1; x <= x2; x++) this.set(x, y, c); }
  vline(x, y1, y2, c) { for (let y = y1; y <= y2; y++) this.set(x, y, c); }
  // rows(y0, [[a,b], [[a,b],[c,d]], ...], color): 행마다 x 구간을 채운다
  rows(y0, list, c) {
    list.forEach((r, i) => {
      if (!r) return;
      const segs = Array.isArray(r[0]) ? r : [r];
      segs.forEach(([a, b]) => this.hline(a, b, y0 + i, c));
    });
  }
  ellipse(cx, cy, rx, ry, c) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, c);
      }
  }
  ellipseBox(x, y, w, h, c) { this.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, c); }
  // 문자 격자: pal = { 'a': '#hex', ... }, '.'/' ' 는 투명
  grid(x, y, lines, pal) {
    lines.forEach((ln, j) => [...ln].forEach((ch, i) => { if (pal[ch]) this.set(x + i, y + j, pal[ch]); }));
  }
  blit(src, ox, oy) {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
      const c = src.d[y * src.w + x];
      if (c) this.set(ox + x, oy + y, c);
    }
    return this;
  }
  each(fn) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const c = this.get(x, y); if (c) fn(x, y, c); } }
  outline(col = OUTLINE) {
    const add = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.get(x, y)) continue;
      if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1)) add.push([x, y]);
    }
    add.forEach(([x, y]) => this.set(x, y, col));
    return this;
  }
  // 부드러운 외곽선: 옆 픽셀 색을 어둡게 해서 두른다 (피부 옆은 갈색, 머리 옆은 진한 머리색)
  outlineSoft(t = 0.62, base = '#1a1030') {
    const add = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.get(x, y)) continue;
      const n = this.get(x, y - 1) || this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y + 1);
      if (n) add.push([x, y, mix(n, base, t)]);
    }
    add.forEach(([x, y, c]) => this.set(x, y, c));
    return this;
  }
  flipX() {
    const p = new Pix(this.w, this.h);
    this.each((x, y, c) => p.set(this.w - 1 - x, y, c));
    return p;
  }
  draw(ctx, ox = 0, oy = 0, s = 1) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const c = this.d[y * this.w + x];
      if (c) { ctx.fillStyle = c; ctx.fillRect((ox + x) * s, (oy + y) * s, s, s); }
    }
  }
  canvas(s = 1) {
    const cv = document.createElement('canvas');
    cv.width = this.w * s; cv.height = this.h * s;
    this.draw(cv.getContext('2d'), 0, 0, s);
    return cv;
  }
}
