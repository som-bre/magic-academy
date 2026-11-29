// 저장소: DATABASE_URL 이 있으면 Postgres(예: Neon 무료), 없으면 data 폴더의 JSON 파일.
// 게임은 모든 기록을 메모리에 두고, 몇 초마다 바뀐 것만 저장소에 쓴다.
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { join } from 'node:path';

// 기록 종류: save(캐릭터, 키=비밀 토큰) · user(계정, 키=소문자 아이디) · session(로그인, 키=해시)
function records(saves, accounts) {
  const out = new Map();
  for (const [k, v] of Object.entries(saves)) out.set(`save\u0000${k}`, v);
  for (const [k, v] of Object.entries(accounts.users)) out.set(`user\u0000${k}`, v);
  for (const [k, v] of Object.entries(accounts.sessions)) out.set(`session\u0000${k}`, v);
  return out;
}

function fileStore(dir) {
  const SAVE = join(dir, 'saves.json'), ACC = join(dir, 'accounts.json');
  const readJson = async (f, d) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch { return d; } };
  const writeJson = async (f, v) => { await writeFile(f + '.tmp', JSON.stringify(v)); await rename(f + '.tmp', f); };
  return {
    kind: `파일 (${dir})`,
    async load() {
      const saves = await readJson(SAVE, {}), accounts = await readJson(ACC, {});
      return { saves, accounts: { users: accounts.users || {}, sessions: accounts.sessions || {} } };
    },
    async save(saves, accounts) {
      await mkdir(dir, { recursive: true });
      await writeJson(SAVE, saves);
      await writeJson(ACC, accounts);
    },
    async close() {},
  };
}

async function pgStore(url) {
  const { default: pg } = await import('pg');
  // Neon 주소에 붙는 channel_binding=require 를 드라이버 설정으로 옮긴다
  const pool = new pg.Pool({ connectionString: url, max: 3, idleTimeoutMillis: 30000, connectionTimeoutMillis: 15000, enableChannelBinding: /channel_binding=require/.test(url) });
  pool.on('error', e => console.error('db pool error', e.message));
  await pool.query(`CREATE TABLE IF NOT EXISTS lg_records (
    kind text NOT NULL, key text NOT NULL, data jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (kind, key))`);
  const written = new Map(); // 마지막으로 쓴 내용 (바뀐 것만 다시 쓰려고)
  return {
    kind: 'Postgres',
    async load() {
      const { rows } = await pool.query('SELECT kind, key, data FROM lg_records');
      const saves = {}, accounts = { users: {}, sessions: {} };
      for (const r of rows) {
        if (r.kind === 'save') saves[r.key] = r.data;
        else if (r.kind === 'user') accounts.users[r.key] = r.data;
        else if (r.kind === 'session') accounts.sessions[r.key] = r.data;
        written.set(`${r.kind}\u0000${r.key}`, JSON.stringify(r.data));
      }
      return { saves, accounts };
    },
    async save(saves, accounts) {
      const now = records(saves, accounts), up = [], gone = [];
      for (const [id, v] of now) { const j = JSON.stringify(v); if (written.get(id) !== j) up.push([id, j]); }
      for (const id of written.keys()) if (!now.has(id)) gone.push(id);
      if (!up.length && !gone.length) return;
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        for (let i = 0; i < up.length; i += 100) {
          const part = up.slice(i, i + 100), vals = [], args = [];
          part.forEach(([id, j], n) => { const [kind, key] = id.split('\u0000'); args.push(kind, key, j); vals.push(`($${n * 3 + 1}, $${n * 3 + 2}, $${n * 3 + 3}::jsonb, now())`); });
          await client.query(`INSERT INTO lg_records (kind, key, data, updated_at) VALUES ${vals.join(', ')}
            ON CONFLICT (kind, key) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`, args);
        }
        for (const id of gone) { const [kind, key] = id.split('\u0000'); await client.query('DELETE FROM lg_records WHERE kind = $1 AND key = $2', [kind, key]); }
        await client.query('COMMIT');
      } catch (e) {
        await client.query('ROLLBACK').catch(() => {});
        throw e;
      } finally { client.release(); }
      for (const [id, j] of up) written.set(id, j);
      for (const id of gone) written.delete(id);
    },
    async close() { await pool.end(); },
  };
}

export async function openStore({ dataDir, databaseUrl }) {
  if (!databaseUrl) return fileStore(dataDir);
  // 서버가 켜질 때 데이터베이스가 아직 깨어나는 중일 수 있어서 몇 번 다시 시도한다
  for (let i = 1; ; i++) {
    try { return await pgStore(databaseUrl); } catch (e) {
      if (i >= 5) throw e;
      console.error(`데이터베이스 연결 실패 (${i}/5): ${e.message}`);
      await new Promise(r => setTimeout(r, 2000 * i));
    }
  }
}
