import { h, icon } from '../dom.js';
import { activeChallenges, challengeProgress } from '../../core/challenges.js';
import { refButton, progressBar } from '../common.js';
import { successHaptic } from '../../platform/native.js';

export async function challengesView(ctx) {
  const root = h('section', { class: 'view challenges' });

  async function card(ch, joined) {
    const p = await challengeProgress(ctx.repo, ch);
    const isCommunity = ch.type === 'community';
    const actions = [];
    if (ch.goal.kind === 'manual' && !ch.upcoming) {
      actions.push(h('button', { class: `btn small ${p.done ? '' : 'primary'}`, onclick: async () => {
        await ctx.repo.setMarked(ch.id, ch.period.key, !p.done);
        if (!p.done) successHaptic();
        render();
      } }, p.done ? ctx.t('ch.markUndone') : ctx.t('ch.markDone')));
    }
    if (isCommunity) {
      actions.push(h('button', { class: `btn small ${joined ? '' : 'primary'}`, onclick: async () => {
        await ctx.repo.setJoined(ch.id, !joined);
        render();
      } }, joined ? ctx.t('ch.leave') : ctx.t('ch.join')));
    }
    const showProgress = ch.goal.kind !== 'manual' && (!isCommunity || joined) && !ch.upcoming;
    return h('div', { class: `challenge ${p.done && (!isCommunity || joined) ? 'done' : ''}` },
      h('div', { class: 'challenge-head' },
        h('h3', {}, ch.title[ctx.lang]),
        p.done && (!isCommunity || joined) ? h('span', { class: 'badge ok' }, icon('check', 14), ctx.t('ch.done')) : null,
        isCommunity && joined ? h('span', { class: 'badge' }, ctx.t('ch.joined')) : null),
      ch.description ? h('p', { class: 'muted' }, ch.description[ctx.lang]) : null,
      isCommunity ? h('p', { class: 'small muted' }, ch.upcoming
        ? `${ctx.t('ch.upcoming')}: ${ctx.day(ch.start)}`
        : `${ctx.t('ch.ends')}: ${ctx.day(ch.end)}`) : null,
      showProgress ? h('div', { class: 'progress-line' }, progressBar(p.value, p.target),
        h('small', {}, `${ctx.n(Math.min(p.value, p.target))} / ${ctx.n(p.target)}`)) : null,
      h('div', { class: 'row' }, refButton(ctx, ch.refs), ...actions));
  }

  async function render() {
    const { daily, weekly, community } = activeChallenges(ctx.content.raw);
    const joined = await ctx.repo.joinedCommunity();
    root.replaceChildren(
      h('h1', {}, ctx.t('nav.challenges')),
      h('div', { class: 'card' }, h('h2', {}, ctx.t('ch.daily')), await Promise.all(daily.map((c) => card(c)))),
      h('div', { class: 'card' }, h('h2', {}, ctx.t('ch.weekly')), await Promise.all(weekly.map((c) => card(c)))),
      h('div', { class: 'card' }, h('h2', {}, ctx.t('ch.community')),
        h('p', { class: 'small muted' }, ctx.t('ch.communityNote')),
        community.length ? await Promise.all(community.map((c) => card(c, joined.has(c.id)))) : h('p', { class: 'muted' }, ctx.t('ch.none'))));
  }

  await render();
  return root;
}
