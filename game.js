// 루멘가드 클라이언트: 캐릭터 만들기 → 접속 → 기숙사·별빛 숲에서 걷기, 채팅, 채집, 사냥
import { student, STYLES, HAIR, EYE, SKIN, DEPT } from './art/characters.js';
import { roomLayout, roomBackground, ROOM_W, ROOM_H } from './art/room.js';
import { NODE_SPRITES, doormat } from './art/forest.js';
import * as F from './art/furniture.js';
import { MAPS, ITEMS, MONSTERS, GATHER_RANGE, ATTACK_RANGE, blockedOn, mapDef, FURNITURE, canPlace, footRect, SHOP, SHOP_RANGE, NPCS, NPC_RANGE } from './art/maps.js';
import { SERVER_URL } from './config.js';
import { OBJ, zoneAt } from './art/world.js';
import { renderGround, objSprite, objKey, TILE_COLOR } from './art/worldart.js';
import { ELEMENTS, BEATS, STYLE, SKILLS, SPECS, SPEC_LEVEL, SKILL_MAX, skillsOf, canLearn, RESET_COST } from './art/skills.js';
import { Pix } from './art/engine.js';
import { SLOTS, RARITY, AFFIX, gearName, gearLines, gearScore, enhanceCost, ENHANCE_CHANCE, gearPrice, PLUS_MAX } from './art/gear.js';
import { gearIcon } from './art/gearart.js';
import { RECIPES, BUFFS, BREW_MS, gameHour, isNight } from './art/craft.js';
import { G as TILE } from './art/world.js';
import { sfx, music, unlockAudio, setVolume, audioSettings } from './art/sound.js';
import { CAST, IDLE_TALK, STORY } from './art/story.js';
import { shade, shroomKing, guardian, QOBJ_SPRITES, starStone } from './art/bestiary.js';
const { icon, slime, shroomling } = F;

const S = 3;                        // 화면 배율
const ANCHOR_X = 18, ANCHOR_Y = 35; // 캐릭터 스프라이트에서 발 위치
const SPEED = 72;                   // px/초
const $ = id => document.getElementById(id);

const HAIR_KO = { indigo: '남보라', brown: '갈색', black: '흑발', blonde: '금발', silver: '은발', pink: '분홍', red: '빨강', mint: '민트', violet: '보라' };
const EYE_KO = { violet: '보라', green: '초록', blue: '파랑', amber: '호박', red: '빨강', gray: '회색' };
const SKIN_KO = { fair: '하얀', peach: '복숭아', tan: '구릿빛', deep: '갈색' };

// ───────── 캐릭터 만들기 ─────────
const store = {
  get() { try { return JSON.parse(localStorage.getItem('lumengard.profile')); } catch { return null; } },
  set(p) { try { localStorage.setItem('lumengard.profile', JSON.stringify(p)); } catch { /* 저장 못 해도 진행 */ } },
  // 계정이 생기기 전에 이 기기에서 키우던 캐릭터의 키 (가입할 때 계정으로 옮긴다)
  legacy() { try { const t = localStorage.getItem('lumengard.token'); return t && /^[a-f0-9]{32}$/.test(t) ? t : null; } catch { return null; } },
  dropLegacy() { try { localStorage.removeItem('lumengard.token'); } catch { /* 무시 */ } },
  session() { try { return localStorage.getItem('lumengard.session'); } catch { return null; } },
  setSession(v) { try { if (v) localStorage.setItem('lumengard.session', v); else localStorage.removeItem('lumengard.session'); } catch { /* 무시 */ } },
};
let profile = Object.assign({ name: '', dept: 'magic', style: 'long', hair: HAIR.indigo, eye: EYE.violet, skin: 'fair', ears: 'human' }, store.get() || {});

function optButton(container, { label, selected, onClick, swatch, cls, child }) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'opt' + (swatch ? ' swatch' : '') + (cls ? ' ' + cls : '') + (selected ? ' sel' : '');
  if (swatch) { b.style.background = swatch; b.title = label; } else if (child) { b.append(child, label); } else { b.textContent = label; }
  b.addEventListener('click', onClick);
  container.append(b);
}

function renderCreate() {
  $('portrait').replaceChildren(student(profile).canvas(6));
  const groups = {
    'o-dept': Object.entries(DEPT).map(([k, d]) => ({ label: d.name, key: 'dept', val: k })),
    'o-style': Object.entries(STYLES).map(([k, s]) => ({ label: s.name, key: 'style', val: k, cls: 'style', child: student({ ...profile, style: k }).canvas(2) })),
    'o-hair': Object.entries(HAIR).map(([k, c]) => ({ label: HAIR_KO[k], key: 'hair', val: c, swatch: c })),
    'o-eye': Object.entries(EYE).map(([k, c]) => ({ label: EYE_KO[k], key: 'eye', val: c, swatch: c })),
    'o-skin': Object.entries(SKIN).map(([k, c]) => ({ label: SKIN_KO[k], key: 'skin', val: k, swatch: c[0] })),
    'o-ears': [{ label: '사람 귀', key: 'ears', val: 'human' }, { label: '엘프 귀', key: 'ears', val: 'elf' }],
  };
  for (const [id, opts] of Object.entries(groups)) {
    const el = $(id); el.replaceChildren();
    opts.forEach(o => optButton(el, { ...o, selected: profile[o.key] === o.val, onClick: () => { profile[o.key] = o.val; renderCreate(); } }));
  }
}
$('name').value = profile.name;
$('name').addEventListener('input', e => { profile.name = e.target.value; });
$('enter').addEventListener('click', () => {
  profile.name = $('name').value.trim();
  if (!profile.name) { $('name').focus(); $('name').placeholder = '이름이 필요해요!'; return; }
  store.set(profile);
  if (editRid) play(editRid, profile); else sendMsg({ t: 'charCreate', profile });
});
$('create-back').addEventListener('click', () => showScreen('select'));
$('edit').addEventListener('click', () => backToSelect());
renderCreate();

// ───────── 계정: 로그인 · 회원가입 · 캐릭터 선택 ─────────
let account = null, editRid = null, currentRid = null, authMode = 'login';
function showScreen(id) { ['auth', 'select', 'create', 'game'].forEach(s => $(s).classList.toggle('hidden', s !== id)); }
function setAuthMode(mode) {
  authMode = mode;
  document.querySelectorAll('.atab').forEach(b => b.classList.toggle('on', b.dataset.mode === mode));
  document.querySelectorAll('.reg-only').forEach(el => el.classList.toggle('hidden', mode !== 'register' || (el.id === 'legacy-row' && !legacyName())));
  $('a-go').textContent = mode === 'login' ? '로그인 ✦' : '가입하기 ✦';
  $('a-pass').autocomplete = mode === 'login' ? 'current-password' : 'new-password';
  $('a-err').textContent = '';
}
const legacyName = () => (store.legacy() && store.get()?.name) || null;
$('legacy-text').textContent = `이 기기에서 키우던 「${legacyName() || ''}」 캐릭터를 계정으로 옮기기`;
document.querySelectorAll('.atab').forEach(b => b.addEventListener('click', () => setAuthMode(b.dataset.mode)));
$('auth-form').addEventListener('submit', e => {
  e.preventDefault();
  const user = $('a-user').value.trim(), pass = $('a-pass').value;
  if (authMode === 'register' && pass !== $('a-pass2').value) { $('a-err').textContent = '비밀번호 확인이 달라요.'; return; }
  if (!ws || ws.readyState !== 1) { $('a-err').textContent = '서버에 연결하는 중이에요. 잠시 후 다시 눌러 주세요.'; return; }
  $('a-err').textContent = '확인하는 중…';
  sendMsg({ t: 'auth', mode: authMode, user, pass, legacy: authMode === 'register' && $('a-legacy').checked ? store.legacy() : undefined });
});
$('logout').addEventListener('click', () => {
  sendMsg({ t: 'logout', session: store.session() });
  store.setSession(null); account = null; setAuthMode('login'); showScreen('auth');
});
$('quit').addEventListener('click', () => {
  const pass = prompt('계정과 모든 캐릭터를 지워요. 되돌릴 수 없어요. 계속하려면 비밀번호를 입력해 주세요.');
  if (pass) sendMsg({ t: 'deleteAccount', pass });
});
function renderSelect() {
  $('sel-title').textContent = `${account.user} 님의 캐릭터`;
  $('sel-sub').textContent = `캐릭터 ${account.chars.length}/${account.max}`;
  const box = $('chars'); box.replaceChildren();
  account.chars.forEach(c => {
    const card = document.createElement('div'); card.className = 'cslot';
    const pic = student(c.profile).canvas(3);
    const nm = document.createElement('b'); nm.textContent = c.profile.name;
    const badge = document.createElement('span'); badge.className = 'badge'; badge.textContent = DEPT[c.profile.dept].name; badge.style.background = DEPT[c.profile.dept].color;
    const info = document.createElement('small'); info.textContent = `Lv ${c.level} · ${c.gold} G · 이야기 ${Math.min(c.ch + 1, STORY.length)}/${STORY.length}`;
    const cb = document.createElement('div'); cb.className = 'cb';
    const go = document.createElement('button'); go.textContent = '플레이 ▶'; go.onclick = () => play(c.rid);
    const ed = document.createElement('button'); ed.className = 'sub'; ed.textContent = '외모 바꾸기';
    ed.onclick = () => { editRid = c.rid; profile = { ...c.profile }; $('name').value = profile.name; $('enter').textContent = '이대로 들어가기 ✦'; renderCreate(); showScreen('create'); };
    const del = document.createElement('button'); del.className = 'del'; del.textContent = '삭제';
    del.onclick = () => { if (prompt(`정말 지울까요? 되돌릴 수 없어요. 지우려면 캐릭터 이름 「${c.profile.name}」을 그대로 적어 주세요.`) === c.profile.name) sendMsg({ t: 'charDelete', rid: c.rid }); };
    cb.append(go, ed, del);
    card.append(pic, nm, badge, info, cb); box.append(card);
  });
  if (account.chars.length < account.max) {
    const add = document.createElement('div'); add.className = 'cslot empty'; add.textContent = '＋ 새 캐릭터 만들기';
    add.onclick = () => { editRid = null; profile = { name: '', dept: 'magic', style: 'long', hair: HAIR.indigo, eye: EYE.violet, skin: 'fair', ears: 'human' }; $('name').value = ''; $('enter').textContent = '입학하기 ✦'; renderCreate(); showScreen('create'); };
    box.append(add);
  }
}
function play(rid, prof) {
  currentRid = rid;
  const c = account?.chars.find(x => x.rid === rid);
  if (prof || c) profile = { ...(prof || c.profile) };
  sendMsg({ t: 'play', rid, profile: prof });
}
function backToSelect() {
  currentRid = null;
  if (ws) { ws.onclose = null; ws.close(); ws = null; }
  players.clear(); myId = null;
  connect();
['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, unlockAudio));
$('set-btn').addEventListener('click', () => { const a = audioSettings(); $('vol-music').value = a.music; $('vol-sfx').value = a.sfx; $('setpop').classList.toggle('hidden'); });
$('set-close').addEventListener('click', () => $('setpop').classList.add('hidden'));
$('vol-music').addEventListener('input', e => setVolume('music', +e.target.value));
$('vol-sfx').addEventListener('input', e => { setVolume('sfx', +e.target.value); sfx('pickup'); });
}

// ───────── 맵 그림 준비 ─────────
const cv = $('cv'), ctx = cv.getContext('2d');
cv.width = ROOM_W * S; cv.height = ROOM_H * S;
ctx.imageSmoothingEnabled = false;

function prepLayout({ bg, objects }) {
  return { bg: bg.canvas(S), objects: objects.map(o => ({ ...o, img: o.s.canvas(S), kind: 'obj' })) };
}
const dormRaw = roomLayout();
dormRaw.bg.blit(doormat(), 110, 175);
const LAYOUTS = { dorm: prepLayout(dormRaw) };
// 큰 바깥 맵: 땅은 1배 크기 그림 한 장, 나무·건물은 배율을 입힌 스프라이트를 화면에 보이는 것만 그린다
const objCache = new Map();
function objImg(k, v) {
  const key = objKey(k, v);
  if (!objCache.has(key)) objCache.set(key, objSprite(k, v).canvas(S));
  return objCache.get(key);
}
function bigLayout(id) {
  const m = MAPS[id];
  const objects = m.objs.map(o => ({ x: o.x, y: o.y, k: o.k, v: o.v, w: OBJ[o.k].w, h: OBJ[o.k].h, z: o.y + OBJ[o.k].h - 2, data: o.data }));
  const mini = document.createElement('canvas'); mini.width = m.tw; mini.height = m.th;
  const mc = mini.getContext('2d');
  for (let y = 0; y < m.th; y++) for (let x = 0; x < m.tw; x++) { mc.fillStyle = TILE_COLOR[m.tiles[y * m.tw + x]]; mc.fillRect(x, y, 1, 1); }
  m.objs.filter(o => OBJ[o.k].w > 60).forEach(o => { mc.fillStyle = '#e3dac8'; mc.fillRect(Math.round(o.x / 16), Math.round((o.y + OBJ[o.k].h * 0.5) / 16), Math.round(OBJ[o.k].w / 16), Math.round(OBJ[o.k].h * 0.45 / 16)); });
  return { big: true, ground: renderGround(m), objects, mini, w: m.w, h: m.h };
}
function layoutFor(id) {
  if (!LAYOUTS[id] && MAPS[id]?.tiles) LAYOUTS[id] = bigLayout(id);
  return LAYOUTS[id];
}
const VIEW_W = ROOM_W, VIEW_H = ROOM_H;
const cam = { x: 0, y: 0 };
let showMini = true;
const fxs = [];            // 스킬·공격 효과
let summons = [], clouds = [];
const cdEnd = {};          // 스킬 재사용 끝나는 시각 (performance.now 기준)
const styleNow = () => STYLE[profile.dept] || STYLE.magic;
// 마공학 포탑 그림
const TURRET_IMG = (() => {
  const p = new Pix(16, 22);
  p.rect(3, 16, 10, 5, '#555a62'); p.hline(3, 12, 16, '#7a8088');
  p.rect(6, 9, 4, 8, '#6a7078');
  p.ellipseBox(2, 2, 12, 10, '#e58a38'); p.ellipseBox(4, 3, 5, 4, '#ffb870');
  p.rect(10, 6, 6, 3, '#3a3e46');
  p.ellipse(8, 7, 2, 2, '#ffe04a'); p.set(7, 6, '#ffffff');
  return p.outline().canvas(S);
})();
let autoOn = false;
let zoneNow = null, zoneBanner = null; // 지역에 들어서면 이름을 띄운다
function setAuto(on, tell = true) {
  autoOn = on;
  $('auto-btn').classList.toggle('on', on);
  $('auto-btn').textContent = on ? '⚔ 자동 사냥 중 (T)' : '⚔ 자동 사냥 (T)';
  if (tell) sendMsg({ t: 'auto', on });
  if (on) { target = null; pendingGather = pendingAttack = pendingNpc = null; }
}
function toggleAuto() {
  if (mapDef(mapId)?.safe || room) { logLine([{ text: '자동 사냥은 별빛 숲에서만 쓸 수 있어요.' }], 'sys'); return; }
  setAuto(!autoOn);
}
const NODE_IMG = Object.fromEntries(Object.entries(NODE_SPRITES).map(([k, f]) => [k, { on: f(true), off: f(false) }]))
const NODE_CANVAS = Object.fromEntries(Object.entries(NODE_IMG).map(([k, v]) => [k, { on: v.on.canvas(S), off: v.off.canvas(S), w: v.on.w, h: v.on.h }]));
const MON_SPR = { slime: slime(), shroom: shroomling(), shade: shade(), shroomKing: shroomKing(), guardian: guardian() };
const QOBJ_IMG = Object.fromEntries(Object.entries(QOBJ_SPRITES).map(([k, f]) => { const p = f(); return [k, { img: p.canvas(S), w: p.w, h: p.h }]; }));
const STONE_IMG = {};
const stoneImg = (el, lit) => { const k = el + lit; if (!STONE_IMG[k]) { const p = starStone(el, lit); STONE_IMG[k] = { img: p.canvas(S), w: p.w, h: p.h }; } return STONE_IMG[k]; };
const qobjImg = o => (o.id.startsWith('stone_') ? stoneImg(o.el, !!quests?.main?.seq?.includes(o.id)) : QOBJ_IMG[o.id]);
// 지금 이야기 단계에서 조사할 수 있는 지점
const goalObjs = () => { const g = quests?.main?.goal; return !g ? [] : g.type === 'inspect' ? [g.obj] : (g.type === 'clues' || g.type === 'puzzle') ? g.objs : []; };
const qobjDone = id => !!(quests?.main?.found?.includes(id) || quests?.main?.seq?.includes(id));
const qobjActive = o => goalObjs().includes(o.id) && !qobjDone(o.id);
const qobjVisible = o => o.always || goalObjs().includes(o.id);
// 따라다니는 동료, 말풍선
const followers = new Map();
const npcBubble = new Map();
let defendUntil = 0;
const NPC_IMG_CACHE = new Map();
const castImg = who => { if (!NPC_IMG_CACHE.has(who)) NPC_IMG_CACHE.set(who, student(CAST[who].look).canvas(S)); return NPC_IMG_CACHE.get(who); };
const MON_CANVAS = Object.fromEntries(Object.entries(MON_SPR).map(([k, p]) => [k, { img: p.canvas(S), w: p.w, h: p.h }]));

// ── 가구 그림 ──
const FURN_MAKE = {
  bed: () => F.bed(), desk: () => F.desk(), chair: () => F.chair(), bookshelf: () => F.bookshelf(), chest: () => F.chest(),
  plant: () => F.plant(), cauldron: () => F.cauldron(), crystalBall: () => F.crystalBall(), rug: () => F.rug(),
  window: () => F.windowArch(), potionShelf: () => F.potionShelf(), candle: () => F.floatingCandle(),
  lamp: () => F.lamp(), clock: () => F.clock(),
  banner: dept => F.banner(DEPT[dept].color, DEPT[dept].emblem),
};
const NPC_IMG = new Map(Object.values(NPCS).flat().map(n => [n.id, student(n.look).canvas(S)]));
const npcsHere = () => (NPCS[mapId] || []).filter(n => !n.step || (quests?.main?.goal?.type === n.step));
const furnCache = new Map();
function furn(kind, dept = 'magic') {
  const key = kind === 'banner' ? `${kind}:${dept}` : kind;
  if (!furnCache.has(key)) { const pix = FURN_MAKE[kind](dept); furnCache.set(key, { pix, img: pix.canvas(S) }); }
  return furnCache.get(key);
}
// 개인 방: 벽·러그는 배경에 굽고, 바닥 가구는 캐릭터와 앞뒤 정렬
function buildRoomLayout(room, hideUid = null) {
  const bg = roomBackground();
  bg.blit(doormat(), 110, 175);
  const items = room.items.filter(i => i.uid !== hideUid);
  for (const layer of ['wall', 'rug']) items.filter(i => FURNITURE[i.kind].layer === layer).forEach(i => bg.blit(furn(i.kind, room.dept).pix, i.x, i.y));
  const objects = items.filter(i => FURNITURE[i.kind].layer === 'floor').map(i => ({
    uid: i.uid, kind: 'obj', x: i.x, y: i.y, img: furn(i.kind, room.dept).img, z: i.y + FURNITURE[i.kind].h,
    block: footRect(i.kind, i.x, i.y), shadow: true, w: FURNITURE[i.kind].w,
  }));
  return { bg: bg.canvas(S), objects };
}

// ───────── 상태 ─────────
let ws = null, myId = null, mapId = 'dorm';
const players = new Map();
let nodes = [], monsters = new Map();
const keys = new Set();
let target = null, pendingGather = null, pendingAttack = null, pendingNpc = null;
let quests = null;
let lastSent = 0, lastSentKey = '', lastWarp = 0;
const bolts = [], floats = [], puffs = [];
let myStats = { hp: 30, maxHp: 30, level: 1, exp: 0, next: 20, gold: 0, inv: {}, furn: {}, rid: null };
let room = null;            // 지금 있는 개인 방 { rid, owner, dept, items }
let decor = false;          // 꾸미기 모드
let ghost = null;           // { kind, uid, x, y, ok } 놓을/옮길 가구
let hover = null;           // 마우스 위치 (방 좌표)
const layoutNow = () => (room ? room.layout : layoutFor(mapId));
const isMyRoom = () => room && room.rid === myStats.rid;

function addPlayer(p) {
  players.set(p.id, {
    id: p.id, profile: p.profile, x: p.x, y: p.y, tx: p.x, ty: p.y, moving: p.moving,
    img: student(p.profile).canvas(S), bubble: null, gather: null, hurtUntil: 0,
  });
}
function addMonster(m) {
  monsters.set(m.id, { ...m, tx: m.x, ty: m.y, hitUntil: 0 });
}
const me = () => players.get(myId);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const float = (x, y, text, color, ms = 1200) => floats.push({ x, y, text, color, t0: performance.now(), ms });

function logLine(parts, cls) {
  const div = document.createElement('div');
  if (cls) div.className = cls;
  parts.forEach(part => {
    if (typeof part === 'string') div.append(part);
    else { const s = document.createElement('span'); s.textContent = part.text; if (part.color) s.style.color = part.color; if (part.cls) s.className = part.cls; div.append(s); }
  });
  const log = $('log');
  const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 30;
  log.append(div);
  while (log.children.length > 200) log.firstChild.remove();
  if (atBottom) log.scrollTop = log.scrollHeight;
}
const hhmm = t => new Date(t).toTimeString().slice(0, 5);

// ───────── HUD, 가방 ─────────
function renderVitals() {
  const s = myStats;
  $('hp-fill').style.width = `${Math.max(0, s.hp / s.maxHp * 100)}%`;
  $('hp-text').textContent = `${Math.max(0, s.hp)}/${s.maxHp}`;
  $('mp-fill').style.width = `${Math.max(0, (s.mp ?? 0) / (s.maxMp || 1) * 100)}%`;
  $('mp-text').textContent = `${s.mp ?? 0}/${s.maxMp ?? 0}`;
}
let buffEnd = {};
function renderBuffs() {
  const now = performance.now(), el = $('buffs');
  const parts = Object.entries(buffEnd).filter(([, t]) => t > now).map(([k, t]) => `${BUFFS[k].icon}${Math.ceil((t - now) / 60000)}분`);
  el.textContent = parts.join(' ');
  el.title = Object.keys(buffEnd).filter(k => buffEnd[k] > now).map(k => `${BUFFS[k].name}: ${BUFFS[k].desc}`).join('\n');
}
function renderStats() {
  const s = myStats;
  buffEnd = Object.fromEntries(Object.entries(s.buffs || {}).map(([k, ms]) => [k, performance.now() + ms]));
  renderBuffs();
  if (!$('brew').classList.contains('hidden')) renderBrew();
  $('hp-fill').style.width = `${Math.max(0, s.hp / s.maxHp * 100)}%`;
  $('hp-text').textContent = `${Math.max(0, s.hp)}/${s.maxHp}`;
  $('lv').textContent = s.level;
  $('mp-fill').style.width = `${Math.max(0, (s.mp ?? 0) / (s.maxMp || 1) * 100)}%`;
  $('mp-text').textContent = `${s.mp ?? 0}/${s.maxMp ?? 0}`;
  $('exp-fill').style.width = `${s.exp / s.next * 100}%`;
  $('gold').textContent = s.gold;
  renderBag();
  renderDecor();
  renderShop();
}

// ── 꾸미기 패널: 가진 가구 놓기 + 재료로 만들기 ──
const recipeText = r => Object.entries(r).map(([k, n]) => (k === 'gold' ? `${n} G` : `${ITEMS[k].name} ${n}`)).join(' + ');
const canCraft = r => Object.entries(r).every(([k, n]) => (k === 'gold' ? myStats.gold : myStats.inv[k] || 0) >= n);
function renderDecor() {
  $('decor-btn').classList.toggle('hidden', !isMyRoom());
  $('decor').classList.toggle('hidden', !(decor && isMyRoom()));
  if (!decor) return;
  const list = $('decor-list'); list.replaceChildren();
  $('decor-sel').textContent = ghost ? `${FURNITURE[ghost.kind].name} ${ghost.uid ? '옮기는 중' : '놓는 중'} · 클릭해서 내려놓기 · Esc 취소` : '가구를 고르거나, 방에 놓인 가구를 클릭해서 옮겨요';
  $('decor-pickup').classList.toggle('hidden', !ghost?.uid);
  Object.entries(FURNITURE).forEach(([kind, f]) => {
    const n = myStats.furn[kind] || 0;
    const row = document.createElement('div'); row.className = 'drow' + (ghost?.kind === kind && !ghost.uid ? ' sel' : '');
    const pv = document.createElement('div'); pv.className = 'dpv';
    const pix = furn(kind, myStats.dept).pix, sc = Math.max(1, Math.min(2, Math.floor(44 / Math.max(pix.w, pix.h) * 2) / 2 || 1));
    pv.append(pix.canvas(sc >= 1 ? Math.floor(sc) : 1));
    const info = document.createElement('div'); info.className = 'dinfo';
    const nm = document.createElement('b'); nm.textContent = `${f.name} `;
    const cnt = document.createElement('span'); cnt.textContent = `×${n}`; cnt.className = n ? 'have' : 'none';
    const rc = document.createElement('small'); rc.textContent = f.recipe ? recipeText(f.recipe) : '행상인 상점에서 팔아요';
    info.append(nm, cnt, document.createElement('br'), rc);
    const btns = document.createElement('div'); btns.className = 'dbtns';
    const put = document.createElement('button'); put.textContent = '놓기'; put.disabled = !n;
    put.onclick = () => { ghost = { kind, uid: null, x: 0, y: 0, ok: false }; renderDecor(); };
    const mk = document.createElement('button'); mk.textContent = '만들기'; mk.disabled = !f.recipe || !canCraft(f.recipe);
    mk.onclick = () => sendMsg({ t: 'craft', kind });
    btns.append(put, mk);
    row.append(pv, info, btns);
    list.append(row);
  });
}
function setDecor(on) {
  decor = on && isMyRoom();
  ghost = null;
  if (room) room.layout = buildRoomLayout(room);
  $('decor-btn').textContent = decor ? '꾸미기 끝내기' : '🪑 방 꾸미기';
  renderDecor();
}
$('decor-btn').addEventListener('click', () => setDecor(!decor));
$('decor-pickup').addEventListener('click', () => {
  if (ghost?.uid) sendMsg({ t: 'pickup', uid: ghost.uid });
  ghost = null; renderDecor();
});

// ── 상점 (행상인) ──
let shopTab = 'buy';
const nearShop = () => { const m = me(); const n = npcsHere().find(x => x.id === 'shop'); return m && n && dist(m, n) <= SHOP_RANGE ? n : null; };
const nearNpc = (id = null) => { const m = me(); if (!m) return null; return npcsHere().filter(n => (!id || n.id === id) && dist(m, n) <= NPC_RANGE).sort((a, b) => dist(m, a) - dist(m, b))[0] || null; };
const mainReadyFor = id => !!quests?.main && quests.main.npc === id && quests.main.cur >= quests.main.n;
function openNpc(n) {
  if (n.id === 'shop') { openShop(); return; }
  if (mainReadyFor(n.id)) { sendMsg({ t: 'claim', which: 'main' }); return; }
  if (n.id === 'prof') { openQuest(); return; }
  const base = n.id.split('_')[0];
  if (n.id === 'sera_river') { playScene([['sera', defendUntil > performance.now() ? '조금만 더! 버텨 줘!' : '도깨비불이 몰려와… 내 곁에 있어 줘!']]); return; }
  const lines = IDLE_TALK[base] || ['…'];
  playScene([[base, lines[Math.floor(Math.random() * lines.length)]]]);
}
function openShop() { $('shop').classList.remove('hidden'); renderShop(); }
function closeShop() { $('shop').classList.add('hidden'); }
document.querySelectorAll('#shop .tab').forEach(b => b.addEventListener('click', () => { shopTab = b.dataset.tab; renderShop(); }));
$('shop-close').addEventListener('click', closeShop);
function shopRow(iconCanvas, name, sub, btns) {
  const row = document.createElement('div'); row.className = 'srow';
  const pv = document.createElement('div'); pv.className = 'dpv'; pv.append(iconCanvas);
  const info = document.createElement('div'); info.className = 'dinfo';
  const b = document.createElement('b'); b.textContent = name;
  const sm = document.createElement('small'); sm.textContent = sub;
  info.append(b, document.createElement('br'), sm);
  const bx = document.createElement('div'); bx.className = 'dbtns';
  btns.forEach(([label, fn, dis]) => { const k = document.createElement('button'); k.textContent = label; k.disabled = !!dis; k.onclick = fn; bx.append(k); });
  row.append(pv, info, bx);
  return row;
}
function renderShop() {
  if ($('shop').classList.contains('hidden')) return;
  $('shop-gold').textContent = myStats.gold;
  document.querySelectorAll('#shop .tab').forEach(b => b.classList.toggle('on', b.dataset.tab === shopTab));
  const list = $('shop-list'); list.replaceChildren();
  if (shopTab === 'buy') {
    SHOP.forEach((e, i) => {
      const isItem = !!e.item;
      const name = isItem ? ITEMS[e.item].name : FURNITURE[e.furn].name;
      const sub = `${e.price} G · ${isItem ? ITEMS[e.item].desc : '가구 · 꾸미기 목록으로 들어가요'}`;
      const pix = isItem ? icon(ITEMS[e.item].icon) : furn(e.furn, myStats.dept).pix;
      list.append(shopRow(pix.canvas(pix.h > 30 ? 1 : 2), name, sub, [['사기', () => sendMsg({ t: 'buy', i, n: 1 }), myStats.gold < e.price]]));
    });
  } else {
    const have = Object.entries(myStats.inv).filter(([, n]) => n > 0);
    if (!have.length) { list.textContent = '팔 물건이 없어요. 숲에서 채집하거나 사냥해 보세요.'; return; }
    have.forEach(([id, n]) => {
      const it = ITEMS[id]; if (!it) return;
      list.append(shopRow(icon(it.icon).canvas(2), `${it.name} ×${n}`, `하나에 ${it.price} G · 모두 팔면 ${it.price * n} G`, [
        ['1개 팔기', () => sendMsg({ t: 'sell', item: id, n: 1 })],
        ['모두 팔기', () => sendMsg({ t: 'sell', item: id, n })],
      ]));
    });
  }
}
function usePotion() {
  const id = ['potion', 'bigPotion'].find(k => (myStats.inv[k] || 0) > 0);
  if (id) sendMsg({ t: 'use', item: id }); else logLine([{ text: '물약이 없어요. 행상인에게서 살 수 있어요.' }], 'sys');
}

// ── 과제 (엘로딘 교수) ──
const rewardText = r => [r.gold && `${r.gold} G`, r.exp && `${r.exp} EXP`,
  ...Object.entries(r.items || {}).map(([k, n]) => `${ITEMS[k].name} ×${n}`),
  ...Object.entries(r.furn || {}).map(([k, n]) => `${FURNITURE[k].name} ×${n}`)].filter(Boolean).join(' · ');
const questReady = () => !!quests && (mainReadyFor('prof') || quests.daily.some(d => !d.claimed && d.cur >= d.n));
function openQuest() { $('quest').classList.remove('hidden'); renderQuest(); }
function closeQuest() { $('quest').classList.add('hidden'); }
$('quest-close').addEventListener('click', closeQuest);
function progRow(q, extra) {
  const row = document.createElement('div'); row.className = 'qrow' + (q.cur >= q.n ? ' ok' : '') + (q.claimed ? ' claimed' : '');
  const t = document.createElement('b'); t.textContent = q.title;
  const d = document.createElement('div'); d.className = 'qdesc'; d.textContent = q.desc;
  const bar = document.createElement('div'); bar.className = 'qbar';
  const fill = document.createElement('i'); fill.style.width = `${q.cur / q.n * 100}%`; bar.append(fill);
  const num = document.createElement('span'); num.className = 'qnum'; num.textContent = q.claimed ? '완료' : `${q.cur}/${q.n}`;
  row.append(t, num, d, bar);
  if (extra) row.append(extra);
  return row;
}
function renderTracker() {
  const box = $('tracker-list'); box.replaceChildren();
  if (!quests) return;
  if (quests.main) {
    const mm = quests.main, r = progRow(mm);
    const ready = mm.cur >= mm.n;
    if (mm.npc && (ready || mm.goal.type === 'talk')) { const h = document.createElement('div'); h.className = 'qhint'; h.textContent = `✔ ${mm.npcName}에게 말 걸기 (${mm.place})`; r.append(h); }
    const tag = document.createElement('small'); tag.className = 'qtag'; tag.textContent = `📖 ${mm.ch}장 ${mm.chTitle} · ${mm.idx + 1}/${quests.total}`;
    r.prepend(tag); box.append(r);
  } else {
    const done = document.createElement('div'); done.className = 'qdesc'; done.textContent = '📖 1막 「떨어진 별」을 모두 마쳤어요. 다음 이야기를 기다려 주세요!'; box.append(done);
  }
  quests.daily.forEach(q => { const r = progRow(q); const tag = document.createElement('small'); tag.className = 'qtag'; tag.textContent = '오늘의 의뢰'; r.prepend(tag); box.append(r); });
}
function renderQuest() {
  if ($('quest').classList.contains('hidden') || !quests) return;
  const m = quests.main;
  $('quest-talk').textContent = m ? `📖 ${m.ch}장 「${m.chTitle}」 · ${m.title}` : '1막을 모두 마쳤군요. 정말 훌륭해요! 오늘의 의뢰도 잊지 말아요.';
  const box = $('quest-list'); box.replaceChildren();
  const btn = (label, ok, fn) => { const b = document.createElement('button'); b.textContent = label; b.disabled = !ok; b.onclick = fn; return b; };
  if (m) {
    const rw = document.createElement('div'); rw.className = 'qreward'; rw.textContent = `보상: ${rewardText(m.reward)}`;
    const wrap = document.createElement('div'); wrap.className = 'qact';
    if (m.npc === 'prof') wrap.append(rw, btn('보고하기', m.cur >= m.n, () => sendMsg({ t: 'claim', which: 'main' })));
    else { const w2 = document.createElement('small'); w2.textContent = m.npc ? `${m.npcName}에게 말을 걸어요 (${m.place})` : '목표를 채우면 바로 이어져요'; wrap.append(rw, w2); }
    box.append(progRow(m, wrap));
  }
  const h = document.createElement('div'); h.className = 'qhead'; h.textContent = '오늘의 의뢰 (매일 바뀌어요)'; box.append(h);
  quests.daily.forEach(q => {
    const rw = document.createElement('div'); rw.className = 'qreward'; rw.textContent = `보상: ${rewardText(q.reward)}`;
    const wrap = document.createElement('div'); wrap.className = 'qact';
    wrap.append(rw, btn(q.claimed ? '받음' : '보고하기', !q.claimed && q.cur >= q.n, () => sendMsg({ t: 'claim', which: 'daily', id: q.id })));
    box.append(progRow(q, wrap));
  });
}

// ── 방 놀러가기 ──
$('visit-btn').addEventListener('click', () => {
  const v = $('visit');
  if (!v.classList.contains('hidden')) { v.classList.add('hidden'); return; }
  sendMsg({ t: 'rooms' });
});
$('visit-close').addEventListener('click', () => $('visit').classList.add('hidden'));
function showRooms(list) {
  const box = $('visit-list'); box.replaceChildren();
  const mine = list.find(r => r.rid === myStats.rid);
  const ordered = [...(mine ? [mine] : []), ...list.filter(r => r.rid !== myStats.rid)];
  ordered.forEach(r => {
    const b = document.createElement('button'); b.className = 'vrow';
    const dot = document.createElement('i'); dot.style.background = DEPT[r.dept].color;
    const nm = document.createElement('span'); nm.textContent = r.rid === myStats.rid ? '내 방' : `${r.name}의 방`;
    b.append(dot, nm);
    b.onclick = () => { sendMsg({ t: 'visit', rid: r.rid }); $('visit').classList.add('hidden'); };
    box.append(b);
  });
  $('visit').classList.remove('hidden');
}
let bagTab = 'items';
document.querySelectorAll('.btab').forEach(b => b.addEventListener('click', () => { bagTab = b.dataset.t; renderBag(); }));
function gearRow(it, equipped) {
  const row = document.createElement('div'); row.className = 'grow';
  row.append(gearIcon(it, profile.dept).canvas(2));
  const info = document.createElement('div');
  const nm = document.createElement('b'); nm.textContent = gearName(it, profile.dept); nm.style.color = RARITY[it.rar].color;
  const meta = document.createElement('small'); meta.textContent = `${RARITY[it.rar].name} ${SLOTS[it.slot]} · Lv ${it.lv}${equipped ? ' · 착용 중' : ''}`;
  const st = document.createElement('small'); st.textContent = gearLines(it).join(' · ');
  info.append(nm, meta, st);
  const cur = (myStats.gear || []).find(g => g.uid === myStats.equip?.[it.slot]);
  if (!equipped && cur) { const d = Math.round(gearScore(it) - gearScore(cur)); const c = document.createElement('small'); c.className = d >= 0 ? 'up' : 'down'; c.textContent = d >= 0 ? `▲ 지금 장비보다 좋아요 (+${d})` : `▼ 지금 장비보다 약해요 (${d})`; info.append(c); }
  const bt = document.createElement('div'); bt.className = 'gbtns';
  const btn = (label, fn, cls, title) => { const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; if (title) b.title = title; b.onclick = fn; bt.append(b); };
  if (equipped) btn('벗기', () => sendMsg({ t: 'unequip', slot: it.slot }), 'sub'); else btn('입기', () => sendMsg({ t: 'equip', uid: it.uid }));
  if (it.plus < PLUS_MAX) {
    const c = enhanceCost(it), txt = Object.entries(c).map(([k, n]) => (k === 'gold' ? `${n} G` : `${ITEMS[k].name} ${n}`)).join(', ');
    btn(`강화 ${Math.round(ENHANCE_CHANCE[it.plus] * 100)}%`, () => sendMsg({ t: 'enhance', uid: it.uid }), 'sub', `필요: ${txt}\n실패하면 재료만 사라져요`);
  }
  if (!equipped) btn(`팔기 ${gearPrice(it)}G`, () => { if (it.rar < 3 || confirm(`${gearName(it, profile.dept)}을(를) 팔까요?`)) sendMsg({ t: 'sellGear', uid: it.uid }); }, 'sub');
  row.append(info, bt);
  return row;
}
function renderGear() {
  const box = $('gearbox'); box.replaceChildren();
  const gear = myStats.gear || [], eq = myStats.equip || {};
  const slots = document.createElement('div'); slots.className = 'gslots';
  Object.entries(SLOTS).forEach(([slot, name]) => {
    const it = gear.find(g => g.uid === eq[slot]);
    const c = document.createElement('div'); c.className = 'gslot' + (it ? ' full' : '');
    if (it) { c.append(gearIcon(it, profile.dept).canvas(2), document.createElement('br')); const n = document.createElement('b'); n.textContent = gearName(it, profile.dept); n.style.color = RARITY[it.rar].color; c.append(n); }
    else c.append(`${name}\n(비어 있음)`);
    slots.append(c);
  });
  box.append(slots);
  const tot = myStats.eq || {}, sum = Object.entries(tot).map(([k, v]) => `${AFFIX[k]?.name || k} ${AFFIX[k] ? AFFIX[k].fmt(v) : v}`).join(' · ');
  const s2 = document.createElement('div'); s2.style.cssText = 'font-size:11px;margin-bottom:6px;color:#5a3a28'; s2.textContent = `장비 합계: ${sum || '없음'} · 장비 ${gear.length}/30`; box.append(s2);
  Object.keys(SLOTS).forEach(slot => { const it = gear.find(g => g.uid === eq[slot]); if (it) box.append(gearRow(it, true)); });
  const rest = gear.filter(g => !Object.values(eq).includes(g.uid)).sort((a, b) => b.rar - a.rar || b.lv - a.lv);
  if (!rest.length) { const e = document.createElement('div'); e.textContent = '가방에 장비가 없어요. 몬스터를 잡으면 가끔 떨어지고, 보스는 반드시 희귀 이상을 줘요.'; box.append(e); }
  rest.forEach(it => box.append(gearRow(it, false)));
}
function renderBag() {
  document.querySelectorAll('.btab').forEach(b => b.classList.toggle('on', b.dataset.t === bagTab));
  $('bag-grid').classList.toggle('hidden', bagTab !== 'items'); $('gearbox').classList.toggle('hidden', bagTab !== 'gear');
  if (bagTab === 'gear') { renderGear(); return; }
  const grid = $('bag-grid'); grid.replaceChildren();
  const entries = Object.entries(myStats.inv).filter(([, n]) => n > 0);
  if (!entries.length) { grid.textContent = '아직 비어 있어요. 숲에서 채집하거나 사냥해 보세요.'; return; }
  entries.forEach(([id, n]) => {
    const it = ITEMS[id]; if (!it) return;
    const cell = document.createElement('div'); cell.className = 'cell'; cell.title = it.name;
    cell.append(icon(it.icon).canvas(3));
    const c = document.createElement('b'); c.textContent = n; cell.append(c);
    const nm = document.createElement('span'); nm.textContent = it.name; cell.append(nm);
    if (it.desc) cell.title = `${it.name} · ${it.desc}`;
    if (it.heal || it.mana || it.buff) { const u = document.createElement('button'); u.className = 'use'; u.textContent = '사용'; u.onclick = () => sendMsg({ t: 'use', item: id }); cell.append(u); }
    grid.append(cell);
  });
}
$('bag-btn').addEventListener('click', () => $('bag').classList.toggle('hidden'));
$('bag-close').addEventListener('click', () => $('bag').classList.add('hidden'));

// ───────── 접속 ─────────
function startGame() {
  showScreen('game'); $('lost').classList.add('hidden');
  $('hud-face').replaceChildren(student(profile).canvas(1));
  $('hud-name').textContent = profile.name;
  $('hud-dept').textContent = DEPT[profile.dept].name;
  $('hud-dept').style.background = DEPT[profile.dept].color;
}

function enterMap(m) {
  mapId = m.map;
  room = m.room ? { ...m.room } : null;
  if (room) room.layout = buildRoomLayout(room);
  decor = false; ghost = null; closeShop(); closeQuest();
  $('decor-btn').textContent = '🪑 방 꾸미기';
  players.clear(); monsters.clear();
  m.players.forEach(addPlayer);
  nodes = m.nodes;
  m.monsters.forEach(addMonster);
  summons = (m.summons || []).map(x => ({ ...x, until: performance.now() + x.left }));
  clouds = (m.clouds || []).map(c => ({ ...c, until: performance.now() + c.left }));
  fxs.length = 0;
  bolts.length = floats.length = puffs.length = 0;
  target = pendingGather = pendingAttack = null;
  const mine = players.get(myId);
  if (mine) { mine.x = mine.tx = m.me.x; mine.y = mine.ty = m.me.y; }
  const where = room ? (room.rid === myStats.rid ? '내 방' : `${room.owner}의 방`) : MAPS[mapId].name;
  $('loc').textContent = where;
  $('hint').textContent = mapId === 'forest'
    ? '사냥: 클릭·Space · 스킬: 1~5 · 스킬 배우기: K · 자동 사냥: T · 채집: E · 지도: M'
    : mapId === 'campus' ? '남쪽 큰길 끝: 별빛 숲 · 서쪽 빨간 지붕: 기숙사 · M: 지도 · 물약: Q · Enter로 채팅'
    : room ? (room.rid === myStats.rid ? '🪑 방 꾸미기 버튼으로 가구를 놓고 옮겨요 · 아래 발판으로 나가면 공용실' : '구경 중이에요 · 아래 발판으로 나가면 공용실')
      : '행상인 모모: 상점 · 엘로딘 교수: 과제 · 아래 발판: 학원 마당 · 오른쪽 끝: 내 방 · 물약: Q · Enter로 채팅';
  layoutNow(); updateCam(true);
  autoOn = false; setAuto(false, false);
  $('auto-btn').classList.toggle('hidden', !!(room || mapDef(mapId)?.safe));
  zoneNow = null; zoneBanner = null;
  renderDecor();
  logLine([{ text: `${where}에 왔어요.` }], 'sys');
}

function connect() {
  ws = new WebSocket(SERVER_URL || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  ws.onopen = () => {
    const sid = store.session();
    if (sid) sendMsg({ t: 'auth', mode: 'resume', session: sid });
    else { setAuthMode(authMode); showScreen('auth'); }
  };
  ws.onmessage = e => {
    let m; try { m = JSON.parse(e.data); } catch { return; }
    const now = performance.now();
    switch (m.t) {
      case 'authOk':
        account = m;
        if (m.session) store.setSession(m.session);
        if (m.chars.some(c => c.profile && store.legacy() && c.rid)) { /* 옮겨 온 캐릭터가 있으면 */ }
        if (authMode === 'register' && $('a-legacy').checked && m.session) store.dropLegacy();
        $('a-err').textContent = ''; $('a-pass').value = ''; $('a-pass2').value = '';
        if (currentRid && m.chars.some(c => c.rid === currentRid)) play(currentRid);
        else if (!m.chars.length) { editRid = null; $('enter').textContent = '입학하기 ✦'; renderCreate(); showScreen('create'); }
        else { renderSelect(); showScreen('select'); }
        break;
      case 'authFail':
        if (m.expired) { store.setSession(null); setAuthMode('login'); showScreen('auth'); break; }
        $('a-err').textContent = m.why;
        if (!$('select').classList.contains('hidden') || !$('create').classList.contains('hidden')) alert(m.why);
        break;
      case 'charMade': play(m.rid); break;
      case 'loggedOut':
        store.setSession(null); account = null; setAuthMode('login'); showScreen('auth');
        if (m.deleted) $('a-err').textContent = '계정과 캐릭터를 모두 지웠어요.';
        break;
      case 'welcome': myId = m.id; myStats.rid = m.rid; startGame(); break;
      case 'map': enterMap(m); sfx('door'); break;
      case 'join': addPlayer(m.player); break;
      case 'leave': players.delete(m.id); break;
      case 'stats': {
        myStats = { ...m, dept: profile.dept };
        for (const [k, ms] of Object.entries(m.cds || {})) cdEnd[k] = now + ms;
        renderStats(); renderSkillBar(); if (!$('skillwin').classList.contains('hidden')) renderSkills();
        break;
      }
      case 'room':
        if (room) { room.items = m.items; room.layout = buildRoomLayout(room, ghost?.uid); }
        break;
      case 'rooms': showRooms(m.list); break;
      case 'auto':
        setAuto(m.on, false);
        logLine([{ text: m.on ? '⚔ 자동 사냥을 켰어요. 이 근처에서 알아서 싸우고 채집해요. 켜 둔 채 나가면 돌아왔을 때 보상을 받아요.' : m.why === 'faint' ? '자동 사냥이 멈췄어요. (기절)' : '자동 사냥을 껐어요.' }], 'sys');
        break;
      case 'idle': showIdle(m); break;
      case 'vitals': myStats.hp = m.hp; myStats.mp = m.mp; renderVitals(); break;
      case 'gearDrop': {
        const r = RARITY[m.item.rar], mm = me();
        if (mm) float(mm.x, mm.y - 50, `${r.name} 장비!`, r.color, 1800);
        logLine([{ text: '✨ ' }, { text: `[${r.name}] ${gearName(m.item, profile.dept)}`, color: r.color }, { text: '을(를) 얻었어요! 가방(I) → 장비에서 입을 수 있어요.' }], 'loot');
        sfx(m.item.rar >= 2 ? 'rare' : 'pickup');
        break;
      }
      case 'enhanced': logLine([{ text: m.ok ? `🔨 강화 성공! +${m.plus}` : '🔨 강화 실패… 재료만 사라졌어요.' }], m.ok ? 'loot' : 'sys'); sfx(m.ok ? 'level' : 'fail'); break;
      case 'brewed': brewResult(m); break;
      case 'fishCast': fishState = { stage: 'wait', biteAt: now + m.bite, bx: m.bx, by: m.by, t0: now }; sfx('cast'); break;
      case 'fishFight': fishState = { stage: 'fight', diff: m.diff, fish: 50, fv: 0, ftgt: 50, zone: 40, zv: 0, prog: 30, bx: fishState?.bx, by: fishState?.by, t0: now }; break;
      case 'fishCaught': {
        const it = ITEMS[m.item], mm = me(); fishState = null;
        if (mm) float(mm.x, mm.y - 50, `${it.name}!`, '#9ad8ff', 1800);
        logLine([{ text: `🎣 ${it.name}을(를) 낚았어요!` }], 'loot'); sfx('rare');
        break;
      }
      case 'fishOver': {
        fishState = null;
        const t = { early: '너무 일찍 당겼어요. 찌가 흔들릴 때(!) 당겨요.', late: '놓쳤어요. 찌에 ! 가 뜨면 바로 F!', lost: '물고기가 도망갔어요…', move: '움직여서 낚시를 그만뒀어요.' }[m.why];
        if (t) logLine([{ text: '🎣 ' + t }], 'sys');
        break;
      }
      case 'scene': playScene(m.lines, m.after); break;
      case 'npcSay': npcBubble.set(m.npc, { text: m.text, until: now + 3200 }); logLine([{ text: `${CAST[m.npc.split('_')[0]]?.name || ''}: ${m.text}` }], 'sys'); break;
      case 'bossSay': {
        const who = m.who ? CAST[m.who]?.name : MONSTERS[monsters.get(m.id)?.kind]?.name;
        npcBubble.set('mon:' + m.id, { text: m.who ? `${who}: ${m.text}` : m.text, until: now + 4000 });
        logLine([{ text: `${who || ''}: ${m.text}` }], 'loot');
        break;
      }
      case 'defend':
        if (m.state === 'start') defendUntil = now + m.secs * 1000;
        else { defendUntil = 0; if (m.state === 'done') float(me()?.x || 0, (me()?.y || 0) - 46, '지켜 냈다!', '#7dff8a', 1800); }
        break;
      case 'quests': quests = m; renderTracker(); renderQuest(); break;
      case 'questDone': { sfx('quest'); const mm = me(); if (mm) float(mm.x, mm.y - 42, '과제 완료!', '#ffd25a', 1800); logLine([{ text: `📜 「${m.title}」 완료! ${quests?.main?.npcName ? quests.main.npcName + '에게 말을 걸어요.' : '엘로딘 교수님께 보고하세요.'}` }], 'loot'); break; }
      case 'claimed': { const mm = me(); if (mm) float(mm.x, mm.y - 42, '보상 획득!', '#ffd25a', 1600); logLine([{ text: `📜 「${m.title}」 보고 완료 · ${rewardText(m.reward)}` }], 'loot'); break; }
      case 'shop': logLine([{ text: m.text }], 'loot'); { const mm = me(); if (mm) float(mm.x, mm.y - 36, '✓', '#ffd25a', 800); } break;
      case 'state':
        $('hud-online').textContent = m.online;
        m.players.forEach(s => { const p = players.get(s.id); if (!p) return; p.b = s.b || ''; if (s.id !== myId || autoOn) { p.tx = s.x; p.ty = s.y; p.moving = s.moving; } });
        (m.monsters || []).forEach(s => { const mo = monsters.get(s.id); if (mo) { mo.tx = s.x; mo.ty = s.y; mo.hp = s.hp; mo.moving = s.moving; mo.st = s.st || ''; } });
        break;
      case 'node': { const n = nodes[m.id]; if (n) n.alive = m.alive; break; }
      case 'spawn': addMonster(m.monster); break;
      case 'shot': {
        const from = m.from != null ? players.get(m.from) : { x: m.sx, y: m.sy + 16 }, to = monsters.get(m.to);
        if (!from || !to) break;
        const color = ELEMENTS[m.el]?.color || '#ffffff';
        if (m.from === myId) sfx('bolt');
        if (m.kind === 'melee') fxs.push({ type: 'swipe', x: to.x, y: to.y - 8, color, t0: now, dur: 180 });
        else fxs.push({ type: 'proj', x0: from.x, y0: from.y - 16, to: m.to, color, t0: now, dur: m.kind === 'flask' ? 320 : m.kind === 'turret' ? 140 : 220, arc: m.kind === 'flask', size: m.kind === 'turret' ? 3 : 4, ring: m.kind === 'flask' ? 20 : 0 });
        break;
      }
      case 'hit': {
        const mo = monsters.get(m.id);
        if (!mo) break;
        mo.hitUntil = now + 200;
        const col = m.crit ? '#ff9a3a' : m.weak ? '#ffd25a' : m.resist ? '#a8a8b8' : m.dot ? '#9be08a' : (ELEMENTS[m.el]?.color || '#ffffff');
        float(mo.x + (Math.random() - 0.5) * 10, mo.y - 22, (m.crit ? '치명타! ' : m.weak ? '약점! ' : '') + m.dmg, col, m.dot ? 700 : 900);
        if (!m.dot) sfx('hit');
        break;
      }
      case 'cast': castFx(m, now); if (m.id === myId || dist(players.get(m.id) || { x: 1e9, y: 0 }, me() || { x: 0, y: 0 }) < 200) sfx('skill'); break;
      case 'summons': summons = m.list.map(x => ({ ...x, until: now + x.left })); break;
      case 'kill': {
        const mo = monsters.get(m.id);
        if (mo) {
          mo.alive = false;
          for (let i = 0; i < 10; i++) puffs.push({ x: mo.x, y: mo.y - 8, vx: (Math.random() - 0.5) * 50, vy: -Math.random() * 40, t0: now, color: m.by === myId ? '#fff3b0' : '#ffffff' });
          setTimeout(() => monsters.delete(m.id), 250);
        }
        break;
      }
      case 'fx': {
        const p = players.get(m.id);
        if (!p) break;
        if (m.kind === 'gather') p.gather = { t0: now, ms: m.ms };
        if (m.kind === 'hurt') { p.hurtUntil = now + 300; float(p.x, p.y - 34, `-${m.dmg}`, '#ff6b6b'); if (p.id === myId) sfx('hurt'); }
        if (m.kind === 'levelup') { float(p.x, p.y - 40, 'LEVEL UP!', '#ffd25a', 1800); if (p.id === myId) sfx('level'); }
        if (m.kind === 'heal') float(p.x, p.y - 34, `+${m.amount}`, '#7dff8a');
        break;
      }
      case 'loot': {
        const mine = me();
        const names = m.items.map(([id, n]) => `${ITEMS[id]?.name ?? id} ×${n}`);
        if (mine) {
          mine.gather = null;
          names.forEach((t, i) => setTimeout(() => float(mine.x, mine.y - 36, `+${t}`, '#c8ffb0'), i * 250));
          if (m.gold) setTimeout(() => float(mine.x, mine.y - 36, `+${m.gold} G`, '#ffd25a'), names.length * 250);
        }
        logLine([{ text: `${m.from}: ` }, names.join(', ') || '아무것도 없었어요', m.gold ? ` · +${m.gold} G` : '', ` · +${m.exp} EXP`], 'loot');
        break;
      }
      case 'chat': {
        const p = players.get(m.id);
        if (p) p.bubble = { text: m.text, until: now + 5000 };
        logLine([{ text: m.name, color: DEPT[m.dept]?.color }, ' : ', m.text, { text: hhmm(m.time), cls: 't' }]);
        break;
      }
      case 'system': logLine([{ text: m.text }], 'sys'); break;
    }
  };
  ws.onclose = () => {
    if (!$('game').classList.contains('hidden')) $('lost').classList.remove('hidden');
    else { $('a-err').textContent = '서버와 연결이 끊겼어요. 다시 연결하는 중…'; setTimeout(() => { if (!ws || ws.readyState > 1) connect(); }, 2000); }
  };
}
$('reconnect').addEventListener('click', () => { $('lost').classList.add('hidden'); players.clear(); connect(); });
connect();
const sendMsg = msg => { if (ws?.readyState === 1) ws.send(JSON.stringify(msg)); };

// ───────── 입력 ─────────
const KEYMAP = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0], W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0] };
function nearestNode() {
  const m = me(); if (!m) return null;
  return nodes.filter(n => n.alive && dist(m, n) <= GATHER_RANGE).sort((a, b) => dist(m, a) - dist(m, b))[0] || null;
}
function nearestMonster() {
  const m = me(); if (!m) return null;
  return [...monsters.values()].filter(x => x.alive && dist(m, x) <= Math.max(styleNow().range, 90)).sort((a, b) => dist(m, a) - dist(m, b))[0] || null;
}
function tryAttack(mo) {
  const m = me(); if (!m || !mo?.alive) return;
  if (dist(m, mo) <= styleNow().range - 2) { sendMsg({ t: 'attack', id: mo.id }); pendingAttack = null; target = null; }
  else { pendingAttack = mo.id; target = { x: mo.x, y: mo.y }; }
}
function tryGather(n) {
  const m = me(); if (!m || !n?.alive) return;
  if (dist(m, n) <= GATHER_RANGE) { sendMsg({ t: 'gather', id: n.id }); pendingGather = null; target = null; }
  else { pendingGather = n.id; target = { x: n.x, y: n.y + 8 }; }
}
// ───────── 연금 가마솥 ─────────
const CAULDRON = { x: 45, y: 150 };
const nearCauldron = () => { const m = me(); return mapId === 'dorm' && m && Math.hypot(m.x - CAULDRON.x, m.y - CAULDRON.y) <= 40; };
let brewSlots = [], brewN = 1, brewBusy = false;
function openBrew() { $('brew').classList.remove('hidden'); renderBrew(); }
$('brew-close').addEventListener('click', () => $('brew').classList.add('hidden'));
document.querySelectorAll('.bn').forEach(b => b.addEventListener('click', () => { brewN = +b.dataset.n; renderBrew(); }));
const invLeft = k => (myStats.inv[k] || 0) - brewSlots.filter(x => x === k).length * brewN;
function renderBrew() {
  document.querySelectorAll('.bn').forEach(b => b.classList.toggle('on', +b.dataset.n === brewN));
  const sl = $('bslots'); sl.replaceChildren();
  for (let i = 0; i < 3; i++) {
    const c = document.createElement('div'); c.className = 'bslot';
    const k = brewSlots[i];
    if (k) { c.append(icon(ITEMS[k].icon).canvas(2)); c.title = `${ITEMS[k].name} (눌러서 빼기)`; c.onclick = () => { brewSlots.splice(i, 1); renderBrew(); }; }
    sl.append(c);
  }
  const ings = $('bings'); ings.replaceChildren();
  Object.entries(myStats.inv).filter(([k, n]) => n > 0 && ITEMS[k] && k !== 'sludge').forEach(([k, n]) => {
    const b = document.createElement('button'); b.append(icon(ITEMS[k].icon).canvas(1), `${ITEMS[k].name} ${n}`);
    b.disabled = brewSlots.length >= 3 || invLeft(k) < brewN;
    b.onclick = () => { if (brewSlots.length < 3) { brewSlots.push(k); renderBrew(); } };
    ings.append(b);
  });
  $('brew-go').disabled = !brewSlots.length || brewBusy || brewSlots.some(k => invLeft(k) < 0);
  const book = $('book'); book.replaceChildren();
  const known = myStats.recipes || [];
  RECIPES.forEach(r => {
    const row = document.createElement('div'); row.className = 'brow';
    const isK = known.includes(r.id);
    const t = document.createElement('div'); t.className = 'dinfo';
    const out = Object.entries(r.out).map(([k, n]) => `${ITEMS[k].name} ×${n}`).join(', ');
    const ins = Object.entries(r.needs).map(([k, n]) => `${ITEMS[k].name} ×${n}`).join(' + ');
    const b = document.createElement('b'); b.textContent = isK ? out : '??? (아직 모르는 조합)';
    const sm = document.createElement('small'); sm.textContent = isK ? `← ${ins}` : `힌트: ${r.hint}`;
    t.append(b, document.createElement('br'), sm);
    row.append(t);
    if (isK) { const f = document.createElement('button'); f.textContent = '넣기'; f.onclick = () => { brewSlots = Object.entries(r.needs).flatMap(([k, n]) => Array(n).fill(k)); renderBrew(); }; const bx = document.createElement('div'); bx.className = 'dbtns'; bx.append(f); row.append(bx); }
    book.append(row);
  });
}
$('brew-go').addEventListener('click', () => {
  if (brewBusy || !brewSlots.length) return;
  brewBusy = true; $('pot').classList.add('boil'); $('bres').textContent = '보글보글…'; sfx('brew');
  const items = [...brewSlots];
  setTimeout(() => sendMsg({ t: 'brew', items, n: brewN }), BREW_MS);
  renderBrew();
});
function brewResult(m) {
  brewBusy = false; $('pot').classList.remove('boil'); brewSlots = [];
  const out = Object.entries(m.out).map(([k, n]) => `${ITEMS[k].name} ×${n}`).join(', ');
  $('bres').textContent = m.ok ? `${m.discovered ? '✨ 새 조합법 발견! ' : ''}${out}을(를) 만들었어요.` : `실패… ${out}. 조합법 책의 힌트를 다시 읽어 봐요.`;
  logLine([{ text: `🧪 ${$('bres').textContent}` }], m.ok ? 'loot' : 'sys');
  sfx(m.ok ? (m.discovered ? 'rare' : 'pickup') : 'fail');
  renderBrew();
}
// ───────── 낚시 ─────────
let fishState = null, fishHold = false;
function waterSpot(m) {
  const mm = MAPS[mapId];
  if (!mm?.tiles || !m) return null;
  let best = null;
  for (let dy = -28; dy <= 28; dy += 4) for (let dx = -28; dx <= 28; dx += 4) {
    const tx = Math.floor((m.x + dx) / 16), ty = Math.floor((m.y + dy) / 16);
    if (tx < 0 || ty < 0 || tx >= mm.tw || ty >= mm.th || mm.tiles[ty * mm.tw + tx] !== TILE.WATER) continue;
    const d = Math.hypot(dx, dy); if (!best || d < best.d) best = { d, x: m.x + dx, y: m.y + dy };
  }
  return best;
}
function fishKey() {
  const m = me(); if (!m) return;
  if (!fishState) {
    if (autoOn) { logLine([{ text: '자동 사냥 중에는 낚시를 할 수 없어요.' }], 'sys'); return; }
    if (!waterSpot(m)) { float(m.x, m.y - 44, '물가로 가요', '#9ad8ff', 900); return; }
    sendMsg({ t: 'fish' }); fishState = { stage: 'casting' }; return;
  }
  if (fishState.stage === 'wait') { sendMsg({ t: 'fishHook' }); fishState.stage = 'hooking'; }
}
function stepFish(dt, now) {
  const f = fishState; if (!f) return;
  if (f.stage === 'wait' && now > f.biteAt && !f.bitSound) { f.bitSound = true; sfx('bite'); }
  if (f.stage === 'wait' && now > f.biteAt + 1500) { fishState = null; sendMsg({ t: 'fishCancel' }); logLine([{ text: '🎣 놓쳤어요. 찌에 ! 가 뜨면 바로 F!' }], 'sys'); return; }
  if (f.stage !== 'fight') return;
  // 물고기는 이리저리 움직이고, 나는 F(또는 Space·마우스)를 눌러 초록 칸을 띄운다
  if (Math.random() < dt * (0.8 + f.diff * 0.5)) f.ftgt = 8 + Math.random() * 84;
  f.fv += ((f.ftgt - f.fish) * 4 - f.fv * 2) * dt * (0.6 + f.diff * 0.25);
  f.fish = Math.max(2, Math.min(98, f.fish + f.fv * dt));
  f.zv += (fishHold ? 160 : -130) * dt; f.zv = Math.max(-90, Math.min(90, f.zv));
  const zh = 30 - f.diff * 2.5;
  f.zone += f.zv * dt; if (f.zone < 0) { f.zone = 0; f.zv = 0; } if (f.zone > 100 - zh) { f.zone = 100 - zh; f.zv = 0; }
  const inside = f.fish >= f.zone && f.fish <= f.zone + zh;
  f.prog += (inside ? 24 : -15) * dt;
  if (f.prog >= 100) { sendMsg({ t: 'fishEnd', ok: true }); f.stage = 'done'; }
  else if (f.prog <= 0) { sendMsg({ t: 'fishEnd', ok: false }); f.stage = 'done'; }
}
function drawFishWorld(now) {
  const f = fishState, m = me(); if (!f || !m || f.bx == null) return;
  const bob = Math.sin(now / 300) * 1.2 + (f.stage === 'wait' && now > f.biteAt ? Math.sin(now / 40) * 2 : 0);
  ctx.strokeStyle = 'rgba(240,240,255,0.7)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo((m.x + 10) * S, (m.y - 30) * S); ctx.quadraticCurveTo(((m.x + f.bx) / 2) * S, (Math.min(m.y, f.by) - 30) * S, f.bx * S, (f.by + bob) * S); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(f.bx * S - 4, (f.by + bob) * S - 6, 8, 5); ctx.fillStyle = '#e8404a'; ctx.fillRect(f.bx * S - 4, (f.by + bob) * S - 2, 8, 5);
  if (f.stage === 'wait' && now > f.biteAt) {
    ctx.font = 'bold 24px Galmuri11, monospace'; ctx.fillStyle = '#ffd25a'; ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 4;
    ctx.strokeText('!', f.bx * S - 4, (f.by - 10) * S); ctx.fillText('!', f.bx * S - 4, (f.by - 10) * S);
    ctx.strokeStyle = 'rgba(200,230,255,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(f.bx * S, f.by * S, 14 + (now % 300) / 20, 5, 0, 0, Math.PI * 2); ctx.stroke();
  }
}
function drawFishBar() {
  const f = fishState; if (!f || f.stage !== 'fight') return;
  const x = cv.width - 120, y = 150, h = 260, zh = 30 - f.diff * 2.5;
  ctx.fillStyle = 'rgba(20,16,36,0.9)'; roundRect(x - 14, y - 40, 110, h + 70, 10); ctx.fill(); ctx.strokeStyle = '#d9b25a'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#2a4a7a'; ctx.fillRect(x, y, 34, h);
  ctx.fillStyle = 'rgba(125,255,138,0.55)'; ctx.fillRect(x, y + h - (f.zone + zh) / 100 * h, 34, zh / 100 * h);
  const fy = y + h - f.fish / 100 * h;
  ctx.fillStyle = '#ffd25a'; ctx.fillRect(x + 7, fy - 6, 20, 12); ctx.fillStyle = '#1a1030'; ctx.fillRect(x + 10, fy - 2, 3, 3);
  ctx.fillStyle = '#3a2a4a'; ctx.fillRect(x + 48, y, 14, h);
  ctx.fillStyle = f.prog > 60 ? '#7dff8a' : f.prog > 30 ? '#ffd25a' : '#ff6b6b'; ctx.fillRect(x + 48, y + h - f.prog / 100 * h, 14, f.prog / 100 * h);
  ctx.font = '12px Galmuri11, monospace'; ctx.fillStyle = '#ffe8a0'; ctx.textAlign = 'center';
  ctx.fillText('F·Space 꾹', x + 40, y - 22); ctx.fillText('초록 칸에 물고기를!', x + 40, y + h + 18); ctx.textAlign = 'left';
}

// ───────── 대사 장면 ─────────
let sceneQ = [], sceneAfter = null, sceneTyping = null;
const portraitCache = new Map();
function portrait(who) {
  if (who === 'me') return student(profile).canvas(3);
  const c = CAST[who];
  if (!c?.look) return null;
  if (!portraitCache.has(who)) portraitCache.set(who, student(c.look).canvas(3));
  return portraitCache.get(who);
}
function playScene(lines, after = null) {
  sceneQ.push(...lines.map(l => [...l]));
  if (after) sceneAfter = after;
  if ($('scene').classList.contains('hidden')) nextLine();
}
function nextLine() {
  const txt = $('sc-text');
  if (sceneTyping) { clearInterval(sceneTyping); sceneTyping = null; txt.textContent = txt.dataset.full; return; }
  const line = sceneQ.shift();
  if (!line) {
    $('scene').classList.add('hidden');
    if (sceneAfter) { showChapter(sceneAfter); sceneAfter = null; }
    return;
  }
  if (line[0] === 'choice') { showChoice(line[1]); return; }
  const [who, text] = line, c = who === 'me' ? { name: profile.name } : CAST[who] || { name: who };
  $('scene').classList.remove('hidden');
  const pic = $('sc-pic'); pic.replaceChildren(); pic.className = 'sc-pic' + (c.shadow ? ' shadow' : '') + (c.glow ? ' glow' : '');
  const img = portrait(who);
  if (img) pic.append(img.cloneNode ? (() => { const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; cv.getContext('2d').drawImage(img, 0, 0); return cv; })() : img);
  else pic.textContent = c.icon || '';
  pic.style.display = img || c.icon ? '' : 'none';
  $('sc-name').textContent = c.name || '';
  txt.className = who === 'narr' || who === 'shard' ? 'narr' : '';
  txt.dataset.full = text; txt.textContent = '';
  let i = 0;
  sceneTyping = setInterval(() => { i += 2; txt.textContent = text.slice(0, i); if (i >= text.length) { clearInterval(sceneTyping); sceneTyping = null; } }, 30);
}
let choosing = false;
function showChoice(ch) {
  choosing = true;
  if (sceneTyping) { clearInterval(sceneTyping); sceneTyping = null; }
  const pic = $('sc-pic'); pic.replaceChildren(portrait('me')); pic.className = 'sc-pic'; pic.style.display = '';
  $('sc-name').textContent = profile.name;
  $('sc-text').className = 'narr'; $('sc-text').textContent = '어떻게 할까?';
  const box = document.createElement('div'); box.id = 'sc-choices'; box.className = 'sc-choices';
  const pick = i => {
    if (!choosing) return;
    choosing = false; box.remove();
    sendMsg({ t: 'choose', id: ch.id, pick: i });
    sceneQ.unshift(['me', ch.options[i].text.replace(/^"|"$/g, '')], ...ch.options[i].reply.map(l => [...l]));
    nextLine();
  };
  ch.options.forEach((o, i) => {
    const b = document.createElement('button'); b.textContent = `${i + 1}. ${o.text}`;
    b.onclick = ev => { ev.stopPropagation(); pick(i); };
    box.append(b);
  });
  showChoice.pick = pick;
  $('sc-body').append(box);
}
function showChapter(title) {
  const el = $('chapter'); el.replaceChildren();
  const sm = document.createElement('small'); sm.textContent = '본 이야기'; el.append(sm, title);
  el.classList.remove('hidden');
  logLine([{ text: `📖 ${title}` }], 'loot');
  setTimeout(() => el.classList.add('hidden'), 2600);
}
$('scene').addEventListener('click', () => { if (!choosing) nextLine(); });
const sceneOpen = () => !$('scene').classList.contains('hidden');
const nearQobj = () => {
  const m = me();
  if (!m || !MAPS[mapId]?.qobjs) return null;
  return MAPS[mapId].qobjs.filter(o => qobjActive(o) && Math.hypot(m.x - o.x, m.y - o.y) <= 40).sort((a, b) => Math.hypot(m.x - a.x, m.y - a.y) - Math.hypot(m.x - b.x, m.y - b.y))[0] || null;
};

window.addEventListener('keydown', e => {
  if (sceneOpen() && !$('game').classList.contains('hidden')) {
    if (choosing) { if (/^[1-9]$/.test(e.key)) { e.preventDefault(); showChoice.pick(+e.key - 1); } return; }
    if ([' ', 'Enter', 'e', 'E', 'Escape'].includes(e.key)) { e.preventDefault(); nextLine(); }
    return;
  }
  if ($('game').classList.contains('hidden')) return;
  const typing = document.activeElement === $('chat-input');
  if (e.key === 'Enter' && !typing) { e.preventDefault(); $('chat-input').focus(); return; }
  if (e.key === 'Escape') {
    if (typing) $('chat-input').blur();
    $('bag').classList.add('hidden'); $('visit').classList.add('hidden'); $('skillwin').classList.add('hidden'); $('brew').classList.add('hidden'); $('setpop').classList.add('hidden'); closeShop(); closeQuest();
    if (ghost) { ghost = null; room.layout = buildRoomLayout(room); renderDecor(); }
    return;
  }
  if (typing) return;
  if (KEYMAP[e.key] && fishState) { if (fishState.stage !== 'fight') { sendMsg({ t: 'fishCancel' }); fishState = null; } else return; }
  if (KEYMAP[e.key]) { if (autoOn) setAuto(false); keys.add(e.key); target = null; pendingGather = pendingAttack = null; e.preventDefault(); return; }
  if (e.key === 't' || e.key === 'T') { toggleAuto(); return; }
  if (e.key === 'f' || e.key === 'F' || (e.key === ' ' && fishState)) { e.preventDefault(); fishHold = true; if (!e.repeat && fishState?.stage !== 'fight') fishKey(); return; }
  if (e.key === 'k' || e.key === 'K') { toggleSkills(); return; }
  if (/^[1-5]$/.test(e.key)) { const id = barSkills()[+e.key - 1]; if (id) castSkill(id); return; }
  if ((e.key === 'e' || e.key === 'E') && nearCauldron()) { openBrew(); return; }
  if (e.key === 'e' || e.key === 'E') { const q = nearQobj(); if (q) { sendMsg({ t: 'inspect', id: q.id }); return; } const npc = nearNpc(); if (npc) openNpc(npc); else { const n = nearestNode(); if (n) tryGather(n); } }
  if (e.key === 'q' || e.key === 'Q') usePotion();
  if (e.key === ' ') { e.preventDefault(); const mo = nearestMonster(); if (mo) tryAttack(mo); }
  if (e.key === 'i' || e.key === 'I') $('bag').classList.toggle('hidden');
  if (e.key === 'm' || e.key === 'M') showMini = !showMini;
});
window.addEventListener('keyup', e => { keys.delete(e.key); if (['f', 'F', ' '].includes(e.key)) fishHold = false; });
cv.addEventListener('pointerup', () => { fishHold = false; });
window.addEventListener('blur', () => keys.clear());
const roomPos = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * VIEW_W + cam.x, y: (e.clientY - r.top) / r.height * VIEW_H + cam.y }; };
// 가구는 마우스가 가구의 발밑 가운데(벽 가구는 정가운데)에 오도록, 2px 격자에 맞춘다
function ghostAt(kind, p) {
  const f = FURNITURE[kind];
  const ax = p.x - f.w / 2, ay = f.layer === 'wall' ? p.y - f.h / 2 : p.y - f.h + (f.layer === 'rug' ? f.h / 2 : 3);
  return { x: Math.round(ax / 2) * 2, y: Math.round(ay / 2) * 2 };
}
function updateGhost() {
  if (!ghost || !hover) return;
  const { x, y } = ghostAt(ghost.kind, hover);
  ghost.x = x; ghost.y = y; ghost.ok = canPlace(room.items, ghost.kind, x, y, ghost.uid);
}
cv.addEventListener('pointermove', e => { hover = roomPos(e); updateGhost(); });
cv.addEventListener('pointerleave', () => { hover = null; });
function decorClick(p) {
  if (ghost) {
    updateGhost();
    if (!ghost.ok) return;
    if (ghost.uid) { sendMsg({ t: 'moveItem', uid: ghost.uid, x: ghost.x, y: ghost.y }); ghost = null; room.layout = buildRoomLayout(room); }
    else {
      sendMsg({ t: 'place', kind: ghost.kind, x: ghost.x, y: ghost.y });
      if ((myStats.furn[ghost.kind] || 0) <= 1) ghost = null;
    }
    renderDecor();
    return;
  }
  // 놓인 가구 집기: 앞에 있는 것(바닥 → 러그 → 벽 순)부터
  const hit = [...room.items].sort((a, b) => {
    const order = { floor: 0, wall: 1, rug: 2 };
    return order[FURNITURE[a.kind].layer] - order[FURNITURE[b.kind].layer] || (b.y + FURNITURE[b.kind].h) - (a.y + FURNITURE[a.kind].h);
  }).find(i => p.x >= i.x && p.x < i.x + FURNITURE[i.kind].w && p.y >= i.y && p.y < i.y + FURNITURE[i.kind].h);
  if (hit) {
    ghost = { kind: hit.kind, uid: hit.uid, x: hit.x, y: hit.y, ok: true };
    room.layout = buildRoomLayout(room, hit.uid);
    renderDecor();
  }
}
cv.addEventListener('pointerdown', e => {
  if (fishState?.stage === 'fight') { fishHold = true; return; }
  if (fishState?.stage === 'wait') { fishKey(); return; }
  const { x, y } = roomPos(e);
  $('chat-input').blur();
  if (decor && isMyRoom()) { hover = { x, y }; decorClick({ x, y }); return; }
  if (autoOn) setAuto(false);
  pendingGather = pendingAttack = null;
  const npc = npcsHere().find(n => Math.abs(x - n.x) < 12 && y > n.y - 32 && y < n.y + 3);
  if (npc) { if (nearNpc(npc.id)) openNpc(npc); else { pendingNpc = npc.id; target = { x: npc.x, y: npc.y + 10 }; } return; }
  pendingNpc = null;
  const qo = (MAPS[mapId]?.qobjs || []).filter(qobjVisible).find(o => Math.abs(x - o.x) < 14 && y > o.y - 30 && y < o.y + 4);
  if (qo && qobjActive(qo)) { const mm = me(); if (mm && Math.hypot(mm.x - qo.x, mm.y - qo.y) <= 36) { sendMsg({ t: 'inspect', id: qo.id }); return; } target = { x: qo.x, y: qo.y + 10 }; return; }
  const mo = [...monsters.values()].find(m => m.alive && Math.abs(x - m.x) < (MONSTERS[m.kind]?.boss ? 22 : 13) && y > m.y - (MONSTERS[m.kind]?.boss ? 44 : 22) && y < m.y + 4);
  if (mo) { tryAttack(mo); return; }
  const n = nodes.find(n => n.alive && Math.abs(x - n.x) < 12 && y > n.y - 20 && y < n.y + 4);
  if (n) { tryGather(n); return; }
  target = { x, y };
});
$('chat-form').addEventListener('submit', e => {
  e.preventDefault();
  const text = $('chat-input').value.trim();
  if (text) sendMsg({ t: 'chat', text });
  $('chat-input').value = '';
});

// ───────── 이동, 충돌, 출구 ─────────
function blocked(x, y) {
  if (blockedOn(mapId, x, y)) return true;
  const L = layoutNow();
  if (L.big) return false;
  return L.objects.some(o => o.block && x + 4 > o.block.x && x - 4 < o.block.x + o.block.w && y + 1 > o.block.y && y - 2 < o.block.y + o.block.h);
}
function stepMe(dt, now) {
  const m = me();
  if (!m) return;
  checkZone(m, now);
  if (autoOn) return;
  let dx = 0, dy = 0;
  keys.forEach(k => { dx += KEYMAP[k][0]; dy += KEYMAP[k][1]; });
  if (!dx && !dy && target) {
    const ex = target.x - m.x, ey = target.y - m.y, d = Math.hypot(ex, ey);
    if (d < 1.5) target = null; else { dx = ex / d; dy = ey / d; }
  }
  const len = Math.hypot(dx, dy);
  m.moving = len > 0;
  if (m.moving) {
    const vx = dx / len * SPEED * dt, vy = dy / len * SPEED * dt;
    let moved = false;
    if (!blocked(m.x + vx, m.y)) { m.x += vx; moved = true; }
    if (!blocked(m.x, m.y + vy)) { m.y += vy; moved = true; }
    if (!moved) { target = null; m.moving = false; }
  }
  // 가까이 가면 예약해 둔 채집/공격
  if (pendingGather != null) { const n = nodes[pendingGather]; if (n?.alive && dist(m, n) <= GATHER_RANGE) tryGather(n); }
  if (pendingAttack != null) {
    const mo = monsters.get(pendingAttack);
    if (!mo?.alive) pendingAttack = null;
    else { target = { x: mo.x, y: mo.y }; if (dist(m, mo) <= styleNow().range - 2) tryAttack(mo); }
  }
  if (pendingNpc && nearNpc(pendingNpc)) { const n = nearNpc(pendingNpc); pendingNpc = null; target = null; openNpc(n); }
  if (!$('shop').classList.contains('hidden') && !nearShop()) closeShop();
  if (!$('quest').classList.contains('hidden') && !nearNpc('prof')) closeQuest();
  // 출구
  const def = mapDef(mapId);
  def.exits.forEach((ex, i) => {
    const inside = m.x >= ex.x - 2 && m.x <= ex.x + ex.w + 2 && m.y >= ex.y - 2 && m.y <= ex.y + ex.h + 2;
    const b = def.bounds;
    const edge = ex.edge === 'door' ? true : ex.edge === 'bottom' ? m.y >= b.y2 - 2 : ex.edge === 'top' ? m.y <= b.y1 + 2 : ex.edge === 'left' ? m.x <= b.x1 + 2 : m.x >= b.x2 - 2;
    if (inside && edge && now - lastWarp > 1200) {
      lastWarp = now;
      if (ex.to) sendMsg({ t: 'warp', exit: i }); else float(m.x, m.y - 40, '문이 잠겨 있어요', '#ffe8a0', 1400);
    }
  });
  const key = `${Math.round(m.x)},${Math.round(m.y)},${m.moving}`;
  if (ws?.readyState === 1 && key !== lastSentKey && now - lastSent > 90) {
    sendMsg({ t: 'move', x: Math.round(m.x * 10) / 10, y: Math.round(m.y * 10) / 10, moving: m.moving });
    lastSent = now; lastSentKey = key;
  }
}

// ───────── 스킬 ─────────
const barSkills = () => skillsOf(profile.dept).filter(sk => sk.type === 'active' && (myStats.skills?.[sk.id] || 0) > 0).map(sk => sk.id).slice(0, 5);
function castSkill(id) {
  if (autoOn) { logLine([{ text: '자동 사냥 중에는 스킬도 알아서 써요.' }], 'sys'); return; }
  const sk = SKILLS[id], now = performance.now();
  if ((cdEnd[id] || 0) > now) return;
  if ((myStats.mp ?? 0) < sk.mp) { float(me().x, me().y - 44, '마나 부족', '#9ec0ff', 800); return; }
  let tgt = null;
  if (sk.target === 'enemy') {
    const m = me();
    tgt = [...monsters.values()].filter(x => x.alive && dist(m, x) <= sk.range).sort((a, b) => dist(m, a) - dist(m, b))[0];
    if (!tgt) { float(m.x, m.y - 44, '닿는 적이 없어요', '#ffe8a0', 900); return; }
  }
  sendMsg({ t: 'cast', id, target: tgt?.id });
}
function renderSkillBar() {
  const bar = $('skillbar');
  const ids = barSkills(), st = styleNow();
  const key = ids.join(',') + '|' + profile.dept;
  if (bar.dataset.key !== key) {
    bar.dataset.key = key; bar.replaceChildren();
    const mk = (cls, ico, k, nm, mp, onClick, id) => {
      const b = document.createElement('button'); b.className = 'slot ' + cls; if (id) b.dataset.id = id;
      b.title = nm;
      const i = document.createElement('span'); i.className = 'ico'; i.textContent = ico;
      const kb = document.createElement('b'); kb.textContent = k;
      const n = document.createElement('span'); n.className = 'nm'; n.textContent = nm;
      const c = document.createElement('i');
      b.append(i, kb, n, c);
      if (mp) { const sm = document.createElement('small'); sm.textContent = mp; b.append(sm); }
      b.addEventListener('click', onClick);
      bar.append(b);
    };
    mk('basic', st.kind === 'bolt' ? '✦' : st.kind === 'flask' ? '⚗️' : '👊', '␣', st.name, 0, () => { const mo = nearestMonster(); if (mo) tryAttack(mo); });
    ids.forEach((id, i) => mk('', SKILLS[id].icon, String(i + 1), SKILLS[id].name, SKILLS[id].mp, () => castSkill(id), id));
    if (!ids.length) { const tip = document.createElement('span'); tip.className = 'hint'; tip.textContent = '✨ 스킬 (K)에서 스킬을 배우면 여기에 생겨요'; bar.append(tip); }
  }
  updateSkillBar();
}
function updateSkillBar() {
  const now = performance.now();
  $('skillbar').querySelectorAll('.slot[data-id]').forEach(b => {
    const sk = SKILLS[b.dataset.id], left = Math.max(0, (cdEnd[b.dataset.id] || 0) - now);
    b.querySelector('i').style.height = `${Math.min(100, left / sk.cd * 100)}%`;
    b.classList.toggle('nomp', (myStats.mp ?? 0) < sk.mp);
  });
}
function toggleSkills() { $('skillwin').classList.toggle('hidden'); renderSkills(); }
function renderSkills() {
  const dept = profile.dept, st = STYLE[dept], s = myStats, lv = s.level || 1;
  const top = $('sk-top'); top.replaceChildren();
  const line = (html) => { const d = document.createElement('div'); d.append(...html); top.append(d); return d; };
  const b = t => { const e = document.createElement('b'); e.textContent = t; return e; };
  line([b(`${DEPT[dept].name} · ${st.role}`)]);
  line([`기본 공격 「${st.name}」 · ${ELEMENTS[st.element].icon}${ELEMENTS[st.element].name} 속성 · ${st.desc}`]);
  const chart = Object.entries(BEATS).map(([a, d]) => `${ELEMENTS[a].icon}${ELEMENTS[a].name}→${ELEMENTS[d].icon}${ELEMENTS[d].name}`).join('  ');
  line([`속성 상성 (약점 1.5배): ${chart}`]);
  line([`몬스터: 젤리 슬라임 ${ELEMENTS.water.icon}물 · 보라 버섯돌이 ${ELEMENTS.nature.icon}자연`]);
  line([b(`스킬 포인트 ${s.points ?? 0}`), `  (레벨마다 1)  공격력 ${s.atk ?? '-'}`]);
  const specs = SPECS[dept];
  if (!s.spec) {
    const box = document.createElement('div'); box.className = 'sk-specs';
    specs.forEach(sp => {
      const c = document.createElement('div'); c.className = 'sk-spec';
      const n = document.createElement('b'); n.textContent = sp.name;
      const d = document.createElement('div'); d.textContent = sp.desc;
      const btn = document.createElement('button');
      btn.textContent = lv >= SPEC_LEVEL ? '이 전공 고르기' : `Lv ${SPEC_LEVEL}부터`;
      btn.disabled = lv < SPEC_LEVEL;
      btn.addEventListener('click', () => { if (confirm(`${sp.name} 전공을 고를까요? (나중에 ${RESET_COST} G로 초기화할 수 있어요)`)) sendMsg({ t: 'spec', id: sp.id }); });
      c.append(n, d, btn); box.append(c);
    });
    top.append(box);
  } else line([`전공: `, b(specs.find(x => x.id === s.spec)?.name || s.spec)]);
  const list = $('sk-list'); list.replaceChildren();
  const save = { profile, level: lv, skills: s.skills || {}, spec: s.spec };
  const groups = [[null, '기본 스킬'], ...specs.map(sp => [sp.id, `전공 · ${sp.name}`])];
  groups.forEach(([spec, title]) => {
    if (spec && s.spec && s.spec !== spec) return;
    const h = document.createElement('div'); h.className = 'sk-head'; h.textContent = title; list.append(h);
    skillsOf(dept).filter(sk => (sk.spec || null) === spec).forEach(sk => {
      const rank = s.skills?.[sk.id] || 0, why = canLearn(save, sk.id);
      const row = document.createElement('div'); row.className = 'drow' + (why && !rank ? ' lock' : '');
      const pv = document.createElement('div'); pv.className = 'dpv emo'; pv.textContent = sk.icon;
      const info = document.createElement('div'); info.className = 'dinfo';
      const nm = document.createElement('b'); nm.textContent = `${sk.name} `;
      const rk = document.createElement('span'); rk.className = rank ? 'have' : 'none'; rk.textContent = `${rank}/${SKILL_MAX}`;
      const meta = document.createElement('small');
      meta.textContent = `${sk.type === 'active' ? `MP ${sk.mp} · ${sk.cd / 1000}초` : '패시브'}${sk.element ? ` · ${ELEMENTS[sk.element].icon}${ELEMENTS[sk.element].name}` : ''} · Lv ${sk.lv}`;
      const ds = document.createElement('small'); ds.textContent = sk.desc;
      info.append(nm, rk, document.createElement('br'), meta, document.createElement('br'), ds);
      const btns = document.createElement('div'); btns.className = 'dbtns';
      const lb = document.createElement('button'); lb.textContent = rank ? '+1 올리기' : '배우기';
      lb.disabled = !!why; lb.title = why || '';
      lb.addEventListener('click', () => sendMsg({ t: 'learn', id: sk.id }));
      btns.append(lb); row.append(pv, info, btns); list.append(row);
    });
  });
  const reset = document.createElement('button'); reset.textContent = `스킬·전공 초기화 (${RESET_COST} G)`;
  reset.style.cssText = 'margin:8px 4px;font-size:11px';
  reset.addEventListener('click', () => { if (confirm(`${RESET_COST} G를 내고 스킬과 전공을 처음부터 다시 고를까요?`)) sendMsg({ t: 'resetSkills' }); });
  list.append(reset);
}
$('skill-btn').addEventListener('click', toggleSkills);
$('skill-close').addEventListener('click', () => $('skillwin').classList.add('hidden'));
// 스킬 효과 그리기 준비
function castFx(m, now) {
  const caster = players.get(m.id), col = ELEMENTS[m.el]?.color || '#9ec0ff';
  const cx = m.x, cy = m.y - 16;
  const proj = (tx, ty, opt = {}) => fxs.push({ type: 'proj', x0: cx, y0: cy, tx, ty: ty - 8, color: col, t0: now, dur: opt.dur || 260, arc: !!opt.arc, size: opt.size || 5, ring: opt.ring || 0, ringColor: col });
  switch (m.skill) {
    case 'm_fireball': case 'a_bomb': case 'a_acid': proj(m.tx, m.ty, { arc: m.skill !== 'm_fireball', size: 6, ring: m.r }); break;
    case 'm_frost': proj(m.tx, m.ty, { size: 4 }); break;
    case 'm_meteor': fxs.push({ type: 'meteor', x: m.tx, y: m.ty, r: m.r, color: col, t0: now, dur: 520 }); break;
    case 'm_chain': fxs.push({ type: 'zap', pts: [[m.x, m.y - 16], ...m.path.map(([x, y]) => [x, y - 8])], color: col, t0: now, dur: 380 }); break;
    case 'm_missiles': (m.tos || []).forEach((id, i) => { const mo = monsters.get(id); if (mo) fxs.push({ type: 'proj', x0: cx + (i - 1.5) * 6, y0: cy - 6, to: id, color: col, t0: now + i * 70, dur: 260, size: 3, curve: (i % 2 ? 1 : -1) * 18 }); }); break;
    case 'm_barrier': fxs.push({ type: 'ring', x: m.x, y: m.y - 14, r: 22, color: '#9ec0ff', t0: now, dur: 400 }); break;
    case 'a_heal': fxs.push({ type: 'ring', x: m.x, y: m.y - 4, r: m.r, color: '#7dff8a', t0: now, dur: 500 }); break;
    case 'a_cloud': proj(m.tx, m.ty, { arc: true, size: 5 }); clouds.push({ x: m.tx, y: m.ty, r: m.r, until: now + m.dur }); break;
    case 'a_plague': (m.path || []).forEach(([x, y], i) => fxs.push({ type: 'ring', x, y: y - 4, r: 30, color: col, t0: now + i * 50, dur: 360 })); break;
    case 'a_cluster': (m.path || []).forEach(([x, y], i) => fxs.push({ type: 'proj', x0: cx, y0: cy, tx: x, ty: y - 6, color: col, t0: now + i * 60, dur: 300, arc: true, size: 4, ring: m.r, ringColor: col })); break;
    case 't_dash':
      fxs.push({ type: 'beam', x0: m.x, y0: m.y - 10, x1: m.tx, y1: m.ty - 10, color: col, w: 8, t0: now, dur: 260 });
      if (caster) { caster.x = caster.tx = m.tx; caster.y = caster.ty = m.ty; if (m.id === myId) target = null; }
      break;
    case 't_slam': fxs.push({ type: 'ring', x: m.x, y: m.y, r: m.r, color: '#c8a060', t0: now, dur: 380, thick: 6 }); fxs.push({ type: 'shake', t0: now, dur: 220 }); break;
    case 't_overload': fxs.push({ type: 'ring', x: m.x, y: m.y - 14, r: 26, color: '#ffe04a', t0: now, dur: 420 }); break;
    case 't_drone': fxs.push({ type: 'ring', x: m.x, y: m.y - 14, r: 18, color: '#7dff8a', t0: now, dur: 380 }); break;
    case 't_railgun': fxs.push({ type: 'beam', x0: cx, y0: cy, x1: m.tx, y1: m.ty - 16, color: col, w: 6, t0: now, dur: 300 }); break;
  }
  if (caster && SKILLS[m.skill]) float(caster.x, caster.y - 48, SKILLS[m.skill].name, col, 900);
}
function drawFx(now) {
  ctx.save();
  for (const c of clouds) {
    if (c.until < now) continue;
    ctx.globalAlpha = 0.28 + 0.06 * Math.sin(now / 200);
    ctx.fillStyle = '#5fce5a'; ctx.beginPath(); ctx.ellipse(c.x * S, c.y * S, c.r * S, c.r * 0.6 * S, 0, 0, Math.PI * 2); ctx.fill();
  }
  clouds = clouds.filter(c => c.until > now);
  ctx.globalAlpha = 1;
  for (let i = fxs.length - 1; i >= 0; i--) {
    const f = fxs[i], k = (now - f.t0) / f.dur;
    if (k < 0) continue;
    if (k >= 1) {
      if (f.type === 'proj' && f.ring) fxs.push({ type: 'ring', x: f.lastX, y: f.lastY + 8, r: f.ring, color: f.ringColor || f.color, t0: now, dur: 320 });
      if (f.type === 'meteor') fxs.push({ type: 'ring', x: f.x, y: f.y, r: f.r, color: f.color, t0: now, dur: 420, thick: 8 }, { type: 'shake', t0: now, dur: 260 });
      fxs.splice(i, 1); continue;
    }
    ctx.strokeStyle = ctx.fillStyle = f.color || '#fff';
    if (f.type === 'proj') {
      let tx = f.tx, ty = f.ty;
      if (f.to != null) { const mo = monsters.get(f.to); if (!mo) { fxs.splice(i, 1); continue; } tx = mo.x; ty = mo.y - 8; }
      let x = f.x0 + (tx - f.x0) * k, y = f.y0 + (ty - f.y0) * k;
      if (f.arc) y -= Math.sin(k * Math.PI) * 26;
      if (f.curve) x += Math.sin(k * Math.PI) * f.curve;
      f.lastX = x; f.lastY = y;
      ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.arc(x * S, y * S, f.size * 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillRect(x * S - f.size, y * S - f.size, f.size * 2, f.size * 2);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x * S - f.size / 2, y * S - f.size / 2, f.size, f.size);
    } else if (f.type === 'ring') {
      ctx.globalAlpha = 1 - k; ctx.lineWidth = f.thick || 4;
      ctx.beginPath(); ctx.ellipse(f.x * S, f.y * S, f.r * S * (0.4 + 0.6 * k), f.r * 0.6 * S * (0.4 + 0.6 * k), 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = (1 - k) * 0.25; ctx.fill();
    } else if (f.type === 'swipe') {
      ctx.globalAlpha = 1 - k; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(f.x * S, f.y * S, 14 * S * 0.6, -2.4 + k * 1.6, -0.6 + k * 1.6); ctx.stroke();
    } else if (f.type === 'zap') {
      ctx.globalAlpha = 1 - k * 0.7; ctx.lineWidth = 3;
      ctx.beginPath();
      f.pts.forEach(([x, y], j) => {
        if (!j) { ctx.moveTo(x * S, y * S); return; }
        const [px, py] = f.pts[j - 1];
        for (let t = 1; t <= 4; t++) ctx.lineTo((px + (x - px) * t / 4 + (t < 4 ? (Math.random() - 0.5) * 8 : 0)) * S, (py + (y - py) * t / 4 + (t < 4 ? (Math.random() - 0.5) * 8 : 0)) * S);
      });
      ctx.stroke();
    } else if (f.type === 'beam') {
      ctx.globalAlpha = 1 - k; ctx.lineWidth = f.w * (1 - k * 0.5);
      ctx.beginPath(); ctx.moveTo(f.x0 * S, f.y0 * S); ctx.lineTo(f.x1 * S, f.y1 * S); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
    } else if (f.type === 'meteor') {
      const y = f.y - 120 * (1 - k), x = f.x + 40 * (1 - k);
      ctx.globalAlpha = 0.4; ctx.beginPath(); ctx.arc(x * S, y * S, 16, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillRect(x * S - 7, y * S - 7, 14, 14);
      ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.ellipse(f.x * S, f.y * S, f.r * S * k, f.r * 0.6 * S * k, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function checkZone(m, now) {
  const z = MAPS[mapId]?.zones ? zoneAt(MAPS[mapId], m.x, m.y) : null;
  if (z && z !== zoneNow) zoneBanner = { z, t0: now };
  if (z !== zoneNow) $('loc').textContent = z ? `${MAPS[mapId].name} · ${z.name}` : (room ? $('loc').textContent : MAPS[mapId]?.name || $('loc').textContent);
  zoneNow = z;
}
function showIdle(m) {
  const items = Object.entries(m.items || {}).map(([k, n]) => `${ITEMS[k].name} ×${n}`).join(', ');
  const h = Math.floor(m.minutes / 60), mm = m.minutes % 60;
  const body = $('idle-body'); body.replaceChildren();
  [`${m.where}에서 ${h ? h + '시간 ' : ''}${mm}분 동안 혼자 수련했어요.`, `몬스터 ${m.kills}마리를 물리쳤어요.`, `🪙 ${m.gold} G · ✨ 경험치 ${m.exp}`, items ? `🎒 ${items}` : '']
    .filter(Boolean).forEach(t => { const d = document.createElement('div'); d.textContent = t; body.append(d); });
  $('idle').classList.remove('hidden');
  logLine([{ text: `🌙 방치 보상: ${m.kills}마리 · ${m.gold} G · 경험치 ${m.exp}${items ? ' · ' + items : ''}` }], 'loot');
}
$('idle-close').addEventListener('click', () => $('idle').classList.add('hidden'));
$('auto-btn').addEventListener('click', toggleAuto);

// ───────── 그리기 ─────────
function wrap(text, maxW) {
  const lines = []; let cur = '';
  for (const ch of text) {
    if (ctx.measureText(cur + ch).width > maxW && cur) { lines.push(cur); cur = ch; } else cur += ch;
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 4);
}
function roundRect(x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function bar(cx, y, w, ratio, fill) {
  ctx.fillStyle = '#1a1020'; ctx.fillRect(cx - w / 2 - 2, y - 2, w + 4, 9);
  ctx.fillStyle = '#4a3a4a'; ctx.fillRect(cx - w / 2, y, w, 5);
  ctx.fillStyle = fill; ctx.fillRect(cx - w / 2, y, w * Math.max(0, Math.min(1, ratio)), 5);
}
function drawTag(p, now) {
  const cx = Math.round(p.x) * S, top = (Math.round(p.y) - ANCHOR_Y + 2) * S;
  ctx.font = '13px Galmuri11, monospace'; ctx.textBaseline = 'middle';
  const name = p.profile.name, w = ctx.measureText(name).width + 22;
  ctx.fillStyle = p.id === myId ? 'rgba(60,40,10,0.85)' : 'rgba(20,24,48,0.85)';
  roundRect(cx - w / 2, top - 20, w, 18, 8); ctx.fill();
  ctx.strokeStyle = p.id === myId ? '#d9b25a' : '#6d6fa8'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = DEPT[p.profile.dept].color; ctx.beginPath(); ctx.arc(cx - w / 2 + 9, top - 11, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillText(name, cx - w / 2 + 16, top - 10.5);
  let above = top - 26;
  if (p.gather) {
    const k = (now - p.gather.t0) / p.gather.ms;
    if (k >= 1.2) p.gather = null; else { bar(cx, above - 4, 54, k, '#8fe07a'); above -= 14; }
  }
  if (p.bubble && p.bubble.until > now) {
    ctx.font = '14px Galmuri11, monospace';
    const lines = wrap(p.bubble.text, 170);
    const bw = Math.max(...lines.map(l => ctx.measureText(l).width)) + 20, bh = lines.length * 18 + 12;
    const by = above - bh;
    ctx.fillStyle = '#fffaf0'; roundRect(cx - bw / 2, by, bw, bh, 8); ctx.fill();
    ctx.strokeStyle = '#2a1a14'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 6, by + bh - 1); ctx.lineTo(cx, by + bh + 7); ctx.lineTo(cx + 6, by + bh - 1); ctx.fillStyle = '#fffaf0'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - 6, by + bh); ctx.lineTo(cx, by + bh + 7); ctx.lineTo(cx + 6, by + bh); ctx.stroke();
    ctx.fillStyle = '#2a1a14';
    lines.forEach((l, i) => ctx.fillText(l, cx - bw / 2 + 10, by + 15 + i * 18));
  }
}
function speech(x, top, text) {
  ctx.font = '13px Galmuri11, monospace'; ctx.textBaseline = 'middle';
  const lines = wrap(text, 190), bw = Math.max(...lines.map(l => ctx.measureText(l).width)) + 18, bh = lines.length * 17 + 10;
  const cx = x * S, by = top * S - bh;
  ctx.fillStyle = '#fff6e0'; roundRect(cx - bw / 2, by, bw, bh, 8); ctx.fill();
  ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#2a1a14'; lines.forEach((l, i) => ctx.fillText(l, cx - bw / 2 + 9, by + 14 + i * 17));
}
// 동료는 내 발자취를 조금 늦게 따라온다
const trail = [];
function stepFollowers(now) {
  const m = me(), want = MAPS[mapId]?.zones ? (quests?.main?.with || []) : [];
  for (const id of [...followers.keys()]) if (!want.includes(id)) followers.delete(id);
  if (!m || !want.length) { trail.length = 0; return; }
  const lastT = trail[trail.length - 1];
  if (!lastT || Math.hypot(lastT.x - m.x, lastT.y - m.y) > 3) trail.push({ x: m.x, y: m.y });
  if (trail.length > 200) trail.shift();
  want.forEach((id, i) => {
    let f = followers.get(id);
    if (!f) { f = { id, x: m.x - 16 * (i + 1), y: m.y + 4, nextBark: now + 6000 + i * 2500 }; followers.set(id, f); }
    const tgt = trail[Math.max(0, trail.length - 1 - 9 * (i + 1))] || m;
    const dx = tgt.x - f.x, dy = tgt.y - f.y, d = Math.hypot(dx, dy);
    f.moving = d > 2;
    if (d > 2) { const k = Math.min(1, (d > 60 ? 3 : 1.15) * SPEED / 60 / d); f.x += dx * k; f.y += dy * k; }
    if (now > f.nextBark) {
      f.nextBark = now + 11000 + Math.random() * 8000;
      const list = quests?.main?.barks?.[id];
      if (list?.length) npcBubble.set('f:' + id, { text: list[Math.floor(Math.random() * list.length)], until: now + 2800 });
    }
  });
}
function shadowAt(x, y, rx) {
  ctx.fillStyle = 'rgba(20,10,30,0.28)';
  ctx.beginPath(); ctx.ellipse(x * S, (y + 0.5) * S, rx * S, 2.5 * S, 0, 0, Math.PI * 2); ctx.fill();
}
function updateCam(snap = false) {
  const L = layoutNow(), m = me();
  if (!L?.big || !m) { cam.x = cam.y = 0; return; }
  const tx = Math.max(0, Math.min(L.w - VIEW_W, Math.round(m.x - VIEW_W / 2)));
  const ty = Math.max(0, Math.min(L.h - VIEW_H, Math.round(m.y - 20 - VIEW_H / 2)));
  cam.x = tx; cam.y = ty;
}
// 낮과 밤: 저녁부터 어두워지고, 가로등·건물 창문·학생 주변만 밝다
const nightCv = document.createElement('canvas'), nctx = nightCv.getContext('2d');
const BUILD_LIGHT = new Set(['dormhouse', 'dining', 'academy', 'workshop', 'greenhouse', 'observatory', 'library']);
function drawNight(L, now) {
  const h = gameHour();
  const dark = h >= 20 || h < 5 ? 1 : h >= 17 ? (h - 17) / 3 : h < 7 ? (7 - h) / 2 : 0;
  if (dark <= 0.01) return;
  if (nightCv.width !== cv.width) { nightCv.width = cv.width; nightCv.height = cv.height; }
  nctx.globalCompositeOperation = 'source-over';
  nctx.clearRect(0, 0, cv.width, cv.height);
  nctx.fillStyle = `rgba(14,18,52,${0.62 * dark})`; nctx.fillRect(0, 0, cv.width, cv.height);
  nctx.globalCompositeOperation = 'destination-out';
  const lights = [];
  const vx = cam.x, vy = cam.y;
  for (const o of L.objects) {
    if (o.x > vx + VIEW_W + 80 || o.x + o.w < vx - 80 || o.y > vy + VIEW_H + 80 || o.y + o.h < vy - 80) continue;
    if (o.k === 'lamp') lights.push([o.x + 6, o.y + 8, 52, 1]);
    else if (BUILD_LIGHT.has(o.k) && OBJ[o.k].door) lights.push([o.x + OBJ[o.k].door[0], o.y + OBJ[o.k].door[1] - 24, 78, 0.85]);
    else if (o.k === 'fountain') lights.push([o.x + 34, o.y + 30, 44, 0.6]);
  }
  players.forEach(p => lights.push([p.x, p.y - 14, p.id === myId ? 56 : 40, 0.9]));
  (MAPS[mapId]?.qobjs || []).forEach(o => { if (o.id.startsWith('stone_') && quests?.main?.seq?.includes(o.id)) lights.push([o.x, o.y - 10, 30, 0.8]); });
  for (const [x, y, r, k] of lights) {
    const sx = (x - vx) * S, sy = (y - vy) * S, rr = r * S * (0.97 + 0.03 * Math.sin(now / 300 + x));
    const g = nctx.createRadialGradient(sx, sy, 0, sx, sy, rr);
    g.addColorStop(0, `rgba(0,0,0,${k})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    nctx.fillStyle = g; nctx.fillRect(sx - rr, sy - rr, rr * 2, rr * 2);
  }
  ctx.drawImage(nightCv, 0, 0);
  // 노을빛과 불빛의 따뜻한 색
  if (h >= 16.5 && h < 20) { ctx.fillStyle = `rgba(255,120,60,${0.1 * Math.min(1, (h - 16.5) / 1.5) * (1 - Math.max(0, (h - 19) / 1))})`; ctx.fillRect(0, 0, cv.width, cv.height); }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const [x, y, r, k] of lights) { if (r < 44) continue; const sx = (x - vx) * S, sy = (y - vy) * S; const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * S * 0.5); g.addColorStop(0, `rgba(255,190,90,${0.12 * dark * k})`); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(sx - r * S, sy - r * S, r * S * 2, r * S * 2); }
  ctx.restore();
}
function drawMini(L) {
  if (!showMini) return;
  const sc = 1.25, mw = L.mini.width * sc, mh = L.mini.height * sc, x0 = cv.width - mw - 10, y0 = 10;
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = '#1a1020'; ctx.fillRect(x0 - 3, y0 - 3, mw + 6, mh + 6);
  ctx.drawImage(L.mini, x0, y0, mw, mh);
  ctx.globalAlpha = 1;
  const k = sc / 16;
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1;
  ctx.strokeRect(x0 + cam.x * k, y0 + cam.y * k, VIEW_W * k, VIEW_H * k);
  mapDef(mapId).exits.forEach(ex => { if (!ex.to) return; ctx.fillStyle = '#ffd25a'; ctx.fillRect(x0 + (ex.x + ex.w / 2) * k - 2, y0 + (ex.y + ex.h / 2) * k - 2, 4, 4); });
  players.forEach(p => { ctx.fillStyle = p.id === myId ? '#ffffff' : DEPT[p.profile.dept].color; ctx.fillRect(x0 + p.x * k - 2, y0 + p.y * k - 2, p.id === myId ? 5 : 4, p.id === myId ? 5 : 4); });
}
function draw(now) {
  const L = layoutNow();
  updateCam();
  ctx.fillStyle = '#1a1020'; ctx.fillRect(0, 0, cv.width, cv.height);
  if (L.big) ctx.drawImage(L.ground, cam.x, cam.y, VIEW_W, VIEW_H, 0, 0, VIEW_W * S, VIEW_H * S);
  else ctx.drawImage(L.bg, 0, 0);
  ctx.save();
  const shk = fxs.find(f => f.type === 'shake' && now - f.t0 < f.dur);
  ctx.translate(-cam.x * S + (shk ? (Math.random() - 0.5) * 8 : 0), -cam.y * S + (shk ? (Math.random() - 0.5) * 6 : 0));
  const inView = (x, y, w, h) => x + w > cam.x - 4 && x < cam.x + VIEW_W + 4 && y + h > cam.y - 4 && y < cam.y + VIEW_H + 40;
  // 꾸미기 중: 바닥 가구 발밑 표시
  if (decor) {
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
    L.objects.forEach(o => o.block && ctx.strokeRect(o.block.x * S, o.block.y * S, o.block.w * S, o.block.h * S));
  }
  const mine = me();
  const signs = [];
  const list = [
    ...L.objects.filter(o => !L.big || inView(o.x, o.y, o.w, o.h)).map(o => ({ z: o.z, kind: 'obj', o })),
    ...nodes.map(n => ({ z: n.y, kind: 'node', n })),
    ...[...monsters.values()].map(m => ({ z: m.y, kind: 'mon', m })),
    ...[...players.values()].map(p => ({ z: p.y + 0.5, kind: 'player', p })),
    ...npcsHere().map(n => ({ z: n.y, kind: 'npc', n })),
    ...summons.filter(sm => sm.until > now).map(sm => ({ z: sm.y, kind: 'summon', sm })),
    ...(MAPS[mapId]?.qobjs || []).filter(qobjVisible).map(o => ({ z: o.y, kind: 'qobj', o })),
    ...[...followers.values()].map(f => ({ z: f.y, kind: 'follower', f })),
  ].sort((a, b) => a.z - b.z);
  for (const it of list) {
    if (it.kind === 'obj') {
      if (it.o.shadow) shadowAt(it.o.x + it.o.w / 2, it.o.z - 2, it.o.w / 2 - 3);
      ctx.drawImage(it.o.img || objImg(it.o.k, it.o.v), it.o.x * S, it.o.y * S);
      if (it.o.data && mine && Math.hypot(mine.x - (it.o.x + 11), mine.y - (it.o.y + 22)) < 90) signs.push(it.o);
      continue;
    }
    if (it.kind === 'follower') {
      const f = it.f; shadowAt(f.x, f.y, 9);
      const bounce = f.moving && Math.floor(now / 140) % 2 ? 1 : 0;
      ctx.drawImage(castImg(f.id), (Math.round(f.x) - ANCHOR_X) * S, (Math.round(f.y) - ANCHOR_Y - bounce) * S);
      continue;
    }
    if (it.kind === 'qobj') {
      const o = it.o, c = qobjImg(o), active = qobjActive(o);
      if (active) {
        const pulse = 0.35 + 0.25 * Math.sin(now / 250);
        ctx.fillStyle = `rgba(255,226,122,${pulse})`; ctx.beginPath(); ctx.ellipse(o.x * S, (o.y - 2) * S, 16 * S, 7 * S, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.drawImage(c.img, Math.round(o.x - c.w / 2) * S, Math.round(o.y - c.h + 1) * S);
      if (active) {
        ctx.font = 'bold 20px Galmuri11, monospace'; ctx.fillStyle = '#ffd25a'; ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 4;
        const by = (o.y - c.h - 6) * S - Math.abs(Math.sin(now / 250)) * 6; ctx.strokeText('!', o.x * S - 4, by); ctx.fillText('!', o.x * S - 4, by);
        if (mine && Math.hypot(mine.x - o.x, mine.y - o.y) <= 36) {
          ctx.font = '12px Galmuri11, monospace'; ctx.textBaseline = 'middle';
          const t = `E 조사하기 · ${o.name}`, w = ctx.measureText(t).width + 12, y = (o.y - c.h - 18) * S;
          ctx.fillStyle = 'rgba(30,60,20,0.85)'; roundRect(o.x * S - w / 2, y - 9, w, 18, 6); ctx.fill();
          ctx.fillStyle = '#e8ffd8'; ctx.fillText(t, o.x * S - w / 2 + 6, y);
        }
      }
      continue;
    }
    if (it.kind === 'summon') {
      const sm = it.sm; shadowAt(sm.x, sm.y, 6);
      ctx.drawImage(TURRET_IMG, (sm.x - 8) * S, (sm.y - 21) * S);
      continue;
    }
    if (it.kind === 'npc') {
      const n = it.n;
      shadowAt(n.x, n.y, 9);
      const bob = Math.floor(now / 600) % 2;
      ctx.drawImage(NPC_IMG.get(n.id), (n.x - ANCHOR_X) * S, (n.y - ANCHOR_Y - bob) * S);
      ctx.font = '13px Galmuri11, monospace'; ctx.textBaseline = 'middle';
      const label = `${n.icon} ${n.name}`, w = ctx.measureText(label).width + 14, tx = n.x * S, ty = (n.y - ANCHOR_Y) * S - 6;
      ctx.fillStyle = 'rgba(90,50,10,0.9)'; roundRect(tx - w / 2, ty - 10, w, 18, 8); ctx.fill();
      ctx.strokeStyle = '#ffd25a'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#ffe8a0'; ctx.fillText(label, tx - w / 2 + 7, ty - 1);
      if ((n.id === 'prof' && questReady()) || (n.id !== 'prof' && n.id !== 'shop' && (mainReadyFor(n.id) || (quests?.main?.npc === n.id && quests.main.goal.type === 'talk')))) {
        ctx.font = 'bold 22px Galmuri11, monospace'; ctx.fillStyle = '#ffd25a'; ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 4;
        const by = ty - 30 - Math.abs(Math.sin(now / 250)) * 6; ctx.strokeText('!', tx - 4, by); ctx.fillText('!', tx - 4, by);
        ctx.font = '13px Galmuri11, monospace';
      }
      if (nearNpc(n.id)) {
        const t = n.id === 'shop' ? 'E 상점 열기' : n.id === 'prof' ? 'E 과제 보고' : 'E 말 걸기', ww = ctx.measureText(t).width + 12, yy = ty - 24;
        ctx.fillStyle = 'rgba(30,60,20,0.85)'; roundRect(tx - ww / 2, yy - 9, ww, 18, 6); ctx.fill();
        ctx.fillStyle = '#e8ffd8'; ctx.fillText(t, tx - ww / 2 + 6, yy);
      }
      continue;
    }
    if (it.kind === 'node') {
      const n = it.n, c = NODE_CANVAS[n.kind];
      ctx.drawImage(n.alive ? c.on : c.off, Math.round(n.x - c.w / 2) * S, Math.round(n.y - c.h + 1) * S);
      if (n.alive && mine && dist(mine, n) <= GATHER_RANGE) {
        ctx.font = '12px Galmuri11, monospace'; ctx.textBaseline = 'middle';
        const t = 'E 채집', w = ctx.measureText(t).width + 12, x = n.x * S, y = (n.y - c.h - 4) * S;
        ctx.fillStyle = 'rgba(30,60,20,0.85)'; roundRect(x - w / 2, y - 9, w, 18, 6); ctx.fill();
        ctx.fillStyle = '#e8ffd8'; ctx.fillText(t, x - w / 2 + 6, y);
      }
      continue;
    }
    if (it.kind === 'mon') {
      const m = it.m, c = MON_CANVAS[m.kind];
      const px = Math.round(m.x), py = Math.round(m.y);
      shadowAt(px, py, c.w / 2 - 2);
      const hop = m.moving ? Math.round(Math.abs(Math.sin(now / 160 + m.id)) * 3) : 0;
      const shake = m.hitUntil > now ? (Math.floor(now / 40) % 2 ? 1 : -1) : 0;
      ctx.globalAlpha = m.alive ? 1 : 0.4;
      ctx.drawImage(c.img, (px - Math.floor(c.w / 2) + shake) * S, (py - c.h + 1 - hop) * S);
      ctx.globalAlpha = 1;
      if (m.alive && m.st) {
        if (m.st.includes('s')) { ctx.globalAlpha = 0.35; ctx.fillStyle = '#7ab8ff'; ctx.fillRect((px - c.w / 2) * S, (py - c.h + 1) * S, c.w * S, c.h * S); ctx.globalAlpha = 1; }
        if (m.st.includes('p')) { ctx.fillStyle = '#7dff6a'; for (let b = 0; b < 3; b++) { const t = (now / 500 + b / 3) % 1; ctx.globalAlpha = 1 - t; ctx.fillRect((px - 5 + b * 5) * S, (py - c.h - t * 10) * S, 5, 5); } ctx.globalAlpha = 1; }
        if (m.st.includes('t')) { ctx.font = '14px Galmuri11, monospace'; ctx.fillStyle = '#ffe04a'; ctx.fillText('★', (px - 6 + Math.sin(now / 120) * 5) * S, (py - c.h - 4) * S); }
      }
      const boss = MONSTERS[m.kind]?.boss;
      if (m.alive && boss) {
        ctx.font = 'bold 13px Galmuri11, monospace'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
        ctx.fillStyle = '#ffb0c0'; ctx.strokeStyle = '#1a1020'; ctx.lineWidth = 4;
        const label = `👑 ${MONSTERS[m.kind].name} Lv${m.lv}`;
        ctx.strokeText(label, px * S, (py - c.h - 16) * S); ctx.fillText(label, px * S, (py - c.h - 16) * S); ctx.textAlign = 'left';
        bar(px * S, (py - c.h - 8) * S, 110, m.hp / m.maxHp, '#d04060');
      } else if (m.alive && (m.hp < m.maxHp || (mine && dist(mine, m) <= ATTACK_RANGE))) {
        bar(px * S, (py - c.h - 4) * S, 48, m.hp / m.maxHp, '#ff6b6b');
        const el = ELEMENTS[MONSTERS[m.kind]?.element];
        if (el) { ctx.font = '12px Galmuri11, monospace'; ctx.fillText(el.icon, px * S - 46, (py - c.h - 2) * S); }
        if (m.lv > 1) { ctx.font = '11px Galmuri11, monospace'; ctx.fillStyle = '#ffe8a0'; ctx.strokeStyle = '#1a1020'; ctx.lineWidth = 3; ctx.strokeText(`Lv${m.lv}`, px * S + 28, (py - c.h - 2) * S); ctx.fillText(`Lv${m.lv}`, px * S + 28, (py - c.h - 2) * S); }
      }
      continue;
    }
    const p = it.p, px = Math.round(p.x), py = Math.round(p.y);
    shadowAt(px, py, 9);
    const bounce = p.moving && Math.floor(now / 140) % 2 ? 1 : 0;
    if (p.hurtUntil > now && Math.floor(now / 60) % 2) ctx.globalAlpha = 0.5;
    ctx.drawImage(p.img, (px - ANCHOR_X) * S, (py - ANCHOR_Y - bounce) * S);
    ctx.globalAlpha = 1;
    if (p.b) {
      if (p.b.includes('s')) { ctx.strokeStyle = 'rgba(158,192,255,0.8)'; ctx.fillStyle = 'rgba(158,192,255,0.15)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(px * S, (py - 16) * S, 17 * S, 21 * S, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      if (p.b.includes('o')) { ctx.fillStyle = '#ffe04a'; for (let b = 0; b < 4; b++) { const a = now / 150 + b * 1.57; ctx.fillRect((px + Math.cos(a) * 14) * S - 3, (py - 16 + Math.sin(a) * 18) * S - 3, 6, 6); } }
      if (p.b.includes('d')) { const a = now / 300; ctx.fillStyle = '#9aa0a8'; ctx.fillRect((px + Math.cos(a) * 18) * S - 6, (py - 36 + Math.sin(a * 2) * 3) * S - 3, 12, 6); ctx.fillStyle = '#7dff8a'; ctx.fillRect((px + Math.cos(a) * 18) * S - 2, (py - 36 + Math.sin(a * 2) * 3) * S - 1, 4, 4); }
    }
  }
  // 출구 표시
  ctx.font = '12px Galmuri11, monospace'; ctx.textBaseline = 'middle';
  if (nearCauldron()) { const t = 'E 연금 가마솥', w = ctx.measureText(t).width + 12; ctx.fillStyle = 'rgba(30,60,20,0.85)'; roundRect(CAULDRON.x * S - w / 2, (CAULDRON.y - 46) * S - 9, w, 18, 6); ctx.fill(); ctx.fillStyle = '#e8ffd8'; ctx.fillText(t, CAULDRON.x * S - w / 2 + 6, (CAULDRON.y - 46) * S); }
  if (!fishState && mine && MAPS[mapId]?.tiles && !autoOn && waterSpot(mine)) { const t = 'F 낚시', w = ctx.measureText(t).width + 12; ctx.fillStyle = 'rgba(20,40,70,0.85)'; roundRect(mine.x * S - w / 2, (mine.y + 6) * S, w, 18, 6); ctx.fill(); ctx.fillStyle = '#d8ecff'; ctx.fillText(t, mine.x * S - w / 2 + 6, (mine.y + 6) * S + 9); }
  signs.forEach(o => {
    const t = o.data, w = ctx.measureText(t).width + 14, x = (o.x + 11) * S, y = (o.y - 6) * S;
    ctx.fillStyle = 'rgba(70,44,20,0.92)'; roundRect(x - w / 2, y - 10, w, 20, 6); ctx.fill();
    ctx.strokeStyle = '#d9b25a'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#ffe8a0'; ctx.fillText(t, x - w / 2 + 7, y);
  });
  mapDef(mapId).exits.forEach(ex => {
    if (!ex.to && !(mine && Math.hypot(mine.x - (ex.x + ex.w / 2), mine.y - ex.y) < 70)) return;
    const t = ex.to ? ex.label : `${ex.label} (준비 중)`, w = ctx.measureText(t).width + 12;
    const x = (ex.edge === 'bottom' || ex.edge === 'top' || ex.edge === 'door' ? ex.x + ex.w / 2 : ex.edge === 'left' ? 30 : ex.x - 20) * S;
    const y = (ex.edge === 'right' ? ex.y + ex.h / 2 : ex.edge === 'top' ? ex.y + ex.h + 14 : ex.edge === 'door' ? ex.y + ex.h + 8 : ex.y - 6) * S;
    ctx.fillStyle = 'rgba(20,24,48,0.75)'; roundRect(x - w / 2, y - 9, w, 18, 6); ctx.fill();
    ctx.fillStyle = '#ffe8a0'; ctx.fillText(t, x - w / 2 + 6, y);
  });
  drawFx(now);
  drawFishWorld(now);
  // (옛 마법 탄)
  for (let i = bolts.length - 1; i >= 0; i--) {
    const b = bolts[i], to = monsters.get(b.to);
    const k = (now - b.t0) / b.dur;
    if (!to || k >= 1) {
      if (to) { to.hitUntil = now + 220; float(to.x, to.y - 22, `${b.dmg}`, '#ffffff', 900); }
      bolts.splice(i, 1); continue;
    }
    const x = b.x0 + (to.x - b.x0) * k, y = b.y0 + (to.y - 8 - b.y0) * k;
    ctx.fillStyle = b.color; ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.arc(x * S, y * S, 9, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1; ctx.fillRect(x * S - 4, y * S - 4, 8, 8);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x * S - 2, y * S - 2, 4, 4);
  }
  // 처치 연기
  for (let i = puffs.length - 1; i >= 0; i--) {
    const f = puffs[i], k = (now - f.t0) / 600;
    if (k >= 1) { puffs.splice(i, 1); continue; }
    ctx.globalAlpha = 1 - k; ctx.fillStyle = f.color;
    ctx.fillRect((f.x + f.vx * k * 0.6) * S, (f.y + f.vy * k * 0.6) * S, 6, 6);
    ctx.globalAlpha = 1;
  }
  [...players.values()].sort((a, b) => a.y - b.y).forEach(p => drawTag(p, now));
  followers.forEach(f => {
    ctx.font = '12px Galmuri11, monospace'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    ctx.fillStyle = '#d8f0c8'; ctx.strokeStyle = '#1a1020'; ctx.lineWidth = 3;
    const ty = (f.y - ANCHOR_Y - 2) * S; ctx.strokeText(CAST[f.id].name, f.x * S, ty); ctx.fillText(CAST[f.id].name, f.x * S, ty); ctx.textAlign = 'left';
    const b = npcBubble.get('f:' + f.id); if (b && b.until > now) speech(f.x, f.y - ANCHOR_Y - 8, b.text);
  });
  npcsHere().forEach(n => { const b = npcBubble.get(n.id); if (b && b.until > now) speech(n.x, n.y - ANCHOR_Y - 14, b.text); });
  monsters.forEach(mo => { const b = npcBubble.get('mon:' + mo.id); if (b && b.until > now && mo.alive) speech(mo.x, mo.y - (MON_CANVAS[mo.kind]?.h || 20) - 22, b.text); });
  // 떠오르는 글자
  ctx.font = 'bold 15px Galmuri11, monospace'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i], k = (now - f.t0) / f.ms;
    if (k >= 1) { floats.splice(i, 1); continue; }
    const x = f.x * S, y = (f.y - k * 10) * S;
    ctx.globalAlpha = Math.min(1, (1 - k) * 2);
    ctx.lineWidth = 4; ctx.strokeStyle = '#1a1020'; ctx.strokeText(f.text, x, y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, x, y);
    ctx.globalAlpha = 1;
  }
  ctx.textAlign = 'left';
  // 놓을 가구 미리보기
  if (decor && ghost && hover) {
    const f = FURNITURE[ghost.kind], g = furn(ghost.kind, room.dept);
    ctx.globalAlpha = 0.6; ctx.drawImage(g.img, ghost.x * S, ghost.y * S); ctx.globalAlpha = 1;
    const box = f.layer === 'floor' ? footRect(ghost.kind, ghost.x, ghost.y) : { x: ghost.x, y: ghost.y, w: f.w, h: f.h };
    ctx.strokeStyle = ghost.ok ? '#7dff8a' : '#ff5a6a'; ctx.lineWidth = 3;
    ctx.strokeRect(box.x * S, box.y * S, box.w * S, box.h * S);
  }
  if (target && !pendingAttack) {
    ctx.strokeStyle = 'rgba(255,240,180,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(target.x * S, target.y * S, 10, 4, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  if (L.big) drawMini(L);
  if (L.big) drawNight(L, now);
  drawFishBar();
  if (defendUntil > now) {
    const left = Math.ceil((defendUntil - now) / 1000);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(60,16,30,0.85)'; roundRect(cv.width / 2 - 150, 96, 300, 40, 8); ctx.fill();
    ctx.strokeStyle = '#ff8aa0'; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = 'bold 16px Galmuri11, monospace'; ctx.fillStyle = '#ffe8ec';
    ctx.fillText(`🛡 세라를 지켜라! 남은 시간 ${left}초`, cv.width / 2, 116);
    ctx.textAlign = 'left';
  }
  if (zoneBanner) {
    const k = (now - zoneBanner.t0) / 2800;
    if (k >= 1) zoneBanner = null;
    else {
      ctx.globalAlpha = Math.min(1, (1 - k) * 3, k * 8);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const z = zoneBanner.z, lvOk = myStats.level >= z.lv;
      ctx.fillStyle = 'rgba(20,16,36,0.8)'; roundRect(cv.width / 2 - 170, 26, 340, 62, 10); ctx.fill();
      ctx.strokeStyle = '#d9b25a'; ctx.lineWidth = 2; ctx.stroke();
      ctx.font = 'bold 24px Galmuri11, monospace'; ctx.fillStyle = '#ffe8a0'; ctx.fillText(z.name, cv.width / 2, 50);
      ctx.font = '13px Galmuri11, monospace'; ctx.fillStyle = lvOk ? '#bfe8a8' : '#ff9a8a';
      ctx.fillText(`권장 Lv ${z.lv}${lvOk ? '' : ' · 아직 위험해요!'}`, cv.width / 2, 74);
      ctx.textAlign = 'left'; ctx.globalAlpha = 1;
    }
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  stepMe(dt, now);
  stepFollowers(now);
  stepFish(dt, now);
  if (now - (frame.bf || 0) > 1000) { frame.bf = now; renderBuffs(); }
  const k = Math.min(1, dt * 10);
  players.forEach(p => { if (p.id !== myId || autoOn) { p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; } });
  monsters.forEach(m => { m.x += (m.tx - m.x) * k; m.y += (m.ty - m.y) * k; });
  if (now - (frame.mu || 0) > 800) {
    frame.mu = now;
    const mm = me(), boss = mm && [...monsters.values()].some(x => x.alive && MONSTERS[x.kind]?.boss && dist(x, mm) < 230);
    music($('game').classList.contains('hidden') ? 'dorm' : boss ? 'boss' : mapId === 'forest' ? 'forest' : mapId === 'campus' ? 'campus' : 'dorm');
    const h = gameHour(), hh = Math.floor(h), mi = Math.floor((h - hh) * 60 / 10) * 10;
    $('hud-clock').textContent = `${isNight() ? '🌙' : h < 17 ? '☀️' : '🌇'} ${String(hh).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
  }
  if (now - (frame.sb || 0) > 100) { frame.sb = now; updateSkillBar(); }
  draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
