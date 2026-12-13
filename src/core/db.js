// Thin database wrapper over a driver:
//   driver.exec(sql)            -> run one or more statements
//   driver.run(sql, params)     -> { changes }
//   driver.all(sql, params)     -> rows (array of plain objects)
import { MIGRATIONS } from './migrations.js';

export class Database {
  constructor(driver) { this.driver = driver; }

  exec(sql) { return this.driver.exec(sql); }
  run(sql, params = []) { return this.driver.run(sql, params); }
  all(sql, params = []) { return this.driver.all(sql, params); }
  async get(sql, params = []) { return (await this.all(sql, params))[0]; }

  async schemaVersion() {
    await this.exec('CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
    const row = await this.get("SELECT value FROM meta WHERE key = 'schema_version'");
    return row ? Number(row.value) : 0;
  }

  /** Applies pending migrations. Returns the list of versions applied. */
  async migrate(migrations = MIGRATIONS) {
    let current = await this.schemaVersion();
    const applied = [];
    for (const m of migrations) {
      if (m.version <= current) continue;
      await this.exec(m.sql);
      await this.run("INSERT OR REPLACE INTO meta (key, value) VALUES ('schema_version', ?)", [String(m.version)]);
      current = m.version;
      applied.push(m.version);
    }
    return applied;
  }
}
