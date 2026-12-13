import { h, icon, toast } from '../dom.js';
import { dayKey } from '../../core/date.js';
import { refButton } from '../common.js';
import { tapHaptic } from '../../platform/native.js';

export async function deedsView(ctx) {
  const today = dayKey();
  const root = h('section', { class: 'view deeds' });

  async function render() {
    const counts = await ctx.repo.deedCounts(today, today);
    const custom = await ctx.repo.customDeeds();
    const row = (id, name, refs, removable) => {
      const n = counts[id] || 0;
      return h('div', { class: `deed ${n ? 'done' : ''}` },
        h('div', { class: 'deed-main' },
          h('span', { class: 'deed-name' }, name),
          h('div', { class: 'deed-meta' },
            n ? h('span', { class: 'badge' }, `${ctx.n(n)} ${ctx.t('deeds.todayCount')}`) : null,
            refButton(ctx, refs),
            removable ? h('button', { class: 'link small', onclick: async () => { await ctx.repo.archiveCustomDeed(id); render(); } }, ctx.t('deeds.remove')) : null)),
        n ? h('button', { class: 'icon-btn', 'aria-label': ctx.t('deeds.undo'), onclick: async () => { await ctx.repo.undoDeed(id, today); render(); } }, icon('undo', 18)) : null,
        h('button', { class: 'btn small primary', onclick: async () => {
          await ctx.repo.logDeed(id, today);
          tapHaptic();
          toast(ctx.t('deeds.logged'));
          render();
        } }, icon('plus', 16), ctx.t('deeds.did')));
    };

    const input = h('input', { type: 'text', maxlength: '80', placeholder: ctx.t('deeds.addPlaceholder'), 'aria-label': ctx.t('deeds.addPlaceholder') });
    const add = async (e) => {
      e.preventDefault();
      if (!input.value.trim()) return;
      await ctx.repo.addCustomDeed(input.value);
      render();
    };

    root.replaceChildren(
      h('h1', {}, ctx.t('deeds.title')),
      ...ctx.content.categories.map((cat) => {
        const items = ctx.content.deeds.filter((d) => d.category === cat.id);
        if (!items.length) return null;
        return h('div', { class: 'card' }, h('h2', {}, cat.name[ctx.lang]),
          items.map((d) => row(d.id, d.name[ctx.lang], d.refs, false)));
      }),
      h('div', { class: 'card' }, h('h2', {}, ctx.t('deeds.mine')),
        custom.map((d) => row(d.id, d.name, [], true)),
        h('form', { class: 'add-form', onsubmit: add }, input,
          h('button', { class: 'btn small', type: 'submit' }, icon('plus', 16), ctx.t('deeds.add')))));
  }

  await render();
  return root;
}
