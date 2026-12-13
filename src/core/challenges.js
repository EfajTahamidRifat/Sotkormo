import { dayKey, weekKey, startOfWeek, addDays, pickForPeriod } from './date.js';

/** The challenges active on `today`, each with its period { key, from, to }. */
export function activeChallenges(content, today = new Date()) {
  const all = content.challenges.challenges;
  const day = dayKey(today);
  const week = weekKey(today);
  const weekFrom = dayKey(startOfWeek(today));
  const weekTo = dayKey(addDays(startOfWeek(today), 6));
  const daily = pickForPeriod(all.filter((c) => c.type === 'daily'), content.challenges.dailyCount, day, 'daily')
    .map((c) => ({ ...c, period: { key: day, from: day, to: day } }));
  const weekly = pickForPeriod(all.filter((c) => c.type === 'weekly'), content.challenges.weeklyCount, week, 'weekly')
    .map((c) => ({ ...c, period: { key: week, from: weekFrom, to: weekTo } }));
  const community = all
    .filter((c) => c.type === 'community' && c.end >= day)
    .sort((a, b) => (a.start < b.start ? -1 : 1))
    .map((c) => ({ ...c, period: { key: c.id, from: c.start, to: c.end }, upcoming: c.start > day }));
  return { daily, weekly, community };
}

/** Progress { value, target, done } for one challenge in its period. */
export async function challengeProgress(repo, ch) {
  const { from, to, key } = ch.period;
  const g = ch.goal;
  if (g.kind === 'manual') {
    const done = await repo.isMarked(ch.id, key);
    return { value: done ? 1 : 0, target: 1, done };
  }
  let value = 0;
  if (g.kind === 'dhikr') value = (await repo.dhikrTotals(from, to))[g.dhikrId] || 0;
  else if (g.kind === 'deed') value = (await repo.deedCounts(from, to))[g.deedId] || 0;
  else if (g.kind === 'deeds_total') value = Object.values(await repo.deedCounts(from, to)).reduce((a, b) => a + b, 0);
  return { value, target: g.target, done: value >= g.target };
}
