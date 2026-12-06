import fs from 'fs';

// =====================================================================
// 外部DB 永続化アダプタ（Render無料プランの再起動・再デプロイ対策）
// 対応: Supabase PostgREST / Turso HTTP API / PostgreSQL (DATABASE_URL)
// 暗号化済みペイロード(AES-256-GCM)をそのまま保存するためDB上でも安全です
// =====================================================================

const STORE_KEY = 'marutsuke_enc_store_v1';
let syncTimer = null;
let lastSyncedPayload = '';

function getDriver() {
  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) return 'supabase';
  if (process.env.TURSO_DATABASE_URL && process.env.TURSO_AUTH_TOKEN) return 'turso';
  if (process.env.DATABASE_URL) return 'postgres';
  return 'none';
}

export function getPersistenceDriverName() {
  return getDriver();
}

async function fetchFromRemote() {
  const driver = getDriver();
  if (driver === 'supabase') {
    const base = process.env.SUPABASE_URL.replace(/\/+$/, '');
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const table = process.env.SUPABASE_STORE_TABLE || 'marutsuke_kv';
    const res = await fetch(`${base}/rest/v1/${table}?id=eq.${STORE_KEY}&select=payload`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
    });
    if (!res.ok) return null;
    const rows = await res.json();
    return rows?.[0]?.payload || null;
  }

  if (driver === 'turso') {
    const base = process.env.TURSO_DATABASE_URL.replace(/^libsql:\/\//, 'https://').replace(/\/+$/, '');
    const token = process.env.TURSO_AUTH_TOKEN;
    const res = await fetch(`${base}/v2/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: [
          { type: 'execute', stmt: { sql: 'CREATE TABLE IF NOT EXISTS marutsuke_kv (id TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at TEXT)' } },
          { type: 'execute', stmt: { sql: 'SELECT payload FROM marutsuke_kv WHERE id = ?', args: [{ type: 'text', value: STORE_KEY }] } },
          { type: 'close' },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const rows = data?.results?.[1]?.response?.result?.rows;
    return rows?.[0]?.[0]?.value || null;
  }

  if (driver === 'postgres') {
    try {
      const { default: pg } = await import('pg');
      const client = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: process.env.PGSSLMODE === 'disable' ? false : { rejectUnauthorized: false } });
      await client.connect();
      await client.query('CREATE TABLE IF NOT EXISTS marutsuke_kv (id TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW())');
      const r = await client.query('SELECT payload FROM marutsuke_kv WHERE id = $1', [STORE_KEY]);
      await client.end();
      return r.rows?.[0]?.payload || null;
    } catch (err) {
      console.warn('Postgres load skipped:', err.message);
      return null;
    }
  }
  return null;
}

async function pushToRemote(payloadStr) {
  const driver = getDriver();
  if (driver === 'none') return;

  if (driver === 'supabase') {
    const base = process.env.SUPABASE_URL.replace(/\/+$/, '');
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const table = process.env.SUPABASE_STORE_TABLE || 'marutsuke_kv';
    await fetch(`${base}/rest/v1/${table}`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates',
      },
      body: JSON.stringify({ id: STORE_KEY, payload: payloadStr, updated_at: new Date().toISOString() }),
    });
    return;
  }

  if (driver === 'turso') {
    const base = process.env.TURSO_DATABASE_URL.replace(/^libsql:\/\//, 'https://').replace(/\/+$/, '');
    const token = process.env.TURSO_AUTH_TOKEN;
    await fetch(`${base}/v2/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: [
          {
            type: 'execute',
            stmt: {
              sql: 'INSERT INTO marutsuke_kv (id, payload, updated_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload, updated_at=excluded.updated_at',
              args: [
                { type: 'text', value: STORE_KEY },
                { type: 'text', value: payloadStr },
                { type: 'text', value: new Date().toISOString() },
              ],
            },
          },
          { type: 'close' },
        ],
      }),
    });
    return;
  }

  if (driver === 'postgres') {
    try {
      const { default: pg } = await import('pg');
      const client = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: process.env.PGSSLMODE === 'disable' ? false : { rejectUnauthorized: false } });
      await client.connect();
      await client.query(
        'INSERT INTO marutsuke_kv (id, payload, updated_at) VALUES ($1, $2, NOW()) ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()',
        [STORE_KEY, payloadStr]
      );
      await client.end();
    } catch (err) {
      console.warn('Postgres sync failed:', err.message);
    }
  }
}

export async function restoreStoreFromExternalIfNeeded(encDbPath) {
  const driver = getDriver();
  if (driver === 'none') return false;
  if (fs.existsSync(encDbPath)) return false;
  try {
    const remote = await fetchFromRemote();
    if (remote && typeof remote === 'string') {
      fs.writeFileSync(encDbPath, remote, { encoding: 'utf-8', mode: 0o600 });
      lastSyncedPayload = remote;
      console.log(`Restored encrypted store from ${driver}`);
      return true;
    }
  } catch (err) {
    console.warn(`External store restore failed (${driver}):`, err.message);
  }
  return false;
}

export function scheduleExternalStoreSync(payloadStr) {
  if (getDriver() === 'none' || !payloadStr || payloadStr === lastSyncedPayload) return;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    lastSyncedPayload = payloadStr;
    pushToRemote(payloadStr).catch((err) => {
      console.warn('External store sync error:', err.message);
    });
  }, 800);
}
