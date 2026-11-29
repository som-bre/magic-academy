// 맵·아이템·몬스터 데이터 (서버와 클라이언트가 같이 쓴다. 그림 코드 없음)
import { buildCampus, buildForest, solidAt } from './world.js';

export const ITEMS = {
  herb: { name: '약초', icon: 'herb', price: 2 },
  mushroom: { name: '불꽃버섯', icon: 'mushroom', price: 3 },
  crystal: { name: '마나 수정', icon: 'crystal', price: 6 },
  jelly: { name: '슬라임 젤리', icon: 'jelly', price: 3 },
  spore: { name: '포자 가루', icon: 'spore', price: 4 },
  stardust: { name: '별가루', icon: 'stardust', price: 12 },
  potion: { name: '체력 물약', icon: 'potion', price: 4, heal: 15, desc: '체력 15 회복' },
  bigPotion: { name: '큰 체력 물약', icon: 'bigpotion', price: 10, heal: 40, desc: '체력 40 회복' },
  manaPotion: { name: '마나 물약', icon: 'potion:#4a8cf0', price: 6, mana: 30, desc: '마나 30 회복' },
  strPotion: { name: '힘의 물약', icon: 'potion:#e8603a', price: 15, buff: ['str', 300], desc: '5분 동안 공격력 +25%' },
  guardPotion: { name: '수호 물약', icon: 'potion:#8a8ad8', price: 15, buff: ['guard', 300], desc: '5분 동안 받는 피해 -15%' },
  luckPotion: { name: '행운의 물약', icon: 'potion:#5fce5a', price: 30, buff: ['luck', 600], desc: '10분 동안 장비와 좋은 물고기가 잘 나와요' },
  fishSoup: { name: '생선 수프', icon: 'soup', price: 10, buff: ['regen', 90], desc: '90초 동안 매초 체력 2% 회복' },
  sludge: { name: '검은 슬러지', icon: 'sludge', price: 1, desc: '조합에 실패한 찌꺼기' },
  carp: { name: '붕어', icon: 'fish:#8a9a6a:#6a7a4a', price: 4, fish: true },
  trout: { name: '무지개 송어', icon: 'fish:#d88a9a:#6a9fd0', price: 8, fish: true },
  koi: { name: '별빛 잉어', icon: 'fish:#f0e6c8:#ffd25a', price: 25, fish: true },
  catfish: { name: '반딧불 메기', icon: 'fish:#5a5070:#d8f06a', price: 20, fish: true },
  eel: { name: '수정 장어', icon: 'fish:#8fd0f0:#8f7af0', price: 32, fish: true },
  goldfish: { name: '황금 비늘 물고기', icon: 'fish:#ffc83a:#ff8a3a', price: 150, fish: true },
};
// price 는 상점에 팔 때 받는 값

// 채집 지점 종류: 얻는 아이템, 개수, 다시 자라는 시간(초)
export const NODE_KINDS = {
  herb: { name: '약초 덤불', drops: [['herb', 1, 2, 1], ['stardust', 1, 1, 0.05]], respawn: 25 },
  mush: { name: '버섯 무리', drops: [['mushroom', 1, 2, 1]], respawn: 30 },
  crystal: { name: '마나 수정 바위', drops: [['crystal', 1, 1, 1], ['stardust', 1, 1, 0.15]], respawn: 45 },
};

// 몬스터: drops = [아이템, 최소, 최대, 확률]
export const MONSTERS = {
  slime: { name: '젤리 슬라임', element: 'water', hp: 10, dmg: 2, speed: 16, exp: 5, gold: [2, 4], drops: [['jelly', 1, 1, 1]], respawn: 12 },
  shade: { name: '그림자 도깨비불', element: 'fire', hp: 12, dmg: 3, speed: 18, exp: 7, gold: [3, 5], drops: [['stardust', 1, 1, 0.08]], respawn: 14 },
  shroomKing: { name: '그림자 버섯왕', element: 'nature', boss: true, hp: 60, dmg: 4, speed: 10, exp: 60, gold: [40, 60], drops: [['spore', 3, 5, 1], ['stardust', 1, 2, 1]], respawn: 45, hitCd: 1600, reach: 16,
    phases: [{ at: 0.6, say: '그분께서… 너희를… 막으라 하셨다…', summon: ['shade', 3, 3] }, { at: 0.25, say: '포자가… 퍼진다… 숲이… 썩는다…', summon: ['shade', 2, 3] }] },
  guardian: { name: '그림자 수호자', element: 'arcane', boss: true, hp: 100, dmg: 4, speed: 9, exp: 120, gold: [80, 120], drops: [['stardust', 3, 5, 1], ['crystal', 2, 4, 1]], respawn: 60, hitCd: 1600, reach: 18,
    phases: [{ at: 0.66, say: '(수호자의 가슴에서 그림자가 쏟아진다)', summon: ['shade', 3, 4] },
      { at: 0.35, flag: 'c_leon', val: 0, who: 'leon', say: '지금이야! 내가 붙잡고 있을게!', stun: 4500 },
      { at: 0.35, flag: 'c_leon', val: 1, say: '(수호자가 분노하며 그림자를 흩뿌린다)', summon: ['shade', 3, 4] }] },
  shroom: { name: '보라 버섯돌이', element: 'nature', hp: 16, dmg: 3, speed: 12, exp: 8, gold: [4, 7], drops: [['spore', 1, 1, 1], ['mushroom', 1, 1, 0.3]], respawn: 18 },
};

export const GATHER_MS = 1200;
export const GATHER_RANGE = 20;
export const ATTACK_RANGE = 80;
export const ATTACK_COOLDOWN = 500;

// ── 가구 ──
// layer: floor(바닥, 발 밑 충돌) / rug(바닥에 깔림, 충돌 없음) / wall(벽에만)
// w,h 는 스프라이트 크기, foot 는 아래에서부터 막히는 높이, recipe 는 제작 재료
export const FURNITURE = {
  bed: { name: '침대', w: 38, h: 52, layer: 'floor', foot: 42, recipe: null },
  desk: { name: '책상', w: 40, h: 42, layer: 'floor', foot: 10, recipe: null },
  chair: { name: '의자', w: 18, h: 26, layer: 'floor', foot: 8, recipe: null },
  bookshelf: { name: '책장', w: 32, h: 54, layer: 'floor', foot: 10, recipe: { gold: 40, herb: 2 } },
  chest: { name: '보물 상자', w: 26, h: 22, layer: 'floor', foot: 12, recipe: null },
  lamp: { name: '마법 램프', w: 14, h: 38, layer: 'floor', foot: 6, recipe: null },
  plant: { name: '화분', w: 20, h: 30, layer: 'floor', foot: 8, recipe: { herb: 3 } },
  cauldron: { name: '가마솥', w: 30, h: 32, layer: 'floor', foot: 12, recipe: { crystal: 2, jelly: 3 } },
  crystalBall: { name: '수정구', w: 16, h: 22, layer: 'floor', foot: 6, recipe: { crystal: 3, stardust: 1 } },
  rug: { name: '러그', w: 78, h: 36, layer: 'rug', foot: 0, recipe: { spore: 2, gold: 20 } },
  window: { name: '아치 창문', w: 62, h: 48, layer: 'wall', foot: 0, recipe: { crystal: 1, gold: 30 } },
  potionShelf: { name: '물약 선반', w: 36, h: 24, layer: 'wall', foot: 0, recipe: { jelly: 2, mushroom: 2, gold: 15 } },
  banner: { name: '학부 깃발', w: 16, h: 28, layer: 'wall', foot: 0, recipe: { spore: 2, gold: 10 } },
  candle: { name: '둥둥 촛불', w: 6, h: 14, layer: 'wall', foot: 0, recipe: { jelly: 1, gold: 5 } },
  clock: { name: '벽시계', w: 20, h: 26, layer: 'wall', foot: 0, recipe: null },
};

// ── 상점 (행상인 모모) ──
export const SHOP = [
  { item: 'potion', price: 8 },
  { item: 'bigPotion', price: 20 },
  { furn: 'bed', price: 50 },
  { furn: 'desk', price: 25 },
  { furn: 'chair', price: 15 },
  { furn: 'chest', price: 30 },
  { furn: 'lamp', price: 35 },
  { furn: 'clock', price: 45 },
];
export const SHOP_RANGE = 36;
export const NPC_RANGE = 36;
export const NPCS = {
  // step: 이 이야기 단계에서만 나타난다
  forest: [
    { id: 'sera_river', name: '세라 윈터벨', icon: '⚗️', x: 76 * 16, y: 23 * 16, step: 'defend', look: { style: 'bob', hair: '#6b4a3a', eye: '#4caf6a', skin: 'fair', dept: 'alchemy', ears: 'human' } },
  ],
  campus: [
    { id: 'sera', name: '세라 윈터벨', icon: '⚗️', x: 64 * 16, y: 58.6 * 16, look: { style: 'bob', hair: '#6b4a3a', eye: '#4caf6a', skin: 'fair', dept: 'alchemy', ears: 'human' } },
    { id: 'kai', name: '카이 브람블', icon: '⚙️', x: 53.5 * 16, y: 44.4 * 16, look: { style: 'spiky', hair: '#2a2630', eye: '#e8962e', skin: 'tan', dept: 'magitech', ears: 'human' } },
    { id: 'noel', name: '노엘 아스테어', icon: '📚', x: 17.5 * 16, y: 26.6 * 16, look: { style: 'long', hair: '#c9cde0', eye: '#9a6ad8', skin: 'peach', dept: 'magic', ears: 'elf' } },
  ],
  dorm: [
    { id: 'shop', name: '행상인 모모', icon: '🛍', x: 70, y: 100, look: { style: 'wavy', hair: '#c95446', eye: '#e8962e', skin: 'peach', dept: 'magitech', ears: 'elf' } },
    { id: 'prof', name: '엘로딘 교수', icon: '📜', x: 150, y: 96, look: { style: 'curtain', hair: '#c9cde0', eye: '#7a84a4', skin: 'fair', dept: 'magic', ears: 'elf' } },
  ],
};

// ── 과제 ──
// goal: gather(채집 지점 종류) / kill(몬스터) / deliver(가방에서 내기) / room(방에 놓인 가구 수)
// reward: gold, exp, items(가방), furn(가구)
export const QUESTS_MAIN = [
  { id: 'm1', title: '첫 수업: 약초 채집', talk: '어서 와요, 신입생. 마법의 기본은 재료를 아는 것부터예요. 별빛 숲에서 약초를 모아 볼까요?',
    desc: '별빛 숲에서 약초 덤불을 3번 채집하기', goal: { type: 'gather', target: 'herb', n: 3 }, reward: { gold: 20, exp: 15, items: { potion: 2 } } },
  { id: 'm2', title: '슬라임 퇴치 실습', talk: '좋아요. 이번엔 실전이에요. 숲의 젤리 슬라임이 너무 많아졌대요.',
    desc: '젤리 슬라임 3마리 물리치기', goal: { type: 'kill', target: 'slime', n: 3 }, reward: { gold: 30, exp: 20 } },
  { id: 'm3', title: '버섯돌이 조사', talk: '보라 버섯돌이는 슬라임보다 질겨요. 물약을 챙겨 가요.',
    desc: '보라 버섯돌이 2마리 물리치기', goal: { type: 'kill', target: 'shroom', n: 2 }, reward: { gold: 40, exp: 25, items: { bigPotion: 1 } } },
  { id: 'm4', title: '연금술 재료 납품', talk: '연금술학부에서 실습 재료가 모자란대요. 모아 온 걸 나눠 줄 수 있을까요?',
    desc: '슬라임 젤리 3개, 불꽃버섯 2개 가져오기', goal: { type: 'deliver', items: { jelly: 3, mushroom: 2 } }, reward: { gold: 60, exp: 30 } },
  { id: 'm5', title: '내 방 꾸미기', talk: '공부만 하면 지쳐요. 기숙사 방을 아늑하게 꾸며 보세요.',
    desc: '내 방에 가구 5개 놓기', goal: { type: 'room', n: 5 }, reward: { gold: 50, exp: 20, furn: { lamp: 1 } } },
  { id: 'm6', title: '마나 수정 채굴', talk: '마지막 과제예요. 마나 수정은 마법 도구의 심장이죠.',
    desc: '마나 수정 바위를 3번 채집하기', goal: { type: 'gather', target: 'crystal', n: 3 }, reward: { gold: 80, exp: 40, items: { stardust: 1 } } },
];
export const QUESTS_DAILY = [
  { id: 'd-herb', title: '약초 바구니', desc: '약초 덤불 5번 채집', goal: { type: 'gather', target: 'herb', n: 5 }, reward: { gold: 25, exp: 15 } },
  { id: 'd-mush', title: '버섯 따기', desc: '버섯 무리 4번 채집', goal: { type: 'gather', target: 'mush', n: 4 }, reward: { gold: 25, exp: 15 } },
  { id: 'd-slime', title: '슬라임 정리', desc: '젤리 슬라임 5마리 물리치기', goal: { type: 'kill', target: 'slime', n: 5 }, reward: { gold: 35, exp: 25 } },
  { id: 'd-shroom', title: '버섯돌이 견제', desc: '보라 버섯돌이 3마리 물리치기', goal: { type: 'kill', target: 'shroom', n: 3 }, reward: { gold: 40, exp: 30 } },
  { id: 'd-spore', title: '포자 가루 납품', desc: '포자 가루 3개 가져오기', goal: { type: 'deliver', items: { spore: 3 } }, reward: { gold: 30, exp: 20 } },
  { id: 'd-crystal', title: '수정 납품', desc: '마나 수정 2개 가져오기', goal: { type: 'deliver', items: { crystal: 2 } }, reward: { gold: 40, exp: 25 } },
];
export const DAILY_COUNT = 3;
export const ROOM_WALL = 62;
// 새 학생에게 주는 것: 방에 놓여 있는 것 + 가방에 든 것
export const STARTER_ROOM = [{ kind: 'window', x: 98, y: 4 }, { kind: 'bed', x: 206, y: 42 }];
export const STARTER_FURN = { desk: 1, chair: 1, plant: 1, rug: 1, candle: 2 };
const ROOM_EXIT = { x: 108, y: 168, w: 40, h: 16 }; // 문 앞은 비워 둔다

const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
export function footRect(kind, x, y) {
  const f = FURNITURE[kind];
  return { x: x + 1, y: y + f.h - f.foot, w: f.w - 2, h: f.foot };
}
export function canPlace(items, kind, x, y, ignoreUid = null) {
  const f = FURNITURE[kind];
  if (!f || !Number.isInteger(x) || !Number.isInteger(y)) return false;
  if (x < 0 || x + f.w > 256) return false;
  const others = items.filter(it => it.uid !== ignoreUid);
  if (f.layer === 'wall') {
    if (y < 2 || y + f.h > ROOM_WALL - 1) return false;
    const box = { x, y, w: f.w, h: f.h };
    return !others.some(o => FURNITURE[o.kind].layer === 'wall' && overlap(box, { x: o.x, y: o.y, w: FURNITURE[o.kind].w, h: FURNITURE[o.kind].h }));
  }
  if (f.layer === 'rug') return y >= ROOM_WALL && y + f.h <= 184;
  const foot = footRect(kind, x, y);
  if (foot.y < ROOM_WALL - 10 || y + f.h > 183) return false; // 벽에 붙여 세울 수 있게 조금 여유
  if (overlap(foot, ROOM_EXIT)) return false;
  return !others.some(o => FURNITURE[o.kind].layer === 'floor' && overlap(foot, footRect(o.kind, o.x, o.y)));
}

const CAMPUS = buildCampus();
export const MAPS = {
  dorm: {
    name: '기숙사 공용실', w: 256, h: 184,
    bounds: { x1: 6, x2: 250, y1: 70, y2: 181 },
    spawn: { x: 128, y: 140 },
    exits: [
      { x: 110, y: 176, w: 36, h: 8, to: 'campus', arrive: { x: CAMPUS.dormDoor.x, y: CAMPUS.dormDoor.y + 16 }, label: '학원 마당 ▼', edge: 'bottom' },
      { x: 244, y: 118, w: 12, h: 28, to: 'myroom', arrive: { x: 128, y: 160 }, label: '내 방 ▶', edge: 'right' },
    ],
    blocks: [{ x: 64, y: 96, w: 12, h: 6 }, { x: 144, y: 92, w: 12, h: 6 }], // 행상인, 교수 자리
    safe: true,
  },
  room: {
    name: '내 방', w: 256, h: 184,
    bounds: { x1: 6, x2: 250, y1: 70, y2: 181 },
    spawn: { x: 128, y: 160 },
    exits: [{ x: 110, y: 176, w: 36, h: 8, to: 'dorm', arrive: { x: 232, y: 132 }, label: '공용실 ▼', edge: 'bottom' }],
    blocks: [],
    safe: true,
  },
  campus: CAMPUS,
  forest: buildForest(),
};

// 'room:abcd' 같은 개인 방은 MAPS.room 설정을 쓴다
export const mapDef = id => (String(id).startsWith('room:') ? MAPS.room : MAPS[id]);

export function blockedOn(map, x, y, pad = 4) {
  const m = mapDef(map);
  if (!m) return true;
  const b = m.bounds;
  if (x < b.x1 || x > b.x2 || y < b.y1 || y > b.y2) return true;
  if (m.tiles) return solidAt(m, x - pad, y - 2) || solidAt(m, x + pad, y - 2) || solidAt(m, x - pad, y + 1) || solidAt(m, x + pad, y + 1) || solidAt(m, x, y - 2) || solidAt(m, x, y + 1);
  return m.blocks.some(r => x + pad > r.x && x - pad < r.x + r.w && y + 1 > r.y && y - 2 < r.y + r.h);
}

export const expToNext = level => 20 * level;
