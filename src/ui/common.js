import { h, icon, sheet } from './dom.js';

/** Small "Source" link that opens the full Quran/Hadith reference. */
export function refButton(ctx, refIds) {
  const refs = (refIds || []).map((id) => ctx.content.refs[id]).filter(Boolean);
  if (!refs.length) return null;
  return h('button', {
    class: 'ref-btn',
    onclick: (e) => { e.stopPropagation(); showRefs(ctx, refs); },
  }, icon('book', 16), ctx.t('common.source'));
}

export function refCard(ctx, r) {
  return h('figure', { class: 'ref' },
    r.arabic ? h('p', { class: 'arabic', lang: 'ar', dir: 'rtl' }, r.arabic) : null,
    r.pronunciation ? h('p', { class: 'translit' }, r.pronunciation[ctx.lang]) : null,
    h('blockquote', {}, r.text[ctx.lang]),
    h('figcaption', {}, r.source[ctx.lang]));
}

export function showRefs(ctx, refs) {
  sheet(ctx.t('common.source'), h('div', { class: 'stack' }, refs.map((r) => refCard(ctx, r))), ctx.t('common.close'));
}

export function progressBar(value, target) {
  const pct = Math.min(100, Math.round((value / Math.max(1, target)) * 100));
  return h('div', { class: 'bar', role: 'progressbar', 'aria-valuenow': pct, 'aria-valuemin': 0, 'aria-valuemax': 100 },
    h('span', { style: { width: `${pct}%` } }));
}
