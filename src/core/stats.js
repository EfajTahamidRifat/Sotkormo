import { dayKey, addDays, parseDayKey } from './date.js';

/** Current streak: consecutive active days ending today (or yesterday, if today has nothing yet). */
export function currentStreak(activeDays, today = new Date()) {
  const set = new Set(activeDays);
  let d = today;
  if (!set.has(dayKey(d))) d = addDays(d, -1);
  let n = 0;
  while (set.has(dayKey(d))) { n++; d = addDays(d, -1); }
  return n;
}

export function bestStreak(activeDays) {
  const days = [...new Set(activeDays)].sort();
  let best = 0, run = 0, prev = null;
  for (const k of days) {
    run = prev && dayKey(addDays(parseDayKey(prev), 1)) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  return best;
}
