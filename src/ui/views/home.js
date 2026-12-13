import { h, icon } from '../dom.js';
import { dayKey, hash32 } from '../../core/date.js';
import { currentStreak } from '../../core/stats.js';
import { activeChallenges, challengeProgress } from '../../core/challenges.js';
import { refCard, progressBar } from '../common.js';

export async function homeView(ctx) {
  const today = dayKey();
  const act = (await ctx.repo.activityByDay(today, today))[today] || { dhikr: 0, deeds: 0 };
  const streak = currentStreak(await ctx.repo.activeDays());
  const reminders = ctx.content.raw.references.references.filter((r) => r.reminder);
  const reminder = reminders[hash32(today) % reminders.length];
  const { daily } = activeChallenges(ctx.content.raw);

  const challengeRows = await Promise.all(daily.map(async (ch) => {
    const p = await challengeProgress(ctx.repo, ch);
    return h('div', { class: `mini-ch ${p.done ? 'done' : ''}` },
      h('div', { class: 'mini-ch-title' }, p.done ? icon('check', 16) : null, ch.title[ctx.lang]),
      ch.goal.kind === 'manual' ? null : h('small', {}, `${ctx.n(Math.min(p.value, p.target))} / ${ctx.n(p.target)}`),
      ch.goal.kind === 'manual' ? null : progressBar(p.value, p.target));
  }));

  return h('section', { class: 'view home' },
    h('div', { class: 'hero' },
      h('p', { class: 'muted' }, ctx.t('home.greeting')),
      h('h1', {}, ctx.t('app.name')),
      h('p', { class: 'tagline' }, ctx.t('app.tagline'))),
    h('div', { class: 'stats3' },
      stat(ctx.n(act.dhikr), ctx.t('home.dhikrToday')),
      stat(ctx.n(act.deeds), ctx.t('home.deedsToday')),
      stat(ctx.n(streak), ctx.t('home.streak'))),
    h('div', { class: 'quick' },
      h('button', { class: 'btn primary', onclick: () => ctx.navigate('dhikr') }, icon('dhikr'), ctx.t('home.quickDhikr')),
      h('button', { class: 'btn', onclick: () => ctx.navigate('deeds') }, icon('deeds'), ctx.t('home.quickDeed'))),
    h('div', { class: 'card' },
      h('div', { class: 'card-head' }, h('h2', {}, ctx.t('home.todayChallenges')),
        h('button', { class: 'link', onclick: () => ctx.navigate('challenges') }, ctx.t('home.seeAll'))),
      challengeRows),
    reminder ? h('div', { class: 'card' }, h('h2', {}, ctx.t('home.reminder')), refCard(ctx, reminder)) : null);
}

function stat(value, label) {
  return h('div', { class: 'stat' }, h('strong', {}, value), h('span', {}, label));
}
