// 장비: 무기·로브·장신구 3칸, 희귀도 5단계, 무작위 추가 능력치, 강화(+1~+10). 서버와 클라이언트가 같이 쓴다.

export const SLOTS = { weapon: '무기', robe: '로브', charm: '장신구' };
export const RARITY = [
  { name: '일반', color: '#d8d4e4', prefix: '', mult: 1, affixes: 0 },
  { name: '고급', color: '#6ad06a', prefix: '튼튼한 ', mult: 1.25, affixes: 1 },
  { name: '희귀', color: '#5aa8ff', prefix: '빛나는 ', mult: 1.55, affixes: 2 },
  { name: '영웅', color: '#c07aff', prefix: '영웅의 ', mult: 1.9, affixes: 3 },
  { name: '전설', color: '#ffa63a', prefix: '전설의 ', mult: 2.4, affixes: 3 },
];
// 단계(tier)별 이름. 무기는 학부마다 다르다.
const NAMES = {
  weapon: {
    magic: ['견습 지팡이', '참나무 지팡이', '수정 지팡이', '별빛 지팡이'],
    alchemy: ['구리 플라스크', '유리 플라스크', '수정 플라스크', '별빛 플라스크'],
    magitech: ['가죽 건틀릿', '강철 건틀릿', '수정 건틀릿', '별빛 건틀릿'],
  },
  robe: ['수습생 로브', '학부 로브', '수호 로브', '별지기 로브'],
  charm: ['나무 부적', '은 브로치', '수정 목걸이', '별의 귀걸이'],
};
export const AFFIX = {
  atk: { name: '공격력', fmt: v => `+${v}` },
  hp: { name: '최대 체력', fmt: v => `+${v}` },
  mp: { name: '최대 마나', fmt: v => `+${v}` },
  crit: { name: '치명타 확률', fmt: v => `+${v}%` },
  armor: { name: '받는 피해 감소', fmt: v => `${v}%` },
  regen: { name: '마나 회복', fmt: v => `+${v}%` },
  fire: { name: '불 속성 피해', fmt: v => `+${v}%` },
  water: { name: '물 속성 피해', fmt: v => `+${v}%` },
  nature: { name: '자연 속성 피해', fmt: v => `+${v}%` },
  lightning: { name: '번개 속성 피해', fmt: v => `+${v}%` },
  allel: { name: '모든 속성 피해', fmt: v => `+${v}%` },
};
const AFFIX_POOL = ['atk', 'hp', 'mp', 'crit', 'armor', 'regen', 'fire', 'water', 'nature', 'lightning'];
const affixRoll = (k, lv, r) => {
  const ri = (a, b) => a + Math.floor(r() * (b - a + 1));
  switch (k) {
    case 'atk': return ri(1, Math.ceil(lv * 0.6) + 1);
    case 'hp': return ri(4, lv * 3 + 4);
    case 'mp': return ri(3, lv * 2 + 3);
    case 'crit': return ri(2, 6);
    case 'armor': return ri(1, 4);
    case 'regen': return ri(10, 25);
    default: return ri(6, 15);
  }
};
export const tierOf = lv => (lv <= 2 ? 0 : lv <= 5 ? 1 : lv <= 7 ? 2 : 3);

// 희귀도 뽑기: 보스는 희귀 이상
export function rollRarity(r, { boss = false, luck = false } = {}) {
  const w = boss ? [0, 0, 60, 32, 8] : luck ? [40, 32, 19, 7.5, 1.5] : [55, 28, 12, 4.3, 0.7];
  let x = r() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) { x -= w[i]; if (x < 0) return i; }
  return 0;
}
export function rollGear(lv, r, opt = {}) {
  const slots = Object.keys(SLOTS), slot = opt.slot || slots[Math.floor(r() * slots.length)];
  const rar = opt.rar ?? rollRarity(r, opt);
  const base = slot === 'weapon' ? { atk: 2 + lv } : slot === 'robe' ? { hp: 8 + lv * 4, armor: 2 } : { mp: 6 + lv * 2 };
  const pool = [...AFFIX_POOL], aff = [];
  for (let i = 0; i < RARITY[rar].affixes; i++) {
    const k = pool.splice(Math.floor(r() * pool.length), 1)[0];
    aff.push([k, affixRoll(k, lv, r)]);
  }
  if (rar === 4) aff.push(['allel', 10]);
  return { slot, tier: tierOf(lv), rar, lv, plus: 0, base, aff };
}
// 아이템의 최종 능력치 (기본치는 희귀도와 강화 단계로 커진다)
export function gearStats(it) {
  const s = {}, k = RARITY[it.rar].mult * (1 + 0.08 * it.plus);
  for (const [key, v] of Object.entries(it.base)) s[key] = key === 'armor' ? Math.round(v * k) : Math.round(v * k);
  for (const [key, v] of it.aff) s[key] = (s[key] || 0) + v;
  return s;
}
export function gearName(it, dept = 'magic') {
  const n = it.slot === 'weapon' ? NAMES.weapon[dept][it.tier] : NAMES[it.slot][it.tier];
  return `${RARITY[it.rar].prefix}${n}${it.plus ? ` +${it.plus}` : ''}`;
}
export function gearLines(it) {
  return Object.entries(gearStats(it)).map(([k, v]) => `${AFFIX[k].name} ${AFFIX[k].fmt(v)}`);
}
// 장비를 대충 비교하는 점수
export function gearScore(it) {
  const s = gearStats(it);
  return (s.atk || 0) * 3 + (s.hp || 0) * 0.3 + (s.mp || 0) * 0.3 + (s.crit || 0) * 1.5 + (s.armor || 0) * 2 + (s.regen || 0) * 0.3 +
    ['fire', 'water', 'nature', 'lightning'].reduce((a, e) => a + (s[e] || 0) * 0.4, 0) + (s.allel || 0) * 1.2;
}
// 입은 장비를 모두 더한 능력치
export function equipTotals(save) {
  const t = {};
  for (const uid of Object.values(save.equip || {})) {
    const it = (save.gear || []).find(g => g.uid === uid);
    if (!it) continue;
    for (const [k, v] of Object.entries(gearStats(it))) t[k] = (t[k] || 0) + v;
  }
  return t;
}
export const GEAR_MAX = 30, PLUS_MAX = 10;
export const ENHANCE_CHANCE = [1, 1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.25];
export function enhanceCost(it) {
  const c = { gold: 20 * (it.plus + 1) * (1 + it.tier) };
  if (it.plus >= 3) c.crystal = 1 + Math.floor(it.plus / 3);
  if (it.plus >= 6) c.stardust = 1;
  return c;
}
export const gearPrice = it => (5 + it.lv * 2) * [1, 2, 4, 8, 16][it.rar] + it.plus * 10;
