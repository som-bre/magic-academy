// 장비 아이콘 (16x16). 단계(tier)마다 재질 색이 달라지고, 희귀도 색으로 테두리가 빛난다.
import { Pix, light, dark } from './engine.js';
import { RARITY } from './gear.js';

const MAT = ['#a8784a', '#8a6a4a', '#8f7af0', '#ffd25a'];   // 나무 · 단단한 나무/강철 · 수정 · 별빛
const GEM = ['#6ad06a', '#e8603a', '#6fc4f0', '#fff6b0'];
const DEPTC = { alchemy: '#4cae64', magic: '#5a6fe6', magitech: '#e58a38' };

export function gearIcon(it, dept = 'magic') {
  const p = new Pix(16, 16), m = MAT[it.tier], g = GEM[it.tier];
  if (it.slot === 'weapon' && dept === 'magic') {
    for (let i = 0; i < 11; i++) { p.set(3 + i, 14 - i, m); p.set(4 + i, 14 - i, dark(m, 0.25)); }
    p.ellipse(13, 3, 2.6, 2.6, g); p.set(12, 2, '#ffffff');
  } else if (it.slot === 'weapon' && dept === 'alchemy') {
    p.ellipseBox(3, 6, 10, 9, '#cfe7f2'); p.rect(6, 2, 4, 5, '#cfe7f2'); p.rect(5, 1, 6, 2, m);
    for (let y = 9; y < 16; y++) for (let x = 0; x < 16; x++) if (p.get(x, y) === '#cfe7f2') p.set(x, y, g);
    p.set(5, 8, '#ffffff'); p.hline(4, 11, 8, m);
  } else if (it.slot === 'weapon') {
    p.rect(3, 6, 10, 8, m); p.rect(3, 4, 3, 3, m); p.rect(6, 3, 3, 4, m); p.rect(9, 4, 3, 3, m);
    p.hline(3, 12, 10, dark(m, 0.35)); p.ellipse(8, 8, 2, 2, g); p.rect(4, 13, 8, 2, dark(m, 0.4));
  } else if (it.slot === 'robe') {
    const c = DEPTC[dept] || '#5a6fe6';
    p.rows(2, [[5, 10], [3, 12], [2, 13], [2, 13], [3, 12], [3, 12], [3, 12], [3, 12], [2, 13], [2, 13], [1, 14], [1, 14], [1, 14]], c);
    p.rows(2, [[6, 9], [7, 8], [7, 8]], '#f4ecdc'); p.vline(7, 5, 14, dark(c, 0.3)); p.vline(8, 5, 14, dark(c, 0.3));
    p.hline(1, 14, 14, m); p.hline(2, 13, 13, light(m, 0.2)); p.set(5, 7, g); p.set(10, 7, g);
  } else {
    for (let a = 0; a < 16; a++) { const t = a / 16 * Math.PI; p.set(Math.round(8 + Math.cos(t + Math.PI) * 5), Math.round(3 + Math.sin(t) * 5), m); }
    p.ellipse(8, 11, 3.2, 3.2, g); p.ellipse(8, 11, 1.5, 1.5, light(g, 0.4)); p.set(7, 10, '#ffffff');
  }
  p.outline();
  if (it.rar >= 2) { const c = RARITY[it.rar].color; [[0, 0], [15, 0], [0, 15], [15, 15], [1, 0], [0, 1], [14, 0], [15, 1]].forEach(([x, y]) => p.set(x, y, c)); }
  return p;
}
