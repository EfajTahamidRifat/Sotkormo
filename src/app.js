// App entry: opens the database, loads content (bundled, or a newer cached
// download), then renders the router.
import './styles.css';
import { Database } from './core/db.js';
import { Repo } from './core/repo.js';
import { t, formatNumber, formatDay, defaultLang } from './core/i18n.js';
import { chooseContent, syncContent, indexContent } from './core/content.js';
import { h, icon } from './ui/dom.js';
import { homeView } from './ui/views/home.js';
import { dhikrView, flushDhikr } from './ui/views/dhikr.js';
import { deedsView } from './ui/views/deeds.js';
import { challengesView } from './ui/views/challenges.js';
import { progressView } from './ui/views/progress.js';
import { settingsView } from './ui/views/settings.js';
import { isNative, openNativeDriver, onBackButton, onPause, exitApp } from './platform/native.js';
import references from '../content/references.json' with { type: 'json' };
import dhikr from '../content/dhikr.json' with { type: 'json' };
import deeds from '../content/deeds.json' with { type: 'json' };
import challenges from '../content/challenges.json' with { type: 'json' };

const BUNDLED = { references, dhikr, deeds, challenges };
const ROUTES = { home: homeView, dhikr: dhikrView, deeds: deedsView, challenges: challengesView, progress: progressView, settings: settingsView };
const TABS = ['home', 'dhikr', 'deeds', 'challenges', 'progress'];

const ctx = { route: 'home' };

async function openDb() {
  // Data lives in SQLite on the device; the app is built for Android.
  if (!isNative()) throw new Error('Please open Shotkormo on Android.');
  return openNativeDriver();
}

async function boot() {
  const db = new Database(await openDb());
  await db.migrate();
  ctx.repo = new Repo(db);
  ctx.lang = await ctx.repo.getSetting('lang', null) || defaultLang();
  ctx.content = indexContent(chooseContent(BUNDLED, await ctx.repo.cachedContent()));
  ctx.t = (k) => t(ctx.lang, k);
  ctx.n = (x) => formatNumber(x, ctx.lang);
  ctx.day = (k) => formatDay(k, ctx.lang);
  ctx.navigate = navigate;
  ctx.reload = reload;
  ctx.syncNow = () => runSync(true);

  onBackButton(() => (ctx.route === 'home' ? exitApp() : navigate('home')));
  onPause(() => flushDhikr(ctx.repo));
  window.addEventListener('hashchange', () => navigate(location.hash.slice(1) || 'home', false));

  await navigate(location.hash.slice(1) || 'home', false);
  document.getElementById('splash')?.remove();
  runSync(false);
}

async function runSync(force) {
  if (!force && !(await ctx.repo.getSetting('content_sync', true))) return { status: 'skipped' };
  const r = await syncContent({ repo: ctx.repo, current: ctx.content.raw, force });
  if (r.status === 'updated') {
    ctx.content = indexContent(r.bundle);
    if (ctx.route !== 'dhikr') await render();
  }
  return r;
}

async function reload() {
  ctx.lang = await ctx.repo.getSetting('lang', null) || defaultLang();
  await render();
}

async function navigate(route, push = true) {
  if (!ROUTES[route]) route = 'home';
  if (ctx.route === 'dhikr' && route !== 'dhikr') await flushDhikr(ctx.repo);
  ctx.route = route;
  if (push && location.hash !== `#${route}`) history.replaceState(null, '', `#${route}`);
  await render();
}

async function render() {
  document.documentElement.lang = ctx.lang;
  const app = document.getElementById('app');
  let view;
  try {
    view = await ROUTES[ctx.route](ctx);
  } catch (e) {
    console.error(e);
    view = h('section', { class: 'view' }, h('p', {}, ctx.t('common.error')));
  }
  const header = h('header', { class: 'topbar' },
    ctx.route === 'settings'
      ? h('button', { class: 'icon-btn', 'aria-label': ctx.t('nav.home'), onclick: () => navigate('home') }, icon('back'))
      : h('span', { class: 'logo' }, 'সৎকর্ম'),
    h('span', { class: 'topbar-title' }, ctx.route === 'home' ? ctx.t('app.tagline') : ctx.t(ctx.route === 'settings' ? 'settings.title' : `nav.${ctx.route}`)),
    h('button', { class: 'icon-btn', 'aria-label': ctx.t('settings.title'), onclick: () => navigate('settings') }, icon('settings')));
  const nav = h('nav', { class: 'tabs' }, TABS.map((r) => h('button', {
    class: r === ctx.route ? 'active' : '', 'aria-current': r === ctx.route ? 'page' : null, onclick: () => navigate(r),
  }, icon(r), h('span', {}, ctx.t(`nav.${r}`)))));
  app.replaceChildren(header, h('main', { id: 'main' }, view), nav);
  document.getElementById('main').scrollTop = 0;
}

boot().catch((e) => {
  console.error(e);
  document.getElementById('app').textContent = `Shotkormo could not start: ${e?.message || e}`;
});
