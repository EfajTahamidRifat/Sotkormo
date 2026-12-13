import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { Database } from '../src/core/db.js';
import { Repo } from '../src/core/repo.js';

/** Test driver backed by Node's built-in SQLite (same SQL as the app). */
export function nodeDriver(path = ':memory:') {
  const db = new DatabaseSync(path);
  const norm = (rows) => rows.map((r) => ({ ...r }));
  return {
    raw: db,
    async exec(sql) { db.exec(sql); },
    async run(sql, params = []) { const r = db.prepare(sql).run(...params); return { changes: Number(r.changes) }; },
    async all(sql, params = []) { return norm(db.prepare(sql).all(...params)); },
    close() { db.close(); },
  };
}

export async function freshRepo(path) {
  const db = new Database(nodeDriver(path));
  await db.migrate();
  return new Repo(db);
}

export function loadBundled() {
  const read = (n) => JSON.parse(readFileSync(new URL(`../content/${n}.json`, import.meta.url), 'utf8'));
  return { references: read('references'), dhikr: read('dhikr'), deeds: read('deeds'), challenges: read('challenges') };
}
