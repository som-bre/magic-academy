// 루멘가드 멀티플레이 서버: 정적 파일 + WebSocket (/ws)
// 맵(공용실·숲·개인 방)별로 플레이어를 나누고, 채집·몬스터·전투·아이템·가구 배치를 서버가 판정한다.
// 진행 상황은 브라우저가 가진 비밀 키(token)로 data/saves.json 에 저장된다.
import http from 'node:http';
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { STYLES, HAIR, EYE, SKIN, DEPT } from './art/characters.js';
import {
  MAPS, ITEMS, NODE_KINDS, MONSTERS, GATHER_MS, GATHER_RANGE, ATTACK_RANGE, ATTACK_COOLDOWN, blockedOn, expToNext,
  FURNITURE, STARTER_ROOM, STARTER_FURN, canPlace, mapDef, SHOP, SHOP_RANGE, NPCS,
  QUESTS_MAIN, QUESTS_DAILY, DAILY_COUNT, NPC_RANGE,
} from './art/maps.js';
import { zoneAt } from './art/world.js';
import { openStore } from './store.js';
import { rollGear, equipTotals, gearName, gearPrice, enhanceCost, ENHANCE_CHANCE, GEAR_MAX, PLUS_MAX, SLOTS } from './art/gear.js';
import { matchRecipe, RECIPES, pickFish, isNight } from './art/craft.js';
import { G as TILE } from './art/world.js';
import { STORY, CHAPTERS, INTRO, CAST, NPC_PLACE, CLUE_TEXT, STORY_VERSION, filterLines, choiceIds } from './art/story.js';
import { STYLE, SKILLS, SPECS, SPEC_LEVEL, elemMult, rankMult, canLearn, skillPoints, spentPoints, RESET_COST } from './art/skills.js';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PORT = Number(process.env.PORT) || 4300;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml',
};
const PUBLIC = new Set(['index.html', 'sample.html', 'game.js', 'config.js']);

const server = http.createServer(async (req, res) => {
  let path;
  try { path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(/^\/+/, ''); }
  catch { res.writeHead(400); res.end('bad request'); return; }
  if (path === 'healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); res.end(`ok ${store.kind === 'Postgres' ? 'postgres' : 'file'}`); return; }
  if (path === '') path = 'index.html';
  const allowed = PUBLIC.has(path) || (path.startsWith('art/') && path.endsWith('.js'));
  const file = normalize(join(ROOT, path));
  if (!allowed || !file.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep)) { res.writeHead(404); res.end('not found'); return; }
  try {
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  } catch {
    res.writeHead(404); res.end('not found');
  }
});

// ── 저장 ──
const DATA_DIR = process.env.DATA_DIR || join(ROOT, 'data');
// 저장소: DATABASE_URL(Postgres)이 있으면 거기에, 없으면 data 폴더 파일에
const store = await openStore({ dataDir: DATA_DIR, databaseUrl: process.env.DATABASE_URL });
const { saves, accounts } = await store.load();
console.log(`저장소: ${store.kind} · 캐릭터 ${Object.keys(saves).length} · 계정 ${Object.keys(accounts.users).length}`);
const byRid = new Map(Object.values(saves).map(s => [s.rid, s]));
// 계정: 아이디·비밀번호(scrypt 해시), 로그인 세션, 계정마다 캐릭터 3칸
let dirty = false, writing = false;
async function flush() {
  if (!dirty || writing) return;
  dirty = false; writing = true;
  try { await store.save(saves, accounts); } catch (e) { console.error('save failed', e.message); dirty = true; }
  writing = false;
}
setInterval(flush, 3000);
const markDirty = () => { dirty = true; };

const MAX_CHARS = 3, SESSION_DAYS = 30;
const userKey = name => String(name).normalize('NFC').toLowerCase();
const sha = t => createHash('sha256').update(t).digest('hex');
const hashPass = (pass, salt) => new Promise((ok, bad) => scrypt(pass, Buffer.from(salt, 'hex'), 64, (e, k) => (e ? bad(e) : ok(k.toString('hex')))));
const ownedTokens = () => new Set(Object.values(accounts.users).flatMap(u => u.chars));
function newSession(key) {
  const sid = randomBytes(24).toString('hex');
  accounts.sessions[sha(sid)] = { user: key, exp: Date.now() + SESSION_DAYS * 86400000 };
  markDirty();
  return sid;
}
function charsView(user) {
  return user.chars.map(t => saves[t]).filter(Boolean).map(sv => ({
    rid: sv.rid, profile: sv.profile, level: sv.level, gold: sv.gold, ch: sv.quests?.main ?? 0, spec: sv.spec || null,
  }));
}
// 로그인 실패가 많은 곳은 잠깐 막는다
const failures = new Map();
const blockedIp = ip => { const f = failures.get(ip); return f && f.n >= 8 && f.until > Date.now(); };
const failIp = ip => { const f = failures.get(ip) || { n: 0, until: 0 }; if (f.until < Date.now()) f.n = 0; f.n++; f.until = Date.now() + 10 * 60000; failures.set(ip, f); };
setInterval(() => { const now = Date.now(); for (const [ip, f] of failures) if (f.until < now) failures.delete(ip); for (const [k, v] of Object.entries(accounts.sessions)) if (v.exp < now) { delete accounts.sessions[k]; markDirty(); } }, 60000);

function newSave(token) {
  const s = {
    rid: randomBytes(5).toString('hex'), profile: null, level: 1, exp: 0, gold: 20, inv: {},
    furn: { ...STARTER_FURN }, room: { seq: STARTER_ROOM.length, items: STARTER_ROOM.map((it, i) => ({ uid: i + 1, ...it })) },
    gear: [], equip: {}, gseq: 0, buffs: {}, recipes: [],
  };
  saves[token] = s; byRid.set(s.rid, s); markDirty();
  return s;
}

// ALLOWED_ORIGINS(쉼표 구분)를 정하면 그 사이트에서 연 화면만 접속할 수 있다. 예: https://magic-academy.vercel.app
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim().replace(/\/+$/, '')).filter(Boolean);
const wss = new WebSocketServer({
  server, path: '/ws', maxPayload: 4096,
  verifyClient: ({ origin, req }) => {
    if (!ALLOWED_ORIGINS.length) return true;
    const self = `https://${req.headers.host}`;
    return origin === self || origin === self.replace('https:', 'http:') || ALLOWED_ORIGINS.includes(origin);
  },
});
const MAX_PLAYERS = Number(process.env.MAX_PLAYERS) || 60;
// 호스팅 프록시는 조용한 연결을 끊으므로 25초마다 ping, 응답 없는 연결은 정리한다
setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.alive === false) { ws.terminate(); continue; }
    ws.alive = false; ws.ping();
  }
}, 25000);
const players = new Map();
let nextId = 1;
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// ── 숲 상태 ──
const world = {};
for (const [id, m] of Object.entries(MAPS)) {
  if (id === 'room') continue;
  world[id] = {
    effects: [], summons: [],
    nodes: (m.nodes || []).map((n, i) => ({ id: i, kind: n.kind, x: n.x, y: n.y, alive: true, respawnAt: 0 })),
    monsters: (m.monsters || []).map((sp, i) => spawnMonster(id, { id: i, kind: sp.kind, zone: sp.zone, lv: sp.lv || 1 })),
  };
}
function randomSpot(mapId, a) {
  for (let i = 0; i < 50; i++) {
    const x = rand(a.x1, a.x2), y = rand(a.y1, a.y2);
    if (!blockedOn(mapId, x, y, 8)) return { x, y };
  }
  return { x: (a.x1 + a.x2) / 2, y: (a.y1 + a.y2) / 2 };
}
// 지역 레벨에 따라 몬스터가 세진다
function monHp(def, lv) { return Math.round(def.hp * (1 + 0.5 * (lv - 1))); }
function monDmg(def, lv) { return def.dmg + (lv - 1); }
function monExp(def, lv) { return Math.round(def.exp * (1 + 0.45 * (lv - 1))); }
function monGold(def, lv) { return [Math.round(def.gold[0] * (1 + 0.3 * (lv - 1))), Math.round(def.gold[1] * (1 + 0.3 * (lv - 1)))]; }
function spawnMonster(mapId, m) {
  const def = MONSTERS[m.kind];
  return Object.assign(m, randomSpot(mapId, m.zone), {
    phasesDone: null, hitters: null, poison: null, slowUntil: 0, stunUntil: 0,
    hp: monHp(def, m.lv), maxHp: monHp(def, m.lv), alive: true, respawnAt: 0, target: null,
    vx: 0, vy: 0, nextThink: Date.now() + rand(500, 2000), nextHit: 0, moving: false,
  });
}

// ── 플레이어 ──
const pick = (v, list, def) => (list.includes(v) ? v : def);
function cleanProfile(p = {}) {
  const name = String(p.name ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 12) || '신입생';
  return {
    name,
    dept: pick(p.dept, Object.keys(DEPT), 'magic'),
    style: pick(p.style, Object.keys(STYLES), 'long'),
    hair: pick(p.hair, Object.values(HAIR), HAIR.indigo),
    eye: pick(p.eye, Object.values(EYE), EYE.violet),
    skin: pick(p.skin, Object.keys(SKIN), 'fair'),
    ears: pick(p.ears, ['human', 'elf'], 'human'),
  };
}
function send(ws, msg) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); }
function toMap(mapId, msg, except) {
  const s = JSON.stringify(msg);
  for (const p of players.values()) if (p.map === mapId && p !== except && p.ws.readyState === 1) p.ws.send(s);
}
function toAll(msg) {
  const s = JSON.stringify(msg);
  for (const p of players.values()) if (p.ws.readyState === 1) p.ws.send(s);
}
const pub = p => ({ id: p.id, x: p.x, y: p.y, moving: p.moving, profile: p.profile });
const rankOf = (p, id) => p.save.skills?.[id] || 0;
const styleOf = p => STYLE[p.profile.dept] || STYLE.magic;
function recalc(p) {
  const st = styleOf(p), lv = p.save.level;
  const sv = p.save; sv.gear ||= []; sv.equip ||= {}; sv.buffs ||= {}; sv.recipes ||= []; sv.gseq ||= 0;
  p.eq = equipTotals(sv);
  p.maxHp = Math.round((30 + (lv - 1) * 5) * st.hp * (1 + 0.1 * rankOf(p, 't_plating')) + (p.eq.hp || 0));
  p.maxMp = Math.round((20 + (lv - 1) * 4) * st.mp + (p.eq.mp || 0));
  p.hp = Math.min(p.hp ?? p.maxHp, p.maxHp); p.mp = Math.min(p.mp ?? p.maxMp, p.maxMp);
}
const buffOn = (p, b) => (p.save.buffs?.[b] || 0) > Date.now();
const atkOf = p => (2 + p.save.level * 1.15 + (p.eq?.atk || 0)) * (p.overloadUntil > Date.now() ? 1.3 : 1) * (buffOn(p, 'str') ? 1.25 : 1);
const stats = p => {
  const s = p.save;
  const now = Date.now();
  return {
    t: 'stats', hp: Math.ceil(p.hp), maxHp: p.maxHp, mp: Math.floor(p.mp), maxMp: p.maxMp, level: s.level, exp: s.exp, next: expToNext(s.level), gold: s.gold, inv: s.inv, furn: s.furn, rid: s.rid,
    skills: s.skills || {}, spec: s.spec || null, points: skillPoints(s.level) - spentPoints(s.skills), atk: Math.round(atkOf(p) * 10) / 10,
    cds: Object.fromEntries(Object.entries(p.cds || {}).filter(([, t]) => t > now).map(([k, t]) => [k, t - now])),
    shield: p.shield && p.shield.until > now ? Math.round(p.shield.amt) : 0,
    gear: s.gear || [], equip: s.equip || {}, eq: p.eq || {}, recipes: s.recipes || [],
    buffs: Object.fromEntries(Object.entries(s.buffs || {}).filter(([, t]) => t > now).map(([k, t]) => [k, t - now])),
  };
};
const maxHpOf = level => 30 + (level - 1) * 5;

function roomInfo(mapId) {
  const owner = byRid.get(mapId.slice(5));
  return owner ? { rid: owner.rid, owner: owner.profile?.name ?? '?', dept: owner.profile?.dept ?? 'magic', items: owner.room.items } : null;
}
function snapshot(p) {
  const w = world[p.map];
  const room = p.map.startsWith('room:') ? roomInfo(p.map) : null;
  return {
    t: 'map', map: p.map, me: { x: p.x, y: p.y }, room,
    players: [...players.values()].filter(o => o.map === p.map).map(pub),
    nodes: w ? w.nodes.map(n => ({ id: n.id, kind: n.kind, x: n.x, y: n.y, alive: n.alive })) : [],
    monsters: w ? w.monsters.map(m => ({ id: m.id, kind: m.kind, lv: m.lv, x: m.x, y: m.y, hp: m.hp, maxHp: m.maxHp, alive: m.alive })) : [],
    summons: w ? w.summons.map(pubSummon) : [],
    clouds: w ? w.effects.filter(e => e.kind === 'cloud').map(e => ({ x: e.x, y: e.y, r: e.r, left: e.until - Date.now() })) : [],
  };
}
function moveTo(p, mapId, at) {
  if (p.map) dropSummons(p);
  if (p.map) toMap(p.map, { t: 'leave', id: p.id }, p);
  p.map = mapId; p.x = at.x; p.y = at.y; p.moving = false; p.gathering = null;
  if (mapDef(mapId).safe) p.hp = p.maxHp;
  send(p.ws, snapshot(p));
  sync(p);
  toMap(mapId, { t: 'join', player: pub(p) }, p);
}
function dropSummons(p) {
  const w = world[p.map];
  if (!w || !w.summons.some(s => s.owner === p.id)) return;
  w.summons = w.summons.filter(s => s.owner !== p.id);
  toMap(p.map, { t: 'summons', list: w.summons.map(pubSummon) });
}
function give(p, drops) {
  const got = [];
  for (const [item, min, max, chance] of drops) {
    if (Math.random() > chance) continue;
    const n = randi(min, max);
    p.save.inv[item] = (p.save.inv[item] || 0) + n;
    got.push([item, n]);
  }
  markDirty();
  return got;
}
// ═════════ 전투 ═════════
const monstersNear = (mapId, x, y, r) => (world[mapId]?.monsters || []).filter(m => m.alive && Math.hypot(m.x - x, m.y - y) <= r);
// 이야기 중에만 잠깐 나오는 몬스터 (다시 생기지 않는다)
function spawnTemp(mapId, kind, lv, x, y, targetId) {
  const w = world[mapId], def = MONSTERS[kind];
  let mon = w.monsters.find(m => m.temp && !m.alive);
  if (!mon) { mon = { id: w.monsters.length, temp: true }; w.monsters.push(mon); }
  for (let i = 0; i < 12 && blockedOn(mapId, x, y, 8); i++) { x += rand(-20, 20); y += rand(-14, 14); }
  Object.assign(mon, {
    kind, lv, x, y, zone: { x1: x - 140, x2: x + 140, y1: y - 100, y2: y + 100 }, hp: monHp(def, lv), maxHp: monHp(def, lv),
    alive: true, respawnAt: Infinity, target: targetId, vx: 0, vy: 0, nextThink: Date.now() + 800, nextHit: Date.now() + 900, moving: false,
    poison: null, slowUntil: 0, stunUntil: 0, hitters: null, phasesDone: null,
  });
  toMap(mapId, { t: 'spawn', monster: { id: mon.id, kind, lv, x: mon.x, y: mon.y, hp: mon.hp, maxHp: mon.maxHp, alive: true } });
  return mon;
}
function vanish(mapId, mon) { if (!mon.alive) return; mon.alive = false; mon.respawnAt = Infinity; toMap(mapId, { t: 'kill', id: mon.id, by: null }); }
// 보스가 일정 체력 아래로 떨어지면 말을 하고 부하를 부르거나, 선택에 따라 도움을 받는다
function bossPhases(p, mon, now) {
  const def = MONSTERS[mon.kind];
  if (!def.phases || !mon.alive) return;
  mon.phasesDone ||= new Set();
  def.phases.forEach((ph, i) => {
    if (mon.phasesDone.has(i) || mon.hp / mon.maxHp > ph.at) return;
    mon.phasesDone.add(i);
    if (ph.flag) {
      const fighters = [...(mon.hitters || [])].map(id => players.get(id)).filter(o => o && o.map === p.map);
      if (!fighters.some(o => o.save.quests?.flags?.[ph.flag] === ph.val)) return;
    }
    toMap(p.map, { t: 'bossSay', id: mon.id, who: ph.who || null, text: ph.say });
    if (ph.stun) { mon.stunUntil = now + ph.stun; mon.vx = mon.vy = 0; }
    if (ph.summon) { const [kind, n, lv] = ph.summon; for (let k = 0; k < n; k++) { const a = rand(0, Math.PI * 2); spawnTemp(p.map, kind, lv, mon.x + Math.cos(a) * 40, mon.y + Math.sin(a) * 26, p.id); } }
  });
}
function hitMonster(p, mon, base, element, now, opt = {}) {
  if (!mon?.alive) return;
  const def = MONSTERS[mon.kind];
  let mult = elemMult(element, def.element);
  const weak = mult > 1, resist = mult < 1;
  if (weak) mult += 0.15 * rankOf(p, 'm_attune');
  if (element && element !== 'arcane') mult *= 1 + ((p.eq?.[element] || 0) + (p.eq?.allel || 0)) / 100;
  const crit = !opt.dot && Math.random() * 100 < (p.eq?.crit || 0) + 3;
  const dmg = Math.max(1, Math.round(base * mult * (crit ? 1.6 : 1) * (0.9 + Math.random() * 0.2)));
  mon.hp -= dmg;
  mon.target = p.id;
  (mon.hitters ??= new Set()).add(p.id);
  if (opt.slow) mon.slowUntil = now + opt.slow;
  if (opt.stun) mon.stunUntil = now + opt.stun;
  if (opt.poison) mon.poison = { until: now + opt.poison, dps: opt.poisonDps, owner: p.id, next: now + 500 };
  toMap(p.map, { t: 'hit', id: mon.id, dmg, el: element || null, weak, resist, dot: !!opt.dot, crit });
  if (mon.hp <= 0) killMonster(p, mon, now); else bossPhases(p, mon, now);
}
// 장비 떨어뜨리기: 보통 5%, 도깨비불 7%, 보스는 반드시 (희귀 이상). 행운의 물약이면 더 잘 나온다.
function dropGear(p, mon, def) {
  const luck = buffOn(p, 'luck');
  const chance = def.boss ? 1 : (mon.kind === 'shade' ? 0.07 : 0.05) * (luck ? 1.6 : 1);
  if (Math.random() > chance) return;
  const sv = p.save;
  if (sv.gear.length >= GEAR_MAX) { send(p.ws, { t: 'system', text: '장비 가방이 가득 차서 장비를 줍지 못했어요. (최대 30개)' }); return; }
  const it = { uid: ++sv.gseq, ...rollGear(mon.lv + randi(0, 1), Math.random, { boss: def.boss, luck }) };
  sv.gear.push(it); markDirty();
  send(p.ws, { t: 'gearDrop', item: it });
}
function killMonster(me, mon, now) {
  const def = MONSTERS[mon.kind];
  mon.alive = false; mon.hp = 0; mon.respawnAt = mon.temp ? Infinity : now + def.respawn * 1000; mon.target = null; mon.poison = null;
  toMap(me.map, { t: 'kill', id: mon.id, by: me.id });
  // 보스는 같이 싸운 학생 모두가 보상과 과제 진행을 받는다
  const who = def.boss ? [...(mon.hitters || [])].map(id => players.get(id)).filter(o => o && o.map === me.map) : [me];
  if (!who.includes(me)) who.push(me);
  mon.hitters = null;
  for (const p of who) {
    const [g0, g1] = monGold(def, mon.lv), exp = monExp(def, mon.lv);
    const gold = randi(g0, g1);
    p.save.gold += gold;
    const got = give(p, def.drops);
    addExp(p, exp);
    send(p.ws, { t: 'loot', items: got, gold, exp, from: def.name });
    dropGear(p, mon, def);
    questEvent(p, 'kill', mon.kind);
    sync(p);
  }
  if (def.boss) toMap(me.map, { t: 'system', text: `${def.name}을(를) 물리쳤어요! (${who.map(p => p.profile.name).join(', ')})` });
}
const poisonDpsOf = (p, base) => base * (1 + 0.25 * rankOf(p, 'a_virulent'));
const volatile = p => 1 + 0.15 * rankOf(p, 'a_volatile');
// 기본 공격: 학부마다 다르다 (마력탄 / 플라스크 / 건틀릿)
function attack(me, mon, now) {
  const st = styleOf(me);
  if (!mon || !mon.alive || now < me.nextAttack || dist(me, mon) > st.range) return false;
  me.nextAttack = now + st.cd / (me.overloadUntil > now ? 1.5 : 1);
  const base = atkOf(me) * st.mult * (1 + 0.08 * rankOf(me, 'm_flow'));
  toMap(me.map, { t: 'shot', from: me.id, kind: st.kind, to: mon.id, el: st.element });
  if (st.kind === 'flask') {
    for (const m of monstersNear(me.map, mon.x, mon.y, st.splash * volatile(me)))
      hitMonster(me, m, base * (m === mon ? 1 : 0.6), st.element, now, { poison: 2500, poisonDps: poisonDpsOf(me, atkOf(me) * st.poison) });
  } else hitMonster(me, mon, base, st.element, now);
  return true;
}
function nearestMonster(p, range, near = p) {
  return monstersNear(p.map, near.x, near.y, range).sort((a, b) => dist(near, a) - dist(near, b))[0] || null;
}
// 스킬 쓰기
function cast(p, id, targetId, now) {
  const sk = SKILLS[id], rank = rankOf(p, id);
  if (!sk || sk.type !== 'active' || !rank || sk.dept !== p.profile.dept) return false;
  if ((p.cds[id] || 0) > now) return false;
  if (p.mp < sk.mp) { send(p.ws, { t: 'system', text: '마나가 모자라요.' }); return false; }
  if (mapDef(p.map).safe && sk.target !== 'self') return false;
  let tgt = null;
  if (sk.target === 'enemy') {
    tgt = world[p.map]?.monsters[targetId | 0];
    if (!tgt?.alive || dist(p, tgt) > sk.range) tgt = nearestMonster(p, sk.range);
    if (!tgt) { send(p.ws, { t: 'system', text: '닿는 곳에 적이 없어요.' }); return false; }
  }
  p.mp -= sk.mp; p.cds[id] = now + sk.cd;
  const atk = atkOf(p), rm = rankMult(rank), el = sk.element;
  const fx = { t: 'cast', id: p.id, skill: id, el, x: p.x, y: p.y };
  const aoe = (x, y, r, mult, opt) => { for (const m of monstersNear(p.map, x, y, r)) hitMonster(p, m, atk * mult * rm, el, now, opt); };
  switch (id) {
    case 'm_fireball': case 'm_meteor': case 'a_bomb':
      { const r = sk.r * (id === 'a_bomb' ? volatile(p) : 1), mult = sk.mult * (id === 'a_bomb' ? 1 + 0.1 * rankOf(p, 'a_volatile') : 1);
        aoe(tgt.x, tgt.y, r, mult); Object.assign(fx, { tx: tgt.x, ty: tgt.y, r }); } break;
    case 'm_frost':
      hitMonster(p, tgt, atk * sk.mult * rm, el, now, { slow: sk.slow }); Object.assign(fx, { tx: tgt.x, ty: tgt.y }); break;
    case 'm_chain': {
      const hits = [tgt]; let cur = tgt;
      for (let i = 1; i < sk.chain + rank - 1; i++) {
        const nx = monstersNear(p.map, cur.x, cur.y, 64).filter(m => !hits.includes(m)).sort((a, b) => dist(cur, a) - dist(cur, b))[0];
        if (!nx) break; hits.push(nx); cur = nx;
      }
      hits.forEach((m, i) => hitMonster(p, m, atk * sk.mult * rm * Math.pow(0.88, i), el, now));
      fx.path = hits.map(m => [Math.round(m.x), Math.round(m.y)]); break;
    }
    case 'm_missiles': {
      const ms = monstersNear(p.map, p.x, p.y, sk.range).sort((a, b) => dist(p, a) - dist(p, b));
      const n = sk.count + rank - 1, tos = [];
      for (let i = 0; i < n; i++) { const m = ms[i % ms.length]; tos.push(m.id); hitMonster(p, m, atk * sk.mult * rm, el, now); }
      fx.tos = tos; break;
    }
    case 'm_barrier':
      p.shield = { amt: 12 + 6 * rank + p.save.level * 2, until: now + 8000 }; break;
    case 'a_acid': {
      const r = sk.r * volatile(p);
      aoe(tgt.x, tgt.y, r, sk.mult, { poison: sk.poison + 1000 * rankOf(p, 'a_virulent'), poisonDps: poisonDpsOf(p, atk * 0.35 * rm) });
      Object.assign(fx, { tx: tgt.x, ty: tgt.y, r }); break;
    }
    case 'a_heal': {
      const amt = sk.heal + 0.05 * (rank - 1);
      const healed = [];
      for (const o of players.values()) if (o.map === p.map && dist(o, p) <= sk.r) { const before = o.hp; o.hp = Math.min(o.maxHp, o.hp + o.maxHp * amt); healed.push(o.id); toMap(p.map, { t: 'fx', kind: 'heal', id: o.id, amount: Math.round(o.hp - before) }); if (o !== p) sync(o); }
      fx.r = sk.r; break;
    }
    case 'a_cloud': {
      const w = world[p.map];
      w.effects.push({ kind: 'cloud', owner: p.id, x: tgt.x, y: tgt.y, r: sk.r * volatile(p), until: now + sk.dur, next: now, dmg: atk * sk.mult * rm * (1 + 0.25 * rankOf(p, 'a_virulent')) });
      Object.assign(fx, { tx: tgt.x, ty: tgt.y, r: sk.r * volatile(p), dur: sk.dur }); break;
    }
    case 'a_plague': {
      const poisoned = monstersNear(p.map, p.x, p.y, sk.r).filter(m => m.poison && m.poison.until > now);
      for (const m of poisoned) {
        for (const o of monstersNear(p.map, m.x, m.y, 30)) o.poison = { until: now + 3000, dps: poisonDpsOf(p, atk * 0.35 * rm), owner: p.id, next: now + 500 };
        hitMonster(p, m, atk * sk.mult * rm, el, now);
      }
      fx.path = poisoned.map(m => [Math.round(m.x), Math.round(m.y)]); fx.r = sk.r; break;
    }
    case 'a_cluster': {
      const r = sk.r * volatile(p), pts = [];
      for (let i = 0; i < sk.count; i++) { const a = i / sk.count * Math.PI * 2 + Math.random(); const x = tgt.x + Math.cos(a) * 18, y = tgt.y + Math.sin(a) * 12; pts.push([Math.round(x), Math.round(y)]); aoe(x, y, r, sk.mult); }
      Object.assign(fx, { path: pts, r }); break;
    }
    case 't_dash': {
      const d = dist(p, tgt), stop = Math.max(0, d - 16), ux = (tgt.x - p.x) / (d || 1), uy = (tgt.y - p.y) / (d || 1);
      const sx = p.x, sy = p.y;
      for (let k = 0; k < stop; k += 2) { if (blockedOn(p.map, p.x + ux * 2, p.y + uy * 2)) break; p.x += ux * 2; p.y += uy * 2; }
      for (const m of monstersNear(p.map, (sx + p.x) / 2, (sy + p.y) / 2, stop / 2 + 20)) {
        const t = Math.max(0, Math.min(1, ((m.x - sx) * ux + (m.y - sy) * uy) / (stop || 1)));
        if (Math.hypot(m.x - (sx + ux * stop * t), m.y - (sy + uy * stop * t)) <= 22) hitMonster(p, m, atk * sk.mult * rm, el, now);
      }
      Object.assign(fx, { x: sx, y: sy, tx: p.x, ty: p.y }); break;
    }
    case 't_turret': {
      const w = world[p.map], up = rankOf(p, 't_upgrade');
      const mine = w.summons.filter(s => s.owner === p.id);
      if (mine.length >= (up >= 3 ? 2 : 1)) w.summons.splice(w.summons.indexOf(mine[0]), 1);
      const sm = { id: ++summonSeq, owner: p.id, x: Math.round(p.x + 14), y: Math.round(p.y + 2), until: now + sk.dur + 3000 * up, next: now + 400, dmg: atk * sk.mult * rm * (1 + 0.25 * up) };
      w.summons.push(sm);
      toMap(p.map, { t: 'summons', list: w.summons.map(pubSummon) }); break;
    }
    case 't_slam':
      aoe(p.x, p.y, sk.r, sk.mult, { stun: sk.stun }); fx.r = sk.r; break;
    case 't_overload': p.overloadUntil = now + sk.dur; break;
    case 't_drone': p.droneUntil = now + sk.dur; p.droneNext = now + 1000; break;
    case 't_railgun': {
      const d = dist(p, tgt) || 1, ux = (tgt.x - p.x) / d, uy = (tgt.y - p.y) / d, L = sk.range;
      for (const m of monstersNear(p.map, p.x, p.y, L + 10)) {
        const t = (m.x - p.x) * ux + (m.y - p.y) * uy;
        if (t >= 0 && t <= L && Math.abs((m.x - p.x) * uy - (m.y - p.y) * ux) <= 12) hitMonster(p, m, atk * sk.mult * rm, el, now);
      }
      Object.assign(fx, { tx: p.x + ux * L, ty: p.y + uy * L }); break;
    }
  }
  toMap(p.map, fx);
  sync(p);
  return true;
}
let summonSeq = 0;
const pubSummon = s => ({ id: s.id, owner: s.owner, x: s.x, y: s.y, left: s.until - Date.now() });
// 몬스터가 학생을 때릴 때: 장갑, 보호막
function hurtPlayer(tgt, dmg, now) {
  const armor = Math.min(0.6, (styleOf(tgt).armor || 0) + 0.08 * rankOf(tgt, 't_plating') + (tgt.eq?.armor || 0) / 100 + (buffOn(tgt, 'guard') ? 0.15 : 0));
  let d = Math.max(1, Math.round(dmg * (1 - armor)));
  if (tgt.shield && tgt.shield.until > now && tgt.shield.amt > 0) { const ab = Math.min(tgt.shield.amt, d); tgt.shield.amt -= ab; d -= ab; }
  tgt.hp -= d;
  return d;
}

// ── 장비: 입기, 벗기, 강화, 팔기 ──
function gearAction(p, m) {
  const sv = p.save;
  if (m.t === 'unequip') { if (SLOTS[m.slot]) { delete sv.equip[m.slot]; markDirty(); recalc(p); sync(p); } return; }
  const it = sv.gear.find(g => g.uid === (m.uid | 0));
  if (!it) return;
  if (m.t === 'equip') { sv.equip[it.slot] = it.uid; markDirty(); recalc(p); sync(p); return; }
  if (m.t === 'sellGear') {
    if (Object.values(sv.equip).includes(it.uid)) { send(p.ws, { t: 'system', text: '입고 있는 장비는 팔 수 없어요.' }); return; }
    const price = gearPrice(it);
    sv.gear = sv.gear.filter(g => g !== it); sv.gold += price; markDirty();
    send(p.ws, { t: 'system', text: `${gearName(it, p.profile.dept)}을(를) ${price} G에 팔았어요.` }); sync(p); return;
  }
  if (m.t === 'enhance') {
    if (it.plus >= PLUS_MAX) return;
    const cost = enhanceCost(it);
    for (const [k, n] of Object.entries(cost)) if ((k === 'gold' ? sv.gold : sv.inv[k] || 0) < n) { send(p.ws, { t: 'system', text: '강화 재료가 모자라요.' }); return; }
    for (const [k, n] of Object.entries(cost)) { if (k === 'gold') sv.gold -= n; else sv.inv[k] -= n; }
    const ok = Math.random() < ENHANCE_CHANCE[it.plus];
    if (ok) it.plus++;
    markDirty(); recalc(p);
    send(p.ws, { t: 'enhanced', ok, uid: it.uid, plus: it.plus });
    sync(p);
  }
}
// ── 연금 가마솥 (기숙사 공용실) ──
const CAULDRON = { map: 'dorm', x: 45, y: 150 };
function brew(p, m) {
  const sv = p.save;
  if (p.map !== CAULDRON.map || Math.hypot(p.x - CAULDRON.x, p.y - CAULDRON.y) > 44) { send(p.ws, { t: 'system', text: '기숙사 공용실의 가마솥 곁에서 끓일 수 있어요.' }); return; }
  const items = Array.isArray(m.items) ? m.items.map(String).slice(0, 3) : [];
  const n = Math.max(1, Math.min(10, m.n | 0));
  if (!items.length || items.some(k => !ITEMS[k])) return;
  const need = {};
  items.forEach(k => { need[k] = (need[k] || 0) + n; });
  for (const [k, c] of Object.entries(need)) if ((sv.inv[k] || 0) < c) { send(p.ws, { t: 'system', text: `${ITEMS[k].name}이(가) 모자라요.` }); return; }
  for (const [k, c] of Object.entries(need)) sv.inv[k] -= c;
  const r = matchRecipe(items), out = {};
  if (r) {
    for (const [k, c] of Object.entries(r.out)) out[k] = c * n;
    if (p.profile.dept === 'alchemy') { const first = Object.keys(r.out)[0]; for (let i = 0; i < n; i++) if (Math.random() < 0.3) out[first]++; }
  } else out.sludge = n;
  for (const [k, c] of Object.entries(out)) sv.inv[k] = (sv.inv[k] || 0) + c;
  const discovered = !!r && !sv.recipes.includes(r.id);
  if (discovered) sv.recipes.push(r.id);
  addExp(p, r ? 3 * n : 1);
  markDirty();
  send(p.ws, { t: 'brewed', ok: !!r, recipe: r?.id || null, out, n, discovered });
  sync(p);
}
// ── 낚시 ──
function waterNear(mapId, x, y) {
  const mm = MAPS[mapId];
  if (!mm?.tiles) return null;
  let best = null;
  for (let dy = -28; dy <= 28; dy += 4) for (let dx = -28; dx <= 28; dx += 4) {
    const tx = Math.floor((x + dx) / 16), ty = Math.floor((y + dy) / 16);
    if (tx < 0 || ty < 0 || tx >= mm.tw || ty >= mm.th || mm.tiles[ty * mm.tw + tx] !== TILE.WATER) continue;
    const d = Math.hypot(dx, dy);
    if (!best || d < best.d) best = { d, x: x + dx, y: y + dy };
  }
  return best;
}
function fishing(p, m, now) {
  const F = p.fishing;
  if (m.t === 'fishCancel') { p.fishing = null; return; }
  if (m.t === 'fish') {
    if (F || p.auto) return;
    const w = waterNear(p.map, p.x, p.y);
    if (!w) { send(p.ws, { t: 'system', text: '물가에 서야 낚시를 할 수 있어요.' }); return; }
    const zone = p.map === 'forest' ? zoneAt(MAPS.forest, p.x, p.y)?.id : null;
    const fish = pickFish(Math.random, { where: p.map === 'campus' ? 'campus' : zone === 'river' ? 'river' : 'forest', night: isNight(now), luck: buffOn(p, 'luck') });
    const wait = rand(1800, 5200);
    p.fishing = { fish, x: p.x, y: p.y, biteAt: now + wait, stage: 'wait' };
    send(p.ws, { t: 'fishCast', bite: Math.round(wait), bx: Math.round(w.x), by: Math.round(w.y) });
    return;
  }
  if (!F) return;
  if (m.t === 'fishHook') {
    if (F.stage !== 'wait') return;
    if (now < F.biteAt - 150) { p.fishing = null; send(p.ws, { t: 'fishOver', why: 'early' }); return; }
    if (now > F.biteAt + 1400) { p.fishing = null; send(p.ws, { t: 'fishOver', why: 'late' }); return; }
    F.stage = 'fight'; F.fightAt = now;
    send(p.ws, { t: 'fishFight', diff: F.fish.diff });
    return;
  }
  if (m.t === 'fishEnd') {
    p.fishing = null;
    if (F.stage !== 'fight' || !m.ok || now - F.fightAt < 1500 || now - F.fightAt > 40000) { send(p.ws, { t: 'fishOver', why: 'lost' }); return; }
    const id = F.fish.id;
    p.save.inv[id] = (p.save.inv[id] || 0) + 1;
    addExp(p, 2 + F.fish.diff * 2); markDirty();
    send(p.ws, { t: 'fishCaught', item: id });
    sync(p);
  }
}

// ── 자동 사냥 (방치): 켠 자리 근처에서 서버가 대신 싸우고 채집한다 ──
const AUTO_RADIUS = 200, AUTO_SPEED = 72;
function startAuto(p) {
  p.auto = { ax: p.x, ay: p.y, target: null, black: new Map(), lastX: p.x, lastY: p.y, checkAt: Date.now() + 1500, potionAt: 0 };
  p.gathering = null;
  send(p.ws, { t: 'auto', on: true });
}
function stopAuto(p, why) {
  if (!p.auto) return;
  p.auto = null; p.moving = false;
  send(p.ws, { t: 'auto', on: false, why });
}
function autoStep(p, now) {
  const A = p.auto, w = world[p.map];
  if (!w) return stopAuto(p);
  // 체력이 낮으면 물약
  if (p.hp < p.maxHp * 0.4 && now > A.potionAt) {
    const item = p.save.inv.potion > 0 ? 'potion' : p.save.inv.bigPotion > 0 ? 'bigPotion' : null;
    if (item) {
      A.potionAt = now + 1500;
      p.save.inv[item]--; const before = p.hp; p.hp = Math.min(p.maxHp, p.hp + ITEMS[item].heal); markDirty();
      toMap(p.map, { t: 'fx', kind: 'heal', id: p.id, amount: p.hp - before }); sync(p);
    }
  }
  if (p.gathering) { p.moving = false; return; }
  for (const [k, until] of A.black) if (until < now) A.black.delete(k);
  const near = o => Math.hypot(o.x - A.ax, o.y - A.ay) <= AUTO_RADIUS;
  let t = A.target;
  if (t && (!t.ref.alive || !near(t.ref) || A.black.has(t.key))) t = A.target = null;
  if (!t) {
    const mons = w.monsters.filter(m => m.alive && near(m) && !A.black.has('m' + m.id)).sort((a, b) => dist(p, a) - dist(p, b));
    const nodes = w.nodes.filter(n => n.alive && near(n) && !A.black.has('n' + n.id)).sort((a, b) => dist(p, a) - dist(p, b));
    if (mons[0]) t = { kind: 'mon', ref: mons[0], key: 'm' + mons[0].id };
    else if (nodes[0]) t = { kind: 'node', ref: nodes[0], key: 'n' + nodes[0].id };
    A.target = t;
    if (t) A.checkAt = now + 2000;
  }
  const goal = t ? { x: t.ref.x, y: t.ref.y + (t.kind === 'node' ? 8 : 0) } : { x: A.ax, y: A.ay };
  const reach = t ? (t.kind === 'mon' ? styleOf(p).range * 0.75 : GATHER_RANGE - 6) : 12;
  const d = Math.hypot(goal.x - p.x, goal.y - p.y);
  if (d > reach) {
    const step = AUTO_SPEED * DT, vx = (goal.x - p.x) / d * step, vy = (goal.y - p.y) / d * step;
    let moved = false;
    if (!blockedOn(p.map, p.x + vx, p.y)) { p.x += vx; moved = true; }
    if (!blockedOn(p.map, p.x, p.y + vy)) { p.y += vy; moved = true; }
    p.moving = moved;
    // 막혀서 못 가면 그 대상은 잠시 건너뛴다
    if (now > A.checkAt) {
      if (t && Math.hypot(p.x - A.lastX, p.y - A.lastY) < 6) { A.black.set(t.key, now + 8000); A.target = null; }
      A.lastX = p.x; A.lastY = p.y; A.checkAt = now + 1500;
    }
    return;
  }
  p.moving = false;
  if (!t) return;
  if (t.kind === 'mon') { autoSkill(p, t.ref, now) || attack(p, t.ref, now); }
  else if (dist(p, t.ref) <= GATHER_RANGE + 4) {
    p.gathering = { node: t.ref, until: now + GATHER_MS };
    toMap(p.map, { t: 'fx', kind: 'gather', id: p.id, node: t.ref.id, ms: GATHER_MS });
    A.target = null;
  }
}

// 자동 사냥 중 스킬: 체력이 낮으면 회복·보호, 아니면 가장 센 공격 스킬
function autoSkill(p, mon, now) {
  const ready = Object.keys(p.save.skills || {}).filter(id => SKILLS[id]?.type === 'active' && (p.cds[id] || 0) <= now && p.mp >= SKILLS[id].mp);
  if (!ready.length) return false;
  const low = p.hp < p.maxHp * 0.55;
  const pick = ready.find(id => low && ['a_heal', 't_drone', 'm_barrier'].includes(id))
    || ready.find(id => ['t_turret', 't_overload'].includes(id))
    || ready.filter(id => SKILLS[id].mult && (SKILLS[id].target === 'around' ? dist(p, mon) <= (SKILLS[id].r || 40) : dist(p, mon) <= (SKILLS[id].range || 0)))
      .sort((a, b) => SKILLS[b].mult - SKILLS[a].mult)[0];
  return pick ? cast(p, pick, mon.id, now) : false;
}

// ── 이야기: 동료 지키기 (그 자리 근처에서 정해진 시간 버티기) ──
function defendStep(p, now) {
  const q = p.save.quests, def = q && STORY[q.main], g = def?.goal;
  const active = g?.type === 'defend' && p.map === 'forest' && q.mainProg < 1;
  const D = p.defend;
  const stop = (state, text) => {
    for (const mon of D.mons) vanish(p.map === D.map ? p.map : D.map, mon);
    p.defend = null;
    send(p.ws, { t: 'defend', state });
    if (text) send(p.ws, { t: 'system', text });
  };
  if (!active) { if (D) stop('fail', '세라 곁을 떠났어요. 반딧불 강가로 돌아가서 다시 지켜 주세요.'); return; }
  const d = Math.hypot(p.x - g.at.x, p.y - g.at.y);
  if (!D) {
    if (d < 70) {
      p.defend = { map: p.map, until: now + g.secs * 1000, next: now + 1200, mons: [] };
      send(p.ws, { t: 'defend', state: 'start', secs: g.secs });
      toMap(p.map, { t: 'npcSay', npc: 'sera_river', text: '왔구나! 도깨비불이 몰려와. 조금만 버텨 줘!' });
    }
    return;
  }
  if (d > 170) { stop('fail', '세라와 너무 멀어졌어요. 다시 세라 곁으로 가 주세요.'); return; }
  if (now >= D.until) {
    stop('done');
    toMap(p.map, { t: 'npcSay', npc: 'sera_river', text: '끝났어… 살았다…' });
    questEvent(p, 'defend', g.id);
    return;
  }
  if (now >= D.next) {
    D.next = now + 9000;
    const n = D.mons.filter(m => m.alive).length < 4 ? 3 : 1;
    for (let k = 0; k < n; k++) { const a = rand(0, Math.PI * 2); D.mons.push(spawnTemp(p.map, g.kind, g.lv, g.at.x + Math.cos(a) * 90, g.at.y + Math.sin(a) * 60, p.id)); }
    if (D.mons.length > 3) toMap(p.map, { t: 'npcSay', npc: 'sera_river', text: ['또 온다!', '왼쪽! 아니 오른쪽!', '거의 다 됐어!'][Math.floor(rand(0, 3))] });
    D.mons = D.mons.filter(m => m.alive || m.respawnAt !== Infinity);
  }
}

// ── 방치 보상: 자동 사냥을 켠 채 나가면, 돌아왔을 때 그동안 잡은 만큼 받는다 ──
const IDLE_MAX_MIN = 8 * 60, IDLE_KILLS_PER_MIN = 0.5;
function idleReward(p) {
  const idle = p.save.idle;
  delete p.save.idle;
  if (!idle) return;
  const minutes = Math.min(IDLE_MAX_MIN, Math.floor((Date.now() - idle.since) / 60000));
  if (minutes < 1) return;
  const spawns = (MAPS[idle.map]?.monsters || []).filter(s => !MONSTERS[s.kind].boss && idle.x >= s.zone.x1 - 80 && idle.x <= s.zone.x2 + 80 && idle.y >= s.zone.y1 - 80 && idle.y <= s.zone.y2 + 80);
  if (!spawns.length) return;
  const kills = Math.floor(minutes * IDLE_KILLS_PER_MIN);
  if (kills < 1) return;
  let gold = 0, exp = 0;
  const items = {};
  for (let i = 0; i < kills; i++) {
    const sp = spawns[randi(0, spawns.length - 1)], def = MONSTERS[sp.kind];
    const [g0, g1] = monGold(def, sp.lv || 1);
    gold += randi(g0, g1); exp += monExp(def, sp.lv || 1);
    for (const [item, min, max, chance] of def.drops) if (Math.random() <= chance) items[item] = (items[item] || 0) + randi(min, max);
  }
  grant(p, { gold, exp, items });
  send(p.ws, { t: 'idle', minutes, kills, gold, exp, items, where: idle.zone || MAPS[idle.map].name });
  sync(p);
}

function addExp(p, n) {
  const s = p.save;
  s.exp += n;
  while (s.exp >= expToNext(s.level)) {
    s.exp -= expToNext(s.level); s.level++; recalc(p); p.hp = p.maxHp; p.mp = p.maxMp;
    toMap(p.map, { t: 'fx', kind: 'levelup', id: p.id });
    send(p.ws, { t: 'system', text: `레벨이 올랐어요! Lv.${s.level}` });
  }
  markDirty();
}
// ── 과제 ──
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function hashStr(str) { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const dailyDef = id => QUESTS_DAILY.find(x => x.id === id);
function questState(save) {
  save.quests ??= { main: 0, mainProg: 0, day: '', daily: {} };
  const q = save.quests, d = today();
  if (q.ver !== STORY_VERSION) { q.ver = STORY_VERSION; q.main = 0; q.mainProg = 0; q.flags = {}; q.found = []; q.seq = []; q.intro = false; markDirty(); }
  q.flags ||= {}; q.found ||= []; q.seq ||= [];
  if (q.day !== d) {
    // 하루에 3개: 학생마다, 날마다 다르게 고른다
    const pool = QUESTS_DAILY.map(x => x.id), picked = [];
    let h = hashStr(save.rid + d);
    while (picked.length < Math.min(DAILY_COUNT, pool.length)) {
      const id = pool[h % pool.length];
      if (!picked.includes(id)) picked.push(id);
      h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9) >>> 0;
    }
    q.day = d; q.daily = Object.fromEntries(picked.map(id => [id, { prog: 0, claimed: false }]));
    markDirty();
  }
  return q;
}
function goalProgress(save, goal, prog) {
  if (goal.type === 'deliver') {
    const need = Object.values(goal.items).reduce((a, b) => a + b, 0);
    const cur = Object.entries(goal.items).reduce((a, [k, n]) => a + Math.min(n, save.inv[k] || 0), 0);
    return { cur, n: need };
  }
  if (goal.type === 'room') return { cur: Math.min(goal.n, save.room.items.length), n: goal.n };
  if (goal.type === 'talk') return { cur: 1, n: 1 };
  if (goal.type === 'reach' || goal.type === 'inspect' || goal.type === 'defend') return { cur: Math.min(1, prog), n: 1 };
  if (goal.type === 'clues') return { cur: save.quests.found.length, n: goal.objs.length };
  if (goal.type === 'puzzle') return { cur: save.quests.seq.length, n: goal.order.length };
  return { cur: Math.min(goal.n, prog), n: goal.n };
}
function questsView(save) {
  const q = questState(save), md = STORY[q.main];
  return {
    t: 'quests', total: STORY.length,
    main: md ? {
      idx: q.main, title: md.title, desc: md.desc, reward: md.reward, ch: md.ch, chTitle: CHAPTERS[md.ch - 1],
      npc: md.npc || null, npcName: md.npc ? CAST[md.npc].name : null, place: md.npc ? NPC_PLACE[md.npc] : null,
      goal: { type: md.goal.type, obj: md.goal.obj, zone: md.goal.zone, objs: md.goal.objs || md.goal.order, at: md.goal.at, secs: md.goal.secs },
      with: md.with || [], barks: md.barks || {}, found: q.found, seq: q.seq, ...goalProgress(save, md.goal, q.mainProg),
    } : null,
    daily: Object.entries(q.daily).map(([id, st]) => {
      const d = dailyDef(id);
      return { id, title: d.title, desc: d.desc, reward: d.reward, claimed: st.claimed, ...goalProgress(save, d.goal, st.prog) };
    }),
  };
}
function questEvent(p, type, target) {
  const save = p.save, q = questState(save), done = [];
  let changed = false;
  const md = STORY[q.main];
  const key = md && (md.goal.target ?? md.goal.obj ?? md.goal.zone ?? md.goal.id), need = md && (md.goal.n || 1);
  let autoDone = false;
  if (md && md.goal.type === type && key === target && q.mainProg < need) {
    q.mainProg++; changed = true;
    if (q.mainProg === need) { if (md.npc) done.push(md.title); else autoDone = true; }
  }
  for (const [id, st] of Object.entries(q.daily)) {
    const d = dailyDef(id);
    if (!st.claimed && d.goal.type === type && d.goal.target === target && st.prog < d.goal.n) {
      st.prog++; changed = true; if (st.prog === d.goal.n) done.push(d.title);
    }
  }
  if (changed) { markDirty(); send(p.ws, questsView(save)); done.forEach(title => send(p.ws, { t: 'questDone', title })); }
  if (autoDone) completeMain(p);
}
// 대사 보내기: 지금까지 고른 선택에 맞게 거르고, 이번에 나올 선택지를 기억해 둔다
function sendScene(p, lines, after = null) {
  const q = questState(p.save), out = filterLines(lines, q.flags);
  p.choices = new Map(out.filter(l => l[0] === 'choice').map(l => [l[1].id, l[1].options.length]));
  send(p.ws, { t: 'scene', lines: out, after });
}
// 이야기 단계 마치기: 대사 → 보상 → 다음 단계
function completeMain(p) {
  const save = p.save, q = questState(save), def = STORY[q.main];
  if (!def) return;
  if (def.goal.type === 'deliver') for (const [k, n] of Object.entries(def.goal.items)) save.inv[k] -= n;
  q.main++; q.mainProg = 0; q.found = []; q.seq = [];
  grant(p, def.reward);
  const next = STORY[q.main];
  sendScene(p, def.end, next && next.ch !== def.ch ? `${next.ch}장 「${CHAPTERS[next.ch - 1]}」` : null);
  send(p.ws, { t: 'claimed', title: def.title, reward: def.reward });
  markDirty();
  sync(p);
}
function grant(p, reward) {
  const s = p.save;
  s.gold += reward.gold || 0;
  for (const [k, n] of Object.entries(reward.items || {})) s.inv[k] = (s.inv[k] || 0) + n;
  for (const [k, n] of Object.entries(reward.furn || {})) s.furn[k] = (s.furn[k] || 0) + n;
  if (reward.exp) addExp(p, reward.exp);
  markDirty();
}
function sync(p) { send(p.ws, stats(p)); send(p.ws, questsView(p.save)); }

function roomChanged(save) {
  toMap('room:' + save.rid, { t: 'room', items: save.room.items });
  markDirty();
}

wss.on('connection', (ws, req) => {
  let me = null, acct = null;
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  if (wss.clients.size > MAX_PLAYERS) { send(ws, { t: 'system', text: '지금은 학원이 꽉 찼어요. 잠시 후 다시 와 주세요.' }); ws.close(); return; }
  const authOk = (key, sid) => { acct = key; const u = accounts.users[key]; send(ws, { t: 'authOk', user: u.name, session: sid, chars: charsView(u), max: MAX_CHARS }); };
  async function account(m) {
    if (m.t === 'auth') {
      if (m.mode === 'resume') {
        const ss = typeof m.session === 'string' && accounts.sessions[sha(m.session)];
        if (!ss || ss.exp < Date.now() || !accounts.users[ss.user]) { send(ws, { t: 'authFail', why: '', expired: true }); return; }
        authOk(ss.user); return;
      }
      if (blockedIp(ip)) { send(ws, { t: 'authFail', why: '시도가 너무 많아요. 10분 뒤에 다시 해 주세요.' }); return; }
      const name = String(m.user ?? '').normalize('NFC').trim(), pass = String(m.pass ?? ''), key = userKey(name);
      if (m.mode === 'register') {
        if (!/^[가-힣a-zA-Z0-9_]{2,12}$/.test(name)) { send(ws, { t: 'authFail', why: '아이디는 한글·영문·숫자·_ 로 2~12자예요.' }); return; }
        if (pass.length < 6 || pass.length > 64) { send(ws, { t: 'authFail', why: '비밀번호는 6자 이상이어야 해요.' }); return; }
        if (accounts.users[key]) { send(ws, { t: 'authFail', why: '이미 있는 아이디예요.' }); return; }
        const salt = randomBytes(16).toString('hex');
        const user = { name, salt, hash: await hashPass(pass, salt), chars: [], created: Date.now() };
        if (accounts.users[key]) { send(ws, { t: 'authFail', why: '이미 있는 아이디예요.' }); return; }
        // 이 기기에서 계정 없이 키우던 캐릭터가 있으면 옮겨 온다
        const legacy = typeof m.legacy === 'string' && /^[a-f0-9]{32}$/.test(m.legacy) ? m.legacy : null;
        if (legacy && saves[legacy] && !ownedTokens().has(legacy)) user.chars.push(legacy);
        accounts.users[key] = user; markDirty();
        authOk(key, newSession(key));
        return;
      }
      if (m.mode === 'login') {
        const user = accounts.users[key];
        const hash = user ? await hashPass(pass, user.salt) : await hashPass(pass, '00');
        if (!user || !timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(user.hash, 'hex'))) {
          failIp(ip); send(ws, { t: 'authFail', why: '아이디나 비밀번호가 맞지 않아요.' }); return;
        }
        authOk(key, newSession(key));
      }
      return;
    }
    if (!acct) { send(ws, { t: 'authFail', why: '먼저 로그인해 주세요.' }); return; }
    const user = accounts.users[acct];
    if (m.t === 'logout') {
      if (typeof m.session === 'string') delete accounts.sessions[sha(m.session)];
      markDirty(); acct = null; send(ws, { t: 'loggedOut' }); return;
    }
    if (m.t === 'charCreate') {
      if (user.chars.length >= MAX_CHARS) { send(ws, { t: 'authFail', why: `캐릭터는 ${MAX_CHARS}명까지 만들 수 있어요.` }); return; }
      const token = randomBytes(16).toString('hex'), sv = newSave(token);
      sv.profile = cleanProfile(m.profile);
      user.chars.push(token); markDirty();
      send(ws, { t: 'charMade', rid: sv.rid });
      authOk(acct);
      return;
    }
    if (m.t === 'deleteAccount') {
      // 탈퇴: 비밀번호를 한 번 더 확인하고 계정, 캐릭터, 로그인 세션을 모두 지운다
      const hash = await hashPass(String(m.pass ?? ''), user.salt);
      if (!timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(user.hash, 'hex'))) { failIp(ip); send(ws, { t: 'authFail', why: '비밀번호가 맞지 않아요.' }); return; }
      for (const t of user.chars) { for (const o of players.values()) if (o.token === t) o.ws.close(); if (saves[t]) { byRid.delete(saves[t].rid); delete saves[t]; } }
      for (const [k, v] of Object.entries(accounts.sessions)) if (v.user === acct) delete accounts.sessions[k];
      delete accounts.users[acct]; acct = null; markDirty();
      send(ws, { t: 'loggedOut', deleted: true });
      return;
    }
    if (m.t === 'charDelete') {
      const token = user.chars.find(t => saves[t]?.rid === String(m.rid));
      if (!token) return;
      for (const o of players.values()) if (o.token === token) o.ws.close();
      byRid.delete(saves[token].rid); delete saves[token];
      user.chars = user.chars.filter(t => t !== token); markDirty();
      authOk(acct);
    }
  }
  ws.on('message', raw => {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!me && ['auth', 'logout', 'charCreate', 'charDelete', 'deleteAccount'].includes(m.t)) { account(m); return; }
    if (m.t === 'play' && !me) {
      if (!acct) { send(ws, { t: 'authFail', why: '먼저 로그인해 주세요.' }); return; }
      const token = accounts.users[acct]?.chars.find(t => saves[t]?.rid === String(m.rid));
      if (!token) { send(ws, { t: 'authFail', why: '그 캐릭터를 찾을 수 없어요.' }); return; }
      for (const o of players.values()) if (o.token === token) o.ws.close(); // 같은 캐릭터로 다른 창에서 접속하면 이전 창은 끊는다
      const save = saves[token];
      if (m.profile) { save.profile = cleanProfile(m.profile); markDirty(); }
      me = {
        id: nextId++, ws, token, save, profile: save.profile, map: null, x: 0, y: 0, moving: false, lastChat: 0,
        gathering: null, nextAttack: 0, warpAt: 0, cds: {}, shield: null, overloadUntil: 0, droneUntil: 0, droneNext: 0,
      };
      save.skills ||= {}; save.spec ||= null;
      if (Object.keys(save.skills).some(id => SKILLS[id]?.dept !== me.profile.dept)) { save.skills = {}; save.spec = null; } // 학부를 바꾸면 스킬은 처음부터
      recalc(me); me.hp = me.maxHp; me.mp = me.maxMp;
      players.set(me.id, me);
      send(ws, { t: 'welcome', id: me.id, rid: save.rid });
      const s = MAPS.dorm.spawn;
      moveTo(me, 'dorm', { x: s.x + rand(-15, 15), y: s.y + rand(-6, 6) });
      toAll({ t: 'system', text: `${me.profile.name} 님이 들어왔어요.` });
      idleReward(me);
      const q0 = questState(save);
      if (q0.main === 0 && !q0.intro) { q0.intro = true; markDirty(); sendScene(me, INTRO, `1장 「${CHAPTERS[0]}」`); }
      return;
    }
    if (!me) return;
    const now = Date.now();
    const map = mapDef(me.map);
    const save = me.save;

    if (m.t === 'move') {
      if (me.auto) return; // 자동 사냥 중에는 서버가 움직인다
      if (me.fishing && Math.hypot((Number(m.x) || me.x) - me.fishing.x, (Number(m.y) || me.y) - me.fishing.y) > 6) { me.fishing = null; send(ws, { t: 'fishOver', why: 'move' }); }
      const b = map.bounds;
      me.x = Math.max(b.x1, Math.min(b.x2, Number(m.x) || me.x));
      me.y = Math.max(b.y1, Math.min(b.y2, Number(m.y) || me.y));
      me.moving = !!m.moving;
    } else if (m.t === 'warp') {
      const ex = map.exits[m.exit | 0];
      if (!ex || !ex.to || now - me.warpAt < 800) return;
      const pad = 10;
      if (me.x < ex.x - pad || me.x > ex.x + ex.w + pad || me.y < ex.y - pad || me.y > ex.y + ex.h + pad) return;
      me.warpAt = now;
      stopAuto(me);
      moveTo(me, ex.to === 'myroom' ? 'room:' + save.rid : ex.to, ex.arrive);
    } else if (m.t === 'visit') {
      // 다른 학생 방 (또는 내 방) 으로 바로 가기
      const target = byRid.get(String(m.rid));
      if (!target || now - me.warpAt < 800) return;
      me.warpAt = now;
      moveTo(me, 'room:' + target.rid, MAPS.room.spawn);
    } else if (m.t === 'rooms') {
      send(ws, { t: 'rooms', list: [...players.values()].map(p => ({ rid: p.save.rid, name: p.profile.name, dept: p.profile.dept, here: p.map })) });
    } else if (m.t === 'place' || m.t === 'pickup' || m.t === 'moveItem') {
      if (me.map !== 'room:' + save.rid) return; // 내 방에서만 꾸미기
      const items = save.room.items;
      if (m.t === 'place') {
        const kind = String(m.kind);
        if (!FURNITURE[kind] || !(save.furn[kind] > 0) || !canPlace(items, kind, m.x, m.y)) return;
        save.furn[kind]--;
        items.push({ uid: ++save.room.seq, kind, x: m.x, y: m.y });
      } else if (m.t === 'moveItem') {
        const it = items.find(i => i.uid === m.uid);
        if (!it || !canPlace(items, it.kind, m.x, m.y, it.uid)) return;
        it.x = m.x; it.y = m.y;
      } else {
        const i = items.findIndex(it => it.uid === m.uid);
        if (i < 0) return;
        const [it] = items.splice(i, 1);
        save.furn[it.kind] = (save.furn[it.kind] || 0) + 1;
      }
      roomChanged(save);
      sync(me);
    } else if (m.t === 'craft') {
      const f = FURNITURE[String(m.kind)];
      if (!f || !f.recipe) return;
      const need = Object.entries(f.recipe);
      const ok = need.every(([k, n]) => (k === 'gold' ? save.gold : save.inv[k] || 0) >= n);
      if (!ok) { send(ws, { t: 'system', text: `${f.name}을(를) 만들 재료가 부족해요.` }); return; }
      need.forEach(([k, n]) => { if (k === 'gold') save.gold -= n; else save.inv[k] -= n; });
      save.furn[m.kind] = (save.furn[m.kind] || 0) + 1;
      markDirty();
      send(ws, { t: 'system', text: `${f.name}을(를) 만들었어요! 꾸미기 목록에 들어갔어요.` });
      sync(me);
    } else if (m.t === 'buy' || m.t === 'sell') {
      // 상점: 행상인 옆에서만
      const npc = (NPCS[me.map] || []).find(n => n.id === 'shop');
      if (!npc || dist(me, npc) > SHOP_RANGE + 10) { send(ws, { t: 'system', text: '행상인에게 가까이 가야 해요.' }); return; }
      const n = Math.max(1, Math.min(99, m.n | 0));
      if (m.t === 'buy') {
        const entry = SHOP[m.i | 0];
        if (!entry) return;
        const cost = entry.price * n;
        if (save.gold < cost) { send(ws, { t: 'system', text: `골드가 부족해요. (${cost} G 필요)` }); return; }
        save.gold -= cost;
        if (entry.item) save.inv[entry.item] = (save.inv[entry.item] || 0) + n;
        else save.furn[entry.furn] = (save.furn[entry.furn] || 0) + n;
        const name = entry.item ? ITEMS[entry.item].name : FURNITURE[entry.furn].name;
        send(ws, { t: 'shop', ok: true, text: `${name} ×${n}을(를) ${cost} G에 샀어요.` });
      } else {
        const item = String(m.item);
        if (!ITEMS[item] || !((save.inv[item] || 0) >= n)) return;
        save.inv[item] -= n;
        const earn = ITEMS[item].price * n;
        save.gold += earn;
        send(ws, { t: 'shop', ok: true, text: `${ITEMS[item].name} ×${n}을(를) 팔아서 ${earn} G를 받았어요.` });
      }
      markDirty();
      sync(me);
    } else if (m.t === 'claim') {
      const q = questState(save);
      if (m.which === 'main') {
        const def = STORY[q.main];
        if (!def?.npc) return;
        const npc = (NPCS[me.map] || []).find(n => n.id === def.npc);
        if (!npc || dist(me, npc) > NPC_RANGE + 10) { send(ws, { t: 'system', text: `${CAST[def.npc].name}에게 가서 말을 걸어요.` }); return; }
        const g = goalProgress(save, def.goal, q.mainProg);
        if (g.cur < g.n) { send(ws, { t: 'system', text: '아직 다 하지 못했어요.' }); return; }
        completeMain(me);
        return;
      }
      const npc = (NPCS[me.map] || []).find(n => n.id === 'prof');
      if (!npc || dist(me, npc) > NPC_RANGE + 10) { send(ws, { t: 'system', text: '엘로딘 교수님 곁에서 보고할 수 있어요.' }); return; }
      let def, prog, finish;
      { const st = q.daily[String(m.id)]; if (!st || st.claimed) return; def = dailyDef(String(m.id)); prog = st.prog; finish = () => { st.claimed = true; }; }
      if (!def) return;
      const g = goalProgress(save, def.goal, prog);
      if (g.cur < g.n) { send(ws, { t: 'system', text: '아직 과제를 다 하지 못했어요.' }); return; }
      if (def.goal.type === 'deliver') for (const [k, n] of Object.entries(def.goal.items)) save.inv[k] -= n;
      finish();
      grant(me, def.reward);
      send(ws, { t: 'claimed', title: def.title, reward: def.reward });
      sync(me);
    } else if (m.t === 'use') {
      const item = String(m.item), def = ITEMS[item];
      if (!def || !(save.inv[item] > 0)) return;
      if (def.heal) {
        if (me.hp >= me.maxHp) { send(ws, { t: 'system', text: '체력이 이미 가득해요.' }); return; }
        const before = me.hp; me.hp = Math.min(me.maxHp, me.hp + def.heal);
        toMap(me.map, { t: 'fx', kind: 'heal', id: me.id, amount: Math.round(me.hp - before) });
      } else if (def.mana) {
        if (me.mp >= me.maxMp) { send(ws, { t: 'system', text: '마나가 이미 가득해요.' }); return; }
        me.mp = Math.min(me.maxMp, me.mp + def.mana);
      } else if (def.buff) {
        const [b, secs] = def.buff;
        save.buffs[b] = Math.max(now, save.buffs[b] || 0) + secs * 1000;
        send(ws, { t: 'system', text: `${def.name}을(를) 마셨어요. ${def.desc}` });
      } else return;
      save.inv[item]--; markDirty();
      sync(me);
    } else if (m.t === 'gather') {
      const w = world[me.map];
      const node = w?.nodes[m.id | 0];
      if (!node || !node.alive || me.gathering || dist(me, node) > GATHER_RANGE + 4) return;
      if (me.auto) return;
      me.gathering = { node, until: now + GATHER_MS };
      toMap(me.map, { t: 'fx', kind: 'gather', id: me.id, node: node.id, ms: GATHER_MS });
    } else if (m.t === 'attack') {
      if (me.auto) return;
      attack(me, world[me.map]?.monsters[m.id | 0], now);
    } else if (m.t === 'equip' || m.t === 'unequip' || m.t === 'enhance' || m.t === 'sellGear') {
      gearAction(me, m);
    } else if (m.t === 'brew') {
      brew(me, m);
    } else if (m.t === 'fish' || m.t === 'fishHook' || m.t === 'fishEnd' || m.t === 'fishCancel') {
      fishing(me, m, now);
    } else if (m.t === 'choose') {
      const id = String(m.id), pick = m.pick | 0, n = me.choices?.get(id);
      if (n == null || pick < 0 || pick >= n) return;
      me.choices.delete(id);
      questState(save).flags[id] = pick; markDirty();
    } else if (m.t === 'inspect') {
      const o = (MAPS[me.map]?.qobjs || []).find(x => x.id === String(m.id));
      if (!o || Math.hypot(me.x - o.x, me.y - o.y) > 44) return;
      const q = questState(save), def = STORY[q.main], g = def?.goal;
      if (g?.type === 'inspect' && g.obj === o.id) { questEvent(me, 'inspect', o.id); return; }
      if (g?.type === 'clues' && g.objs.includes(o.id)) {
        if (q.found.includes(o.id)) return;
        q.found.push(o.id); markDirty();
        send(ws, questsView(save));
        if (q.found.length === g.objs.length) completeMain(me); else sendScene(me, CLUE_TEXT[o.id] || []);
        return;
      }
      if (g?.type === 'puzzle' && g.order.includes(o.id)) {
        if (q.seq.includes(o.id)) return;
        if (g.order[q.seq.length] === o.id) {
          q.seq.push(o.id); markDirty();
          send(ws, questsView(save));
          if (q.seq.length === g.order.length) completeMain(me); else send(ws, { t: 'system', text: `${o.name}이 빛나기 시작했다. (${q.seq.length}/${g.order.length})` });
        } else {
          q.seq = []; markDirty();
          send(ws, questsView(save));
          send(ws, { t: 'system', text: `${o.name}에 손을 대자 모든 돌의 빛이 꺼졌다. 순서가 틀린 것 같다.` });
        }
        return;
      }
      send(ws, { t: 'system', text: `${o.name}. 지금은 아무 일도 일어나지 않아요.` });
    } else if (m.t === 'cast') {
      if (me.auto) return;
      cast(me, String(m.id), m.target, now);
    } else if (m.t === 'learn') {
      const id = String(m.id), why = canLearn(save, id);
      if (why) { send(ws, { t: 'system', text: why }); return; }
      save.skills[id] = (save.skills[id] || 0) + 1; markDirty();
      recalc(me);
      send(ws, { t: 'system', text: `${SKILLS[id].name} ${save.skills[id]}단계를 배웠어요!` });
      sync(me);
    } else if (m.t === 'spec') {
      const spec = (SPECS[me.profile.dept] || []).find(s => s.id === m.id);
      if (!spec || save.spec || save.level < SPEC_LEVEL) return;
      save.spec = spec.id; markDirty();
      toAll({ t: 'system', text: `${me.profile.name} 님이 ${spec.name} 전공을 골랐어요!` });
      sync(me);
    } else if (m.t === 'resetSkills') {
      if (save.gold < RESET_COST) { send(ws, { t: 'system', text: `초기화에는 ${RESET_COST} G가 필요해요.` }); return; }
      save.gold -= RESET_COST; save.skills = {}; save.spec = null; markDirty();
      recalc(me);
      send(ws, { t: 'system', text: '스킬과 전공을 초기화했어요. 포인트를 다시 나눠 주세요.' });
      sync(me);
    } else if (m.t === 'auto') {
      if (m.on && !mapDef(me.map).safe) startAuto(me);
      else stopAuto(me);
    } else if (m.t === 'chat') {
      const text = String(m.text ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 120);
      if (!text || now - me.lastChat < 600) return;
      me.lastChat = now;
      toAll({ t: 'chat', id: me.id, name: me.profile.name, dept: me.profile.dept, text, time: now, map: me.map });
    }
  });
  ws.on('close', () => {
    if (!me || players.get(me.id) !== me) return;
    if (me.auto) {
      const z = zoneAt(MAPS[me.map] || {}, me.auto.ax, me.auto.ay);
      me.save.idle = { since: Date.now(), map: me.map, x: me.auto.ax, y: me.auto.ay, zone: z?.name };
      markDirty();
    }
    dropSummons(me);
    players.delete(me.id);
    toMap(me.map, { t: 'leave', id: me.id });
    toAll({ t: 'system', text: `${me.profile.name} 님이 나갔어요.` });
  });
});

// ── 월드 틱 (10Hz) ──
const DT = 0.1;
let reachAt = 0;
setInterval(() => {
  const now = Date.now();
  if (now - reachAt > 500) {
    reachAt = now;
    for (const p of players.values()) {
      const def = STORY[p.save.quests?.main ?? -1];
      if (def?.goal.type !== 'reach' || !MAPS[p.map]?.zones) continue;
      if (zoneAt(MAPS[p.map], p.x, p.y)?.id === def.goal.zone) questEvent(p, 'reach', def.goal.zone);
    }
  }
  for (const p of players.values()) defendStep(p, now);
  for (const p of players.values()) {
    if (p.auto) autoStep(p, now);
    // 마나 회복, 수리 드론
    const before = Math.floor(p.mp);
    p.mp = Math.min(p.maxMp, p.mp + (1 + p.maxMp * 0.05) * (1 + 0.3 * rankOf(p, 'm_flow') + (p.eq?.regen || 0) / 100) * DT);
    if (buffOn(p, 'regen') && p.hp < p.maxHp && now >= (p.regenNext || 0)) {
      p.regenNext = now + 1000; const b = p.hp; p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.02);
      toMap(p.map, { t: 'fx', kind: 'heal', id: p.id, amount: Math.round(p.hp - b) }); send(p.ws, { t: 'vitals', hp: Math.ceil(p.hp), mp: Math.floor(p.mp) });
    }
    if (p.droneUntil > now && now >= p.droneNext) {
      p.droneNext = now + 1000;
      const b = p.hp; p.hp = Math.min(p.maxHp, p.hp + p.maxHp * SKILLS.t_drone.heal * rankMult(rankOf(p, 't_drone')));
      if (p.hp > b) toMap(p.map, { t: 'fx', kind: 'heal', id: p.id, amount: Math.round(p.hp - b) });
    }
    if (Math.floor(p.mp) !== before || p.droneUntil > now) { p.syncAt ??= 0; if (now - p.syncAt > 500) { p.syncAt = now; send(p.ws, { t: 'vitals', hp: Math.ceil(p.hp), mp: Math.floor(p.mp) }); } }
  }
  for (const [mapId, w] of Object.entries(world)) {
    // 독안개
    w.effects = w.effects.filter(e => e.until > now);
    for (const e of w.effects) {
      if (now < e.next) continue;
      e.next = now + 500;
      const owner = players.get(e.owner);
      if (!owner || owner.map !== mapId) { e.until = 0; continue; }
      for (const m of monstersNear(mapId, e.x, e.y, e.r)) hitMonster(owner, m, e.dmg * 0.5, 'nature', now, { dot: true });
    }
    // 포탑
    const before = w.summons.length;
    w.summons = w.summons.filter(sm => sm.until > now && players.get(sm.owner)?.map === mapId);
    if (w.summons.length !== before) toMap(mapId, { t: 'summons', list: w.summons.map(pubSummon) });
    for (const sm of w.summons) {
      if (now < sm.next) continue;
      const owner = players.get(sm.owner), mon = nearestMonster({ map: mapId }, 96, sm);
      if (!mon) continue;
      sm.next = now + 800;
      toMap(mapId, { t: 'shot', from: null, sx: sm.x, sy: sm.y - 12, kind: 'turret', to: mon.id, el: 'lightning' });
      hitMonster(owner, mon, sm.dmg, 'lightning', now);
    }
  }
  for (const p of players.values()) {
    const g = p.gathering;
    if (!g || now < g.until) continue;
    p.gathering = null;
    if (!g.node.alive || dist(p, g.node) > GATHER_RANGE + 8) { send(p.ws, { t: 'system', text: '채집이 끊겼어요.' }); continue; }
    const kind = NODE_KINDS[g.node.kind];
    g.node.alive = false; g.node.respawnAt = now + kind.respawn * 1000;
    const got = give(p, kind.drops);
    addExp(p, 2);
    questEvent(p, 'gather', g.node.kind);
    toMap(p.map, { t: 'node', id: g.node.id, alive: false });
    send(p.ws, { t: 'loot', items: got, gold: 0, exp: 2, from: kind.name });
    sync(p);
  }
  for (const [mapId, w] of Object.entries(world)) {
    for (const n of w.nodes) if (!n.alive && now >= n.respawnAt) { n.alive = true; toMap(mapId, { t: 'node', id: n.id, alive: true }); }
    const busy = [...players.values()].some(p => p.map === mapId);
    for (const mon of w.monsters) {
      if (!mon.alive) {
        if (now >= mon.respawnAt) { spawnMonster(mapId, mon); toMap(mapId, { t: 'spawn', monster: { id: mon.id, kind: mon.kind, lv: mon.lv, x: mon.x, y: mon.y, hp: mon.hp, maxHp: mon.maxHp, alive: true } }); }
        continue;
      }
      if (!busy) continue;
      const def = MONSTERS[mon.kind];
      // 독
      if (mon.poison) {
        if (mon.poison.until < now) mon.poison = null;
        else if (now >= mon.poison.next) {
          mon.poison.next = now + 500;
          const owner = players.get(mon.poison.owner);
          if (owner && owner.map === mapId) hitMonster(owner, mon, mon.poison.dps * 0.5, null, now, { dot: true });
          else mon.poison = null;
          if (!mon.alive) continue;
        }
      }
      if (mon.stunUntil > now) { mon.vx = mon.vy = 0; mon.moving = false; continue; }
      const slow = mon.slowUntil > now ? 0.5 : 1;
      const tgt = mon.target && players.get(mon.target);
      if (tgt && tgt.map === mapId) {
        const d = dist(mon, tgt);
        if (d > 120) mon.target = null;
        else if (d > (def.reach || 10)) { mon.vx = (tgt.x - mon.x) / d * def.speed * 1.4 * slow; mon.vy = (tgt.y - mon.y) / d * def.speed * 1.4 * slow; }
        else {
          mon.vx = mon.vy = 0;
          if (now >= mon.nextHit) {
            mon.nextHit = now + (def.hitCd || 1100);
            const dmg = hurtPlayer(tgt, monDmg(def, mon.lv), now);
            toMap(mapId, { t: 'fx', kind: 'hurt', id: tgt.id, dmg });
            if (tgt.hp <= 0) {
              tgt.hp = tgt.maxHp; mon.target = null;
              stopAuto(tgt, 'faint');
              send(tgt.ws, { t: 'system', text: '기절해서 기숙사로 옮겨졌어요. 체력이 회복됐어요.' });
              moveTo(tgt, 'dorm', MAPS.dorm.spawn);
            } else sync(tgt);
          }
        }
      } else {
        mon.target = null;
        if (now >= mon.nextThink) {
          mon.nextThink = now + rand(1200, 3000);
          if (Math.random() < 0.6) { const a = rand(0, Math.PI * 2); mon.vx = Math.cos(a) * def.speed; mon.vy = Math.sin(a) * def.speed; } else mon.vx = mon.vy = 0;
        }
      }
      const nx = mon.x + mon.vx * DT, ny = mon.y + mon.vy * DT;
      const a = mon.zone, leash = mon.target ? 60 : 0;
      const inArea = (x, y) => x >= a.x1 - leash && x <= a.x2 + leash && y >= a.y1 - leash && y <= a.y2 + leash;
      if (!blockedOn(mapId, nx, mon.y, 7) && inArea(nx, mon.y)) mon.x = nx; else mon.vx = -mon.vx;
      if (!blockedOn(mapId, mon.x, ny, 7) && inArea(mon.x, ny)) mon.y = ny; else mon.vy = -mon.vy;
      mon.moving = Math.abs(mon.vx) + Math.abs(mon.vy) > 1;
    }
  }
  // 맵별 위치 동기화 (개인 방 포함)
  const groups = new Map();
  for (const p of players.values()) { if (!groups.has(p.map)) groups.set(p.map, []); groups.get(p.map).push(p); }
  for (const [mapId, ps] of groups) {
    const pl = ps.map(p => ({ id: p.id, x: p.x, y: p.y, moving: p.moving,
      b: (p.shield && p.shield.until > now && p.shield.amt > 0 ? 's' : '') + (p.overloadUntil > now ? 'o' : '') + (p.droneUntil > now ? 'd' : '') }));
    const mons = (world[mapId]?.monsters || []).filter(m => m.alive);
    // 몬스터는 각자 화면 근처에 있는 것만 보낸다 (큰 맵)
    for (const p of ps) {
      send(p.ws, {
        t: 'state', online: players.size, players: pl,
        monsters: mons.filter(m => Math.abs(m.x - p.x) < 260 && Math.abs(m.y - p.y) < 200)
          .map(m => ({ id: m.id, x: Math.round(m.x * 10) / 10, y: Math.round(m.y * 10) / 10, hp: m.hp, moving: m.moving,
            st: (m.poison ? 'p' : '') + (m.slowUntil > now ? 's' : '') + (m.stunUntil > now ? 't' : '') })),
      });
    }
  }
}, DT * 1000);

async function shutdown() {
  dirty = true;
  while (writing) await new Promise(r => setTimeout(r, 50));
  await flush();
  await store.close().catch(() => {});
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.listen(PORT, () => console.log(`Lumengard server on http://localhost:${PORT} (data: ${DATA_DIR})`));
