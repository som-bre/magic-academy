// 연금 가마솥 조합법, 물고기, 지속 효과(버프). 서버와 클라이언트가 같이 쓴다.

// 가마솥에 재료를 1~3칸 넣어 끓인다. 넣은 재료가 조합법과 정확히 같아야 성공, 아니면 검은 슬러지.
export const RECIPES = [
  { id: 'r_potion', needs: { herb: 2 }, out: { potion: 2 }, hint: '약초 두 줌이면 충분해요.' },
  { id: 'r_big', needs: { herb: 2, jelly: 1 }, out: { bigPotion: 1 }, hint: '약초에 무언가 끈적한 것을 더하면…' },
  { id: 'r_mana', needs: { jelly: 1, crystal: 1 }, out: { manaPotion: 2 }, hint: '젤리가 마나를 머금으면 어떻게 될까요?' },
  { id: 'r_str', needs: { mushroom: 2, spore: 1 }, out: { strPotion: 1 }, hint: '불꽃버섯의 열기를 포자로 가둬요.' },
  { id: 'r_guard', needs: { crystal: 1, carp: 2 }, out: { guardPotion: 1 }, hint: '수정과 단단한 비늘.' },
  { id: 'r_soup', needs: { carp: 1, herb: 1 }, out: { fishSoup: 1 }, hint: '연금술사도 밥은 먹어야죠.' },
  { id: 'r_soup2', needs: { trout: 1, herb: 1 }, out: { fishSoup: 2 }, hint: '더 큰 물고기라면 더 많이.' },
  { id: 'r_luck', needs: { stardust: 1, koi: 1 }, out: { luckPotion: 1 }, hint: '밤에만 잡히는 별빛과 별가루.' },
  { id: 'r_secret', needs: { eel: 1, stardust: 1, crystal: 1 }, out: { luckPotion: 2, manaPotion: 2 }, hint: '수정처럼 빛나는 무언가와 별의 가루, 마나의 결정.' },
];
export const BREW_MS = 2400;
export function matchRecipe(items) {
  const cnt = {};
  for (const k of items) cnt[k] = (cnt[k] || 0) + 1;
  const keys = Object.keys(cnt);
  return RECIPES.find(r => Object.keys(r.needs).length === keys.length && keys.every(k => r.needs[k] === cnt[k])) || null;
}

// 지속 효과 (물약·음식)
export const BUFFS = {
  str: { name: '힘', icon: '💪', desc: '공격력 +25%' },
  guard: { name: '수호', icon: '🛡️', desc: '받는 피해 -15%' },
  luck: { name: '행운', icon: '🍀', desc: '장비가 더 잘 나오고, 좋은 물고기가 잘 물려요' },
  regen: { name: '든든함', icon: '🍲', desc: '매초 체력 2% 회복' },
};

// 물고기: where(어디서) · time(언제) · w(잘 잡히는 정도) · diff(힘, 클수록 어려움)
export const FISH = [
  { id: 'carp', where: 'any', time: 'any', w: 50, diff: 1 },
  { id: 'trout', where: 'forest', time: 'any', w: 26, diff: 2 },
  { id: 'koi', where: 'any', time: 'night', w: 12, diff: 3 },
  { id: 'catfish', where: 'river', time: 'night', w: 14, diff: 3 },
  { id: 'eel', where: 'forest', time: 'any', w: 6, diff: 4 },
  { id: 'goldfish', where: 'any', time: 'any', w: 1.2, diff: 5 },
];
export function pickFish(r, { where, night, luck }) {
  const list = FISH.filter(f => (f.where === 'any' || f.where === where || (f.where === 'forest' && where === 'river')) && (f.time === 'any' || (f.time === 'night') === night));
  const w = list.map(f => f.w * (luck && f.diff >= 3 ? 2.2 : 1));
  let x = r() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < list.length; i++) { x -= w[i]; if (x < 0) return list[i]; }
  return list[0];
}

// 게임 속 시간: 현실 1분 = 게임 1시간 (하루 24분). 모든 학생이 같은 시간을 본다.
export const DAY_MS = 24 * 60 * 1000;
export function gameHour(now = Date.now()) { return ((now % DAY_MS) / DAY_MS) * 24; }
export const isNight = (now = Date.now()) => { const h = gameHour(now); return h >= 20 || h < 5; };
