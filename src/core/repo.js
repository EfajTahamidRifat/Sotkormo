// All reads and writes of user data. Works with any Database driver.
import { dayKey } from './date.js';

const now = () => Date.now();

export class Repo {
  constructor(db) { this.db = db; }

  // ---- settings
  async getSetting(key, fallback = null) {
    const row = await this.db.get('SELECT value FROM settings WHERE key = ?', [key]);
    return row ? JSON.parse(row.value) : fallback;
  }
  async setSetting(key, value) {
    await this.db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, JSON.stringify(value)]);
  }

  // ---- dhikr
  /** Adds `delta` (may be negative) to today's count; never goes below zero. */
  async addDhikr(dhikrId, delta, day = dayKey()) {
    if (!delta) return this.dhikrCount(dhikrId, day);
    await this.db.run('INSERT OR IGNORE INTO dhikr_log (day, dhikr_id, count, updated_at) VALUES (?, ?, 0, ?)', [day, dhikrId, now()]);
    await this.db.run(
      'UPDATE dhikr_log SET count = MAX(0, count + ?), updated_at = ? WHERE day = ? AND dhikr_id = ?',
      [delta, now(), day, dhikrId],
    );
    return this.dhikrCount(dhikrId, day);
  }
  async dhikrCount(dhikrId, day = dayKey()) {
    const row = await this.db.get('SELECT count FROM dhikr_log WHERE day = ? AND dhikr_id = ?', [day, dhikrId]);
    return row ? Number(row.count) : 0;
  }
  async dhikrTotals(from, to) {
    const rows = await this.db.all(
      'SELECT dhikr_id, SUM(count) AS total FROM dhikr_log WHERE day BETWEEN ? AND ? GROUP BY dhikr_id', [from, to]);
    return Object.fromEntries(rows.map((r) => [r.dhikr_id, Number(r.total)]));
  }

  // ---- deeds
  async logDeed(deedId, day = dayKey()) {
    await this.db.run('INSERT INTO deed_log (day, deed_id, created_at) VALUES (?, ?, ?)', [day, deedId, now()]);
  }
  /** Removes the most recent log of this deed on that day. */
  async undoDeed(deedId, day = dayKey()) {
    await this.db.run(
      'DELETE FROM deed_log WHERE id = (SELECT id FROM deed_log WHERE day = ? AND deed_id = ? ORDER BY id DESC LIMIT 1)',
      [day, deedId]);
  }
  async deedCounts(from, to) {
    const rows = await this.db.all(
      'SELECT deed_id, COUNT(*) AS n FROM deed_log WHERE day BETWEEN ? AND ? GROUP BY deed_id', [from, to]);
    return Object.fromEntries(rows.map((r) => [r.deed_id, Number(r.n)]));
  }

  async customDeeds() {
    return this.db.all('SELECT id, name FROM custom_deed WHERE archived = 0 ORDER BY created_at');
  }
  async addCustomDeed(name) {
    const clean = String(name).trim().slice(0, 80);
    if (!clean) throw new Error('empty name');
    const id = `custom-${now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
    await this.db.run('INSERT INTO custom_deed (id, name, created_at) VALUES (?, ?, ?)', [id, clean, now()]);
    return id;
  }
  async archiveCustomDeed(id) {
    await this.db.run('UPDATE custom_deed SET archived = 1 WHERE id = ?', [id]);
  }

  // ---- challenges
  async isMarked(challengeId, periodKey) {
    return !!(await this.db.get('SELECT 1 AS x FROM challenge_mark WHERE challenge_id = ? AND period_key = ?', [challengeId, periodKey]));
  }
  async setMarked(challengeId, periodKey, marked) {
    if (marked) await this.db.run('INSERT OR IGNORE INTO challenge_mark (challenge_id, period_key, created_at) VALUES (?, ?, ?)', [challengeId, periodKey, now()]);
    else await this.db.run('DELETE FROM challenge_mark WHERE challenge_id = ? AND period_key = ?', [challengeId, periodKey]);
  }
  async joinedCommunity() {
    const rows = await this.db.all('SELECT challenge_id FROM community_join');
    return new Set(rows.map((r) => r.challenge_id));
  }
  async setJoined(challengeId, joined) {
    if (joined) await this.db.run('INSERT OR IGNORE INTO community_join (challenge_id, joined_at) VALUES (?, ?)', [challengeId, now()]);
    else await this.db.run('DELETE FROM community_join WHERE challenge_id = ?', [challengeId]);
  }

  // ---- activity / stats
  /** Map of day -> { dhikr, deeds } for days with any activity in range. */
  async activityByDay(from, to) {
    const out = {};
    const d = await this.db.all('SELECT day, SUM(count) AS n FROM dhikr_log WHERE day BETWEEN ? AND ? GROUP BY day', [from, to]);
    for (const r of d) out[r.day] = { dhikr: Number(r.n), deeds: 0 };
    const g = await this.db.all('SELECT day, COUNT(*) AS n FROM deed_log WHERE day BETWEEN ? AND ? GROUP BY day', [from, to]);
    for (const r of g) (out[r.day] ||= { dhikr: 0, deeds: 0 }).deeds = Number(r.n);
    return out;
  }
  async activeDays() {
    const rows = await this.db.all(
      'SELECT day FROM dhikr_log WHERE count > 0 UNION SELECT day FROM deed_log ORDER BY day');
    return rows.map((r) => r.day);
  }
  async lifetime() {
    const a = await this.db.get('SELECT COALESCE(SUM(count), 0) AS n FROM dhikr_log');
    const b = await this.db.get('SELECT COUNT(*) AS n FROM deed_log');
    return { dhikr: Number(a.n), deeds: Number(b.n) };
  }

  // ---- content cache
  async cachedContent() {
    const rows = await this.db.all('SELECT name, version, body FROM content_cache');
    return Object.fromEntries(rows.map((r) => [r.name, JSON.parse(r.body)]));
  }
  async saveContent(bundle) {
    for (const [name, body] of Object.entries(bundle)) {
      await this.db.run('INSERT OR REPLACE INTO content_cache (name, version, body, fetched_at) VALUES (?, ?, ?, ?)',
        [name, body.version, JSON.stringify(body), now()]);
    }
  }

  // ---- backup
  static TABLES = ['settings', 'dhikr_log', 'deed_log', 'custom_deed', 'challenge_mark', 'community_join'];

  async exportData() {
    const data = { app: 'shotkormo', format: 1, exportedAt: new Date().toISOString(), tables: {} };
    for (const t of Repo.TABLES) data.tables[t] = await this.db.all(`SELECT * FROM ${t}`);
    return data;
  }
  /** Replaces all user data with a backup made by exportData(). */
  async importData(data) {
    if (!data || data.app !== 'shotkormo' || data.format !== 1 || typeof data.tables !== 'object') throw new Error('Not a Shotkormo backup');
    const cols = {
      settings: ['key', 'value'],
      dhikr_log: ['day', 'dhikr_id', 'count', 'updated_at'],
      deed_log: ['id', 'day', 'deed_id', 'created_at'],
      custom_deed: ['id', 'name', 'created_at', 'archived'],
      challenge_mark: ['challenge_id', 'period_key', 'created_at'],
      community_join: ['challenge_id', 'joined_at'],
    };
    for (const t of Repo.TABLES) {
      if (!Array.isArray(data.tables[t] ?? [])) throw new Error(`Bad table ${t}`);
    }
    for (const t of Repo.TABLES) {
      await this.db.run(`DELETE FROM ${t}`);
      for (const row of data.tables[t] || []) {
        const c = cols[t];
        await this.db.run(`INSERT OR REPLACE INTO ${t} (${c.join(', ')}) VALUES (${c.map(() => '?').join(', ')})`,
          c.map((k) => row[k] ?? null));
      }
    }
  }
}
