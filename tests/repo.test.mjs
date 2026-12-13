import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Database } from '../src/core/db.js';
import { Repo } from '../src/core/repo.js';
import { nodeDriver, freshRepo } from './helpers.mjs';

test('dhikr counts add up per day and never go below zero', async () => {
  const repo = await freshRepo();
  assert.equal(await repo.addDhikr('salawat', 1, '2026-12-13'), 1);
  assert.equal(await repo.addDhikr('salawat', 5, '2026-12-13'), 6);
  assert.equal(await repo.addDhikr('salawat', -10, '2026-12-13'), 0);
  await repo.addDhikr('salawat', 3, '2026-12-14');
  assert.deepEqual(await repo.dhikrTotals('2026-12-01', '2026-12-31'), { salawat: 3 });
});

test('deeds log and undo', async () => {
  const repo = await freshRepo();
  await repo.logDeed('smile', '2026-12-13');
  await repo.logDeed('smile', '2026-12-13');
  await repo.logDeed('salam', '2026-12-13');
  await repo.undoDeed('smile', '2026-12-13');
  assert.deepEqual(await repo.deedCounts('2026-12-13', '2026-12-13'), { smile: 1, salam: 1 });
});

test('custom deeds', async () => {
  const repo = await freshRepo();
  const id = await repo.addCustomDeed('  Watered the plants ');
  assert.deepEqual((await repo.customDeeds()).map((d) => d.name), ['Watered the plants']);
  await repo.archiveCustomDeed(id);
  assert.equal((await repo.customDeeds()).length, 0);
  await assert.rejects(repo.addCustomDeed('   '));
});

test('data survives reopening the database (app update)', async () => {
  const path = join(mkdtempSync(join(tmpdir(), 'sk-')), 'test.db');
  const a = await freshRepo(path);
  await a.addDhikr('subhanallah', 33, '2026-12-13');
  await a.setSetting('lang', 'bn');
  a.db.driver.close();

  const db = new Database(nodeDriver(path));
  assert.deepEqual(await db.migrate(), []); // nothing re-applied
  const b = new Repo(db);
  assert.equal(await b.dhikrCount('subhanallah', '2026-12-13'), 33);
  assert.equal(await b.getSetting('lang'), 'bn');
});

test('new migrations apply on top of existing data', async () => {
  const path = join(mkdtempSync(join(tmpdir(), 'sk-')), 'm.db');
  const a = await freshRepo(path);
  await a.logDeed('smile', '2026-12-13');
  a.db.driver.close();
  const db = new Database(nodeDriver(path));
  const { MIGRATIONS } = await import('../src/core/migrations.js');
  const applied = await db.migrate([...MIGRATIONS, { version: 99, sql: 'ALTER TABLE deed_log ADD COLUMN note TEXT' }]);
  assert.deepEqual(applied, [99]);
  assert.equal((await db.all('SELECT deed_id, note FROM deed_log'))[0].deed_id, 'smile');
});

test('export and import round-trip', async () => {
  const a = await freshRepo();
  await a.addDhikr('salawat', 7, '2026-12-13');
  await a.logDeed('charity', '2026-12-13');
  await a.addCustomDeed('Planted a tree');
  await a.setJoined('c-2026-12-salawat', true);
  const backup = JSON.parse(JSON.stringify(await a.exportData()));

  const b = await freshRepo();
  await b.logDeed('smile', '2026-12-01');
  await b.importData(backup);
  assert.equal(await b.dhikrCount('salawat', '2026-12-13'), 7);
  assert.deepEqual(await b.deedCounts('2026-12-01', '2026-12-31'), { charity: 1 });
  assert.ok((await b.joinedCommunity()).has('c-2026-12-salawat'));
  await assert.rejects(b.importData({ app: 'other' }));
});
