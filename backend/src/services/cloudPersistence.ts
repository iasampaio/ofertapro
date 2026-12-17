import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'ofertapro.db');
const WA_SESSIONS_DIR = path.join(DATA_DIR, 'wa_sessions');

let pool: Pool | null = null;
let backupTimer: ReturnType<typeof setTimeout> | null = null;
let backupInFlight = false;
let lastBackupAt: string | null = null;
let restoredFromCloud = false;

function getPool(): Pool | null {
  const url = (process.env.DATABASE_URL || '').trim();
  if (!url) return null;
  if (!pool) {
    pool = new Pool({
      connectionString: url,
      ssl: { rejectUnauthorized: false },
      max: 3,
      idleTimeoutMillis: 30000,
    });
  }
  return pool;
}

export function isCloudPersistenceConfigured(): boolean {
  return Boolean((process.env.DATABASE_URL || '').trim());
}

export function getCloudPersistenceStatus() {
  return {
    configured: isCloudPersistenceConfigured(),
    restoredFromCloud,
    lastBackupAt,
  };
}

function packSessionsDir(): Record<string, string> {
  const packed: Record<string, string> = {};
  if (!fs.existsSync(WA_SESSIONS_DIR)) return packed;

  const walk = (dir: string, relPrefix: string) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(full, rel);
      } else if (entry.isFile()) {
        try {
          const stat = fs.statSync(full);
          // Ignora arquivos muito grandes acidentais (> 2 MB)
          if (stat.size <= 2 * 1024 * 1024) {
            packed[rel] = fs.readFileSync(full).toString('base64');
          }
        } catch {
          // ignora arquivo temporário em escrita
        }
      }
    }
  };

  walk(WA_SESSIONS_DIR, '');
  return packed;
}

function unpackSessionsDir(packed: Record<string, string>) {
  if (!fs.existsSync(WA_SESSIONS_DIR)) {
    fs.mkdirSync(WA_SESSIONS_DIR, { recursive: true });
  }
  for (const [rel, b64] of Object.entries(packed)) {
    if (rel.includes('..')) continue;
    const full = path.join(WA_SESSIONS_DIR, ...rel.split('/'));
    const parent = path.dirname(full);
    if (!fs.existsSync(parent)) {
      fs.mkdirSync(parent, { recursive: true });
    }
    fs.writeFileSync(full, Buffer.from(b64, 'base64'));
  }
}

/**
 * Restaura o banco SQLite e as sessões do WhatsApp direto do PostgreSQL (Neon)
 * ANTES de o SQLite abrir o arquivo local.
 */
export async function restoreFromCloud(): Promise<void> {
  const pg = getPool();
  if (!pg) {
    console.log('[CloudDB] DATABASE_URL não configurado — usando disco local.');
    return;
  }

  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    await pg.query(`
      CREATE TABLE IF NOT EXISTS ofertapro_cloud_state (
        id TEXT PRIMARY KEY,
        db_base64 TEXT,
        wa_sessions_json TEXT,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const res = await pg.query<{
      db_base64: string | null;
      wa_sessions_json: string | null;
      updated_at: string;
    }>(
      `SELECT db_base64, wa_sessions_json, updated_at FROM ofertapro_cloud_state WHERE id = 'main' LIMIT 1`
    );

    const row = res.rows[0];
    if (!row) {
      console.log('[CloudDB] Neon PostgreSQL conectado (primeiro uso — banco pronto para salvar).');
      return;
    }

    if (row.db_base64) {
      fs.writeFileSync(DB_PATH, Buffer.from(row.db_base64, 'base64'));
      restoredFromCloud = true;
    }

    if (row.wa_sessions_json) {
      try {
        const parsed = JSON.parse(row.wa_sessions_json) as Record<string, string>;
        unpackSessionsDir(parsed);
      } catch {
        // ignora se JSON estiver vazio
      }
    }

    lastBackupAt = row.updated_at ? new Date(row.updated_at).toISOString() : null;
    console.log(
      `[CloudDB] ✅ Banco + sessões WhatsApp restaurados do Neon PostgreSQL (último backup: ${lastBackupAt})`
    );
  } catch (err) {
    console.error('[CloudDB] Erro ao restaurar do Neon PostgreSQL:', err);
  }
}

/**
 * Envia snapshot atualizado do SQLite + sessões WhatsApp para o Neon PostgreSQL.
 */
export async function backupToCloudNow(): Promise<void> {
  const pg = getPool();
  if (!pg || backupInFlight) return;

  backupInFlight = true;
  try {
    const dbBase64 = fs.existsSync(DB_PATH)
      ? fs.readFileSync(DB_PATH).toString('base64')
      : null;
    const sessionsPacked = packSessionsDir();
    const waSessionsJson = JSON.stringify(sessionsPacked);

    await pg.query(
      `INSERT INTO ofertapro_cloud_state (id, db_base64, wa_sessions_json, updated_at)
       VALUES ('main', $1, $2, NOW())
       ON CONFLICT (id) DO UPDATE
       SET db_base64 = EXCLUDED.db_base64,
           wa_sessions_json = EXCLUDED.wa_sessions_json,
           updated_at = NOW()`,
      [dbBase64, waSessionsJson]
    );

    lastBackupAt = new Date().toISOString();
  } catch (err) {
    console.error('[CloudDB] Falha ao sincronizar backup com Neon:', err);
  } finally {
    backupInFlight = false;
  }
}

/**
 * Agenda um backup rápido (debounce 1.5s) sempre que houver escrita no banco ou no WhatsApp.
 */
export function scheduleCloudBackup(): void {
  if (!isCloudPersistenceConfigured()) return;
  if (backupTimer) clearTimeout(backupTimer);
  backupTimer = setTimeout(() => {
    backupTimer = null;
    backupToCloudNow().catch(() => {});
  }, 1500);
}
