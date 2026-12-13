import { h, icon, toast } from '../dom.js';
import { LANGS } from '../../core/i18n.js';
import { shareJson, appVersion } from '../../platform/native.js';

export async function settingsView(ctx) {
  const syncOn = await ctx.repo.getSetting('content_sync', true);
  const haptics = await ctx.repo.getSetting('haptics', true);
  const version = await appVersion();
  const contentVersion = ['references', 'dhikr', 'deeds', 'challenges'].map((n) => ctx.content.raw[n].version).join('.');

  const toggle = (label, value, onchange) => h('label', { class: 'toggle' },
    h('span', {}, label),
    h('input', { type: 'checkbox', checked: value, onchange: (e) => onchange(e.target.checked) }));

  const fileInput = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !confirm(ctx.t('settings.importConfirm'))) return;
    try {
      await ctx.repo.importData(JSON.parse(await file.text()));
      toast(ctx.t('settings.importDone'));
      ctx.reload();
    } catch { toast(ctx.t('settings.importFailed')); }
  } });

  return h('section', { class: 'view settings' },
    h('h1', {}, ctx.t('settings.title')),
    h('div', { class: 'card' }, h('h2', {}, ctx.t('settings.language')),
      h('div', { class: 'seg' }, LANGS.map((l) => h('button', {
        class: l === ctx.lang ? 'active' : '',
        onclick: async () => { await ctx.repo.setSetting('lang', l); ctx.reload(); },
      }, l === 'bn' ? 'বাংলা' : 'English')))),
    h('div', { class: 'card' },
      toggle(ctx.lang === 'bn' ? 'কম্পন (ভাইব্রেশন)' : 'Vibration', haptics, (v) => ctx.repo.setSetting('haptics', v)),
      toggle(ctx.t('settings.sync'), syncOn, (v) => ctx.repo.setSetting('content_sync', v)),
      h('button', { class: 'btn small', onclick: async () => {
        const r = await ctx.syncNow();
        toast(ctx.t({ updated: 'settings.syncUpdated', current: 'settings.syncCurrent', invalid: 'settings.syncInvalid' }[r.status] || 'settings.syncOffline'));
      } }, icon('refresh', 18), ctx.t('settings.syncNow'))),
    h('div', { class: 'card' }, h('h2', {}, ctx.t('settings.backup')),
      h('div', { class: 'row' },
        h('button', { class: 'btn small', onclick: async () => {
          try {
            const data = await ctx.repo.exportData();
            await shareJson(JSON.stringify(data, null, 1), `shotkormo-backup-${data.exportedAt.slice(0, 10)}.json`, ctx.t('settings.export'));
          } catch (e) { if (!/cancel/i.test(String(e?.message))) toast(ctx.t('common.error')); }
        } }, ctx.t('settings.export')),
        h('button', { class: 'btn small', onclick: () => fileInput.click() }, ctx.t('settings.import')), fileInput)),
    h('div', { class: 'card' }, h('h2', {}, ctx.t('settings.privacy')), h('p', { class: 'muted' }, ctx.t('settings.privacyText'))),
    h('div', { class: 'card about' }, h('h2', {}, ctx.t('settings.about')),
      h('p', { class: 'brand' }, 'সৎকর্ম | SHOTKORMO'),
      h('p', { class: 'muted' }, 'প্রতিদিন একটু ভালো কাজ।'),
      h('p', {}, ctx.t('settings.builtBy')),
      h('p', {}, h('a', { href: 'https://efajtahamid.monster', target: '_blank', rel: 'noopener' }, ctx.t('settings.portfolio')), ' · ',
        h('a', { href: 'https://thecodebros.xyz', target: '_blank', rel: 'noopener' }, ctx.t('settings.agency'))),
      h('p', { class: 'small muted' }, `${ctx.t('settings.version')} ${version} · ${ctx.t('settings.contentVersion')} ${contentVersion}`)));
}
