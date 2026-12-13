import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayKey, weekKey, pickForPeriod } from '../src/core/date.js';
import { currentStreak, bestStreak } from '../src/core/stats.js';
import { activeChallenges, challengeProgress } from '../src/core/challenges.js';
import { t, formatNumber } from '../src/core/i18n.js';
import { freshRepo, loadBundled } from './helpers.mjs';

test('date keys', () => {
  assert.equal(dayKey(new Date(2026, 11, 13)), '2026-12-13');
  assert.equal(weekKey(new Date(2026, 11, 13)), '2026-W50');
  assert.equal(weekKey(new Date(2027, 0, 1)), '2026-W53');
});

test('period picks are stable and distinct', () => {
  const items = Array.from({ length: 10 }, (_, i) => ({ id: `c${i}` }));
  const a = pickForPeriod(items, 3, '2026-12-13');
  assert.deepEqual(a, pickForPeriod([...items].reverse(), 3, '2026-12-13'));
  assert.equal(new Set(a.map((x) => x.id)).size, 3);
});

test('streaks', () => {
  const today = new Date(2026, 11, 13);
  assert.equal(currentStreak(['2026-12-11', '2026-12-12', '2026-12-13'], today), 3);
  assert.equal(currentStreak(['2026-12-11', '2026-12-12'], today), 2);
  assert.equal(currentStreak(['2026-12-10'], today), 0);
  assert.equal(bestStreak(['2026-12-01', '2026-12-02', '2026-12-05', '2026-12-06', '2026-12-07']), 3);
});

test('active challenges and progress', async () => {
  const content = loadBundled();
  const today = new Date(2026, 11, 20);
  const active = activeChallenges(content, today);
  assert.equal(active.daily.length, content.challenges.dailyCount);
  assert.equal(active.weekly.length, content.challenges.weeklyCount);
  assert.ok(active.community.some((c) => c.id === 'c-2026-12-salawat' && !c.upcoming));
  assert.ok(active.community.some((c) => c.id === 'c-2027-01-kindness' && c.upcoming));

  const repo = await freshRepo();
  const ch = active.community.find((c) => c.id === 'c-2026-12-salawat');
  await repo.addDhikr('salawat', 400, '2026-12-15');
  await repo.addDhikr('salawat', 600, '2026-12-20');
  await repo.addDhikr('salawat', 50, '2026-11-30'); // before the challenge
  assert.deepEqual(await challengeProgress(repo, ch), { value: 1000, target: 1000, done: true });

  const manual = { id: 'd-quran-page', goal: { kind: 'manual' }, period: { key: '2026-12-20', from: '2026-12-20', to: '2026-12-20' } };
  assert.equal((await challengeProgress(repo, manual)).done, false);
  await repo.setMarked('d-quran-page', '2026-12-20', true);
  assert.equal((await challengeProgress(repo, manual)).done, true);
});

test('i18n', () => {
  assert.equal(formatNumber(1234, 'bn'), '১,২৩৪');
  assert.equal(formatNumber(1234, 'en'), '1,234');
  assert.notEqual(t('en', 'nav.home'), t('bn', 'nav.home'));
});

test('every UI string exists in both languages', async () => {
  const { STRINGS } = await import('../src/core/i18n.js');
  assert.deepEqual(Object.keys(STRINGS.bn).sort(), Object.keys(STRINGS.en).sort());
});
