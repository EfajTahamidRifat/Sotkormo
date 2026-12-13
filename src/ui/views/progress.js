import { h, icon, toast } from '../dom.js';
import { dayKey, lastNDays } from '../../core/date.js';
import { currentStreak, bestStreak } from '../../core/stats.js';
import { shareProgressCard } from '../share-card.js';

export async function progressView(ctx) {
  const days = lastNDays(14);
  const activity = await ctx.repo.activityByDay(days[0], days[days.length - 1]);
  const active = await ctx.repo.activeDays();
  const life = await ctx.repo.lifetime();
  const max = Math.max(1, ...days.map((d) => (activity[d]?.deeds || 0) * 10 + (activity[d]?.dhikr || 0)));

  const bars = h('div', { class: 'chart', role: 'img', 'aria-label': ctx.t('prog.last14') },
    days.map((d) => {
      const a = activity[d] || { dhikr: 0, deeds: 0 };
      const v = a.deeds * 10 + a.dhikr;
      return h('div', { class: `col ${d === dayKey() ? 'today' : ''}`, title: d },
        h('span', { class: 'fill', style: { height: `${Math.round((v / max) * 100)}%` } }),
        h('small', {}, ctx.n(Number(d.slice(8)))));
    }));

  const stat = (v, l) => h('div', { class: 'stat' }, h('strong', {}, v), h('span', {}, l));
  return h('section', { class: 'view progress' },
    h('h1', {}, ctx.t('prog.title')),
    h('p', { class: 'small muted' }, ctx.t('prog.private')),
    h('div', { class: 'stats3' },
      stat(ctx.n(currentStreak(active)), ctx.t('prog.current')),
      stat(ctx.n(bestStreak(active)), ctx.t('prog.best')),
      stat(ctx.n(active.length), ctx.t('prog.activeDays'))),
    h('div', { class: 'stats3 two' },
      stat(ctx.n(life.dhikr), ctx.t('prog.totalDhikr')),
      stat(ctx.n(life.deeds), ctx.t('prog.totalDeeds'))),
    h('div', { class: 'card' }, h('h2', {}, ctx.t('prog.last14')), bars),
    h('button', { class: 'btn primary wide', onclick: async () => {
      try { await shareProgressCard(ctx); } catch (e) { if (!/cancel/i.test(String(e?.message))) toast(ctx.t('common.error')); }
    } }, icon('share'), ctx.t('prog.share')),
    h('p', { class: 'small muted center' }, ctx.t('prog.rewardNote')));
}
