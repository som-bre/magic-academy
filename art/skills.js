// 전투 데이터: 속성, 학부별 전투 방식, 전공(직업 트리), 스킬. 서버와 클라이언트가 같이 쓴다.

// ── 속성: 불 → 자연 → 번개 → 물 → 불 (화살표 방향으로 강하다) ──
export const ELEMENTS = {
  arcane: { name: '비전', icon: '✦', color: '#c08aff' },
  fire: { name: '불', icon: '🔥', color: '#ff7a3a' },
  water: { name: '물', icon: '💧', color: '#4aa8ff' },
  nature: { name: '자연', icon: '🌿', color: '#5fce5a' },
  lightning: { name: '번개', icon: '⚡', color: '#ffe04a' },
};
export const BEATS = { fire: 'nature', nature: 'lightning', lightning: 'water', water: 'fire' };
export function elemMult(atk, def) {
  if (!atk || !def || atk === 'arcane' || def === 'arcane') return 1;
  if (BEATS[atk] === def) return 1.5;
  if (BEATS[def] === atk) return 0.7;
  return 1;
}

// ── 학부별 기본 공격과 체질 ──
export const STYLE = {
  magic: {
    name: '마력탄', kind: 'bolt', range: 92, cd: 650, mult: 1.0, element: 'arcane', hp: 0.9, mp: 1.35, armor: 0,
    role: '원거리 마법사', desc: '멀리서 마력탄을 쏴요. 몸은 약하지만 마나가 많고 강한 광역 마법을 써요.',
  },
  alchemy: {
    name: '플라스크 투척', kind: 'flask', range: 72, cd: 850, mult: 0.75, splash: 20, element: 'nature', poison: 0.3, hp: 1.05, mp: 1.0, armor: 0.05,
    role: '중거리 투척·지원', desc: '플라스크를 던져 주변까지 맞히고 독을 남겨요. 회복 물약으로 동료도 살려요.',
  },
  magitech: {
    name: '마력 건틀릿', kind: 'melee', range: 30, cd: 480, mult: 1.35, element: 'lightning', hp: 1.4, mp: 0.8, armor: 0.12,
    role: '근접 전사·기계', desc: '가까이 붙어 건틀릿으로 때려요. 튼튼하고, 포탑을 세워 같이 싸워요.',
  },
};

// ── 전공 (Lv 5에 하나를 고른다) ──
export const SPEC_LEVEL = 5;
export const SPECS = {
  magic: [
    { id: 'elemental', name: '원소술사', desc: '불과 번개로 넓은 곳을 쓸어버려요.' },
    { id: 'arcanist', name: '비전술사', desc: '마나 보호막과 연발 마법으로 오래 버티며 싸워요.' },
  ],
  alchemy: [
    { id: 'toxic', name: '독술사', desc: '독을 쌓고 한꺼번에 터뜨려요.' },
    { id: 'bomber', name: '폭약사', desc: '폭탄으로 한 번에 크게 터뜨려요.' },
  ],
  magitech: [
    { id: 'ironclad', name: '강철 기사', desc: '단단한 장갑으로 버티며 땅을 내리쳐요.' },
    { id: 'engineer', name: '기계 공학자', desc: '포탑과 드론, 레일건으로 멀리서도 싸워요.' },
  ],
};

// ── 스킬 ──
// type: active / passive · target: enemy(가까운 적) / self / around(내 주변)
// lv: 배울 수 있는 레벨 · max: 최대 단계 · spec: 전공 스킬이면 전공 id
export const SKILL_MAX = 3;
export const SKILLS = {
  // 마법학부
  m_fireball: { dept: 'magic', name: '화염구', icon: '🔥', type: 'active', lv: 1, mp: 8, cd: 4000, element: 'fire', target: 'enemy', range: 100, r: 24, mult: 1.6, desc: '불덩이를 던져 맞은 곳 주변을 태워요.' },
  m_frost: { dept: 'magic', name: '서리 화살', icon: '❄️', type: 'active', lv: 3, mp: 6, cd: 3000, element: 'water', target: 'enemy', range: 100, mult: 1.3, slow: 3000, desc: '얼음 화살로 맞히고 3초 동안 느리게 해요.' },
  m_chain: { dept: 'magic', spec: 'elemental', name: '연쇄 번개', icon: '⚡', type: 'active', lv: 5, mp: 12, cd: 6000, element: 'lightning', target: 'enemy', range: 100, mult: 1.3, chain: 3, desc: '번개가 적 사이를 튀어 다녀요. 단계마다 한 마리 더.' },
  m_attune: { dept: 'magic', spec: 'elemental', name: '원소 공명', icon: '🌀', type: 'passive', lv: 6, desc: '약점 속성으로 때리면 피해가 단계마다 15% 더 커져요.' },
  m_meteor: { dept: 'magic', spec: 'elemental', name: '유성 낙하', icon: '☄️', type: 'active', lv: 8, mp: 20, cd: 12000, element: 'fire', target: 'enemy', range: 110, r: 42, mult: 2.8, desc: '하늘에서 유성을 떨어뜨려 넓은 곳에 큰 피해.' },
  m_barrier: { dept: 'magic', spec: 'arcanist', name: '마나 보호막', icon: '🛡️', type: 'active', lv: 5, mp: 10, cd: 14000, target: 'self', shield: 12, desc: '8초 동안 피해를 대신 받아 주는 보호막.' },
  m_flow: { dept: 'magic', spec: 'arcanist', name: '마나 흐름', icon: '💠', type: 'passive', lv: 6, desc: '마나 회복 30%, 기본 공격 8% 증가 (단계마다).' },
  m_missiles: { dept: 'magic', spec: 'arcanist', name: '비전 연발', icon: '✨', type: 'active', lv: 8, mp: 12, cd: 6000, element: 'arcane', target: 'enemy', range: 110, mult: 0.8, count: 4, desc: '마법 화살 여러 발이 근처 적을 쫓아가요.' },
  // 연금술학부
  m_dummy: null,
  a_acid: { dept: 'alchemy', name: '산성 플라스크', icon: '🧪', type: 'active', lv: 1, mp: 7, cd: 4000, element: 'nature', target: 'enemy', range: 80, r: 28, mult: 1.2, poison: 3000, desc: '산성 물약이 터져 주변 적에게 피해와 독.' },
  a_heal: { dept: 'alchemy', name: '회복 물약', icon: '💚', type: 'active', lv: 3, mp: 10, cd: 10000, target: 'self', heal: 0.2, r: 48, desc: '나와 근처 학생의 체력을 20% 회복 (단계마다 +5%).' },
  a_cloud: { dept: 'alchemy', spec: 'toxic', name: '독안개', icon: '☁️', type: 'active', lv: 5, mp: 14, cd: 10000, element: 'nature', target: 'enemy', range: 80, r: 34, mult: 0.45, dur: 5000, desc: '5초 동안 독안개가 남아 안의 적을 계속 깎아요.' },
  a_virulent: { dept: 'alchemy', spec: 'toxic', name: '맹독', icon: '☠️', type: 'passive', lv: 6, desc: '독 피해 25% 증가 (단계마다).' },
  a_plague: { dept: 'alchemy', spec: 'toxic', name: '역병 폭발', icon: '💥', type: 'active', lv: 8, mp: 16, cd: 12000, element: 'nature', target: 'around', r: 90, mult: 1.6, desc: '근처의 중독된 적을 모두 터뜨리고 독을 퍼뜨려요.' },
  a_bomb: { dept: 'alchemy', spec: 'bomber', name: '화염 폭탄', icon: '💣', type: 'active', lv: 5, mp: 12, cd: 6000, element: 'fire', target: 'enemy', range: 80, r: 36, mult: 2.0, desc: '큰 폭탄을 던져 넓게 터뜨려요.' },
  a_volatile: { dept: 'alchemy', spec: 'bomber', name: '휘발성 배합', icon: '⚗️', type: 'passive', lv: 6, desc: '폭발 범위 15%, 피해 10% 증가 (단계마다).' },
  a_cluster: { dept: 'alchemy', spec: 'bomber', name: '집속 폭탄', icon: '🎆', type: 'active', lv: 8, mp: 16, cd: 9000, element: 'fire', target: 'enemy', range: 80, r: 22, mult: 1.1, count: 4, desc: '작은 폭탄 네 개가 흩어져 터져요.' },
  // 마공학부
  t_dash: { dept: 'magitech', name: '로켓 대시', icon: '🚀', type: 'active', lv: 1, mp: 6, cd: 5000, element: 'lightning', target: 'enemy', range: 80, mult: 1.5, desc: '적에게 돌진해 지나가는 길의 적을 모두 때려요.' },
  t_turret: { dept: 'magitech', name: '마력 포탑', icon: '🗼', type: 'active', lv: 3, mp: 12, cd: 15000, element: 'lightning', target: 'self', mult: 0.6, dur: 10000, desc: '10초 동안 근처 적을 쏘는 포탑을 세워요.' },
  t_slam: { dept: 'magitech', spec: 'ironclad', name: '지진 강타', icon: '🔨', type: 'active', lv: 5, mp: 10, cd: 7000, element: 'nature', target: 'around', r: 38, mult: 1.8, stun: 1000, desc: '땅을 내리쳐 주변 적에게 피해를 주고 잠깐 기절시켜요.' },
  t_plating: { dept: 'magitech', spec: 'ironclad', name: '강화 장갑', icon: '🦾', type: 'passive', lv: 6, desc: '받는 피해 8% 감소, 최대 체력 10% 증가 (단계마다).' },
  t_overload: { dept: 'magitech', spec: 'ironclad', name: '과부하', icon: '🔋', type: 'active', lv: 8, mp: 15, cd: 18000, target: 'self', dur: 6000, desc: '6초 동안 공격 속도 50%, 공격력 30% 증가.' },
  t_drone: { dept: 'magitech', spec: 'engineer', name: '수리 드론', icon: '🛸', type: 'active', lv: 5, mp: 10, cd: 16000, target: 'self', dur: 6000, heal: 0.05, desc: '6초 동안 매초 체력을 5%씩 고쳐요.' },
  t_upgrade: { dept: 'magitech', spec: 'engineer', name: '포탑 개량', icon: '🔧', type: 'passive', lv: 6, desc: '포탑 피해 25% 증가, 포탑 지속 시간 +3초 (단계마다).' },
  t_railgun: { dept: 'magitech', spec: 'engineer', name: '레일건', icon: '🔫', type: 'active', lv: 8, mp: 16, cd: 10000, element: 'lightning', target: 'enemy', range: 140, mult: 2.4, pierce: true, desc: '일직선으로 꿰뚫는 레일건. 길 위의 적이 모두 맞아요.' },
};
delete SKILLS.m_dummy;

export const skillsOf = dept => Object.entries(SKILLS).filter(([, s]) => s.dept === dept).map(([id, s]) => ({ id, ...s }));
// 단계에 따른 배율 (2단계부터 20%씩)
export const rankMult = rank => 1 + 0.2 * Math.max(0, rank - 1);
// 레벨별 스킬 포인트: 레벨마다 1 (Lv1에 1점)
export const skillPoints = level => Math.max(0, level);
export const spentPoints = skills => Object.values(skills || {}).reduce((a, b) => a + b, 0);
export const RESET_COST = 50;

export function canLearn(save, id) {
  const sk = SKILLS[id];
  if (!sk || sk.dept !== save.profile?.dept) return '다른 학부의 스킬이에요.';
  const rank = save.skills?.[id] || 0;
  if (rank >= SKILL_MAX) return '이미 최고 단계예요.';
  if (save.level < sk.lv + rank * 2) return `Lv ${sk.lv + rank * 2}부터 배울 수 있어요.`;
  if (sk.spec && sk.spec !== save.spec) return '이 전공을 골라야 배울 수 있어요.';
  if (spentPoints(save.skills) >= skillPoints(save.level)) return '스킬 포인트가 없어요.';
  return null;
}
