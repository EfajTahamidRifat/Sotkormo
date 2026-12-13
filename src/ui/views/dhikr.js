import { h, icon, sheet } from '../dom.js';
import { dayKey } from '../../core/date.js';
import { refButton } from '../common.js';
import { tapHaptic, successHaptic } from '../../platform/native.js';

// Taps are counted instantly on screen and written to SQLite in small batches.
let pending = 0;
let pendingId = null;
let flushTimer = null;

export async function flushDhikr(repo) {
  clearTimeout(flushTimer);
  if (!pending || !pendingId) return;
  const delta = pending, id = pendingId;
  pending = 0;
  await repo.addDhikr(id, delta, dayKey());
}

export async function dhikrView(ctx) {
  await flushDhikr(ctx.repo);
  const list = ctx.content.dhikr;
  let current = ctx.content.dhikrById[await ctx.repo.getSetting('dhikr_current', list[0].id)] || list[0];
  let session = 0;
  let today = await ctx.repo.dhikrCount(current.id);
  const haptics = await ctx.repo.getSetting('haptics', true);

  const arabic = h('p', { class: 'arabic big', lang: 'ar', dir: 'rtl' });
  const translit = h('p', { class: 'translit' });
  const meaning = h('p', { class: 'muted' });
  const refSlot = h('div', {});
  const countEl = h('div', { class: 'count' });
  const targetEl = h('div', { class: 'target' });
  const todayEl = h('span', {});
  const ring = h('circle', {});
  const reached = h('p', { class: 'reached', hidden: true }, ctx.t('dhikr.reached'));

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 120 120');
  svg.classList.add('ring');
  const bg = document.createElementNS(svgNS, 'circle');
  const fg = document.createElementNS(svgNS, 'circle');
  for (const c of [bg, fg]) { c.setAttribute('cx', '60'); c.setAttribute('cy', '60'); c.setAttribute('r', '54'); }
  bg.classList.add('ring-bg'); fg.classList.add('ring-fg');
  svg.append(bg, fg);
  const CIRC = 2 * Math.PI * 54;
  fg.style.strokeDasharray = `${CIRC}`;
  void ring;

  function target() { return current.defaultTarget; }
  function render() {
    arabic.textContent = current.arabic;
    translit.textContent = current.transliteration[ctx.lang];
    meaning.textContent = current.meaning[ctx.lang];
    refSlot.replaceChildren(refButton(ctx, current.refs) || '');
    countEl.textContent = ctx.n(session);
    targetEl.textContent = `${ctx.t('dhikr.target')} ${ctx.n(target())}`;
    todayEl.textContent = `${ctx.t('dhikr.today')}: ${ctx.n(today)}`;
    const frac = (session % target()) / target();
    const full = session > 0 && session % target() === 0;
    fg.style.strokeDashoffset = `${CIRC * (1 - (full ? 1 : frac))}`;
    reached.hidden = !(session >= target());
  }

  function change(delta) {
    if (delta < 0 && session === 0) return;
    session = Math.max(0, session + delta);
    today = Math.max(0, today + delta);
    pending += delta;
    pendingId = current.id;
    clearTimeout(flushTimer);
    flushTimer = setTimeout(() => flushDhikr(ctx.repo), 600);
    if (delta > 0 && haptics) (session % target() === 0 ? successHaptic() : tapHaptic());
    render();
  }

  async function select(item) {
    await flushDhikr(ctx.repo);
    current = item;
    session = 0;
    today = await ctx.repo.dhikrCount(item.id);
    await ctx.repo.setSetting('dhikr_current', item.id);
    render();
  }

  function chooser() {
    const s = sheet(ctx.t('dhikr.choose'), h('div', { class: 'list' }, list.map((d) =>
      h('button', { class: `list-item ${d.id === current.id ? 'active' : ''}`, onclick: () => { s.remove(); select(d); } },
        h('span', { class: 'arabic', lang: 'ar', dir: 'rtl' }, d.arabic),
        h('span', {}, d.transliteration[ctx.lang]),
        h('small', { class: 'muted' }, d.meaning[ctx.lang])))), ctx.t('common.close'));
  }

  const tapArea = h('button', {
    class: 'tap', 'aria-label': ctx.t('dhikr.tap'),
    onpointerdown: (e) => { e.preventDefault(); change(1); },
    onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); change(1); } },
  }, svg, h('div', { class: 'tap-inner' }, countEl, targetEl));

  render();
  return h('section', { class: 'view dhikr' },
    h('button', { class: 'dhikr-head', onclick: chooser },
      arabic, translit, meaning, h('span', { class: 'chip' }, ctx.t('dhikr.choose'))),
    refSlot,
    tapArea,
    reached,
    h('p', { class: 'muted center' }, ctx.t('dhikr.tap')),
    h('div', { class: 'row center' },
      h('button', { class: 'btn small', onclick: () => change(-1) }, icon('undo', 18), ctx.t('dhikr.undo')),
      todayEl,
      h('button', { class: 'btn small', onclick: () => { session = 0; render(); } }, icon('refresh', 18), ctx.t('dhikr.reset'))));
}
