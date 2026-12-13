// Schema migrations. NEVER edit or reorder a shipped migration: only append.
// Each runs once, in order, and the applied version is stored in `meta`, so
// user data is kept across app updates.
export const MIGRATIONS = [
  {
    version: 1,
    sql: `
      CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS dhikr_log (
        day TEXT NOT NULL, dhikr_id TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL, PRIMARY KEY (day, dhikr_id));
      CREATE TABLE IF NOT EXISTS deed_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT NOT NULL, deed_id TEXT NOT NULL,
        created_at INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS idx_deed_log_day ON deed_log (day);
      CREATE TABLE IF NOT EXISTS custom_deed (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at INTEGER NOT NULL,
        archived INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS challenge_mark (
        challenge_id TEXT NOT NULL, period_key TEXT NOT NULL, created_at INTEGER NOT NULL,
        PRIMARY KEY (challenge_id, period_key));
      CREATE TABLE IF NOT EXISTS community_join (challenge_id TEXT PRIMARY KEY, joined_at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS content_cache (
        name TEXT PRIMARY KEY, version INTEGER NOT NULL, body TEXT NOT NULL, fetched_at INTEGER NOT NULL);
    `,
  },
];

export const LATEST_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;
