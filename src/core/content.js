// Content = Islamic texts and challenges. The app ships with a bundled copy
// (works fully offline). When online, it can download newer versions from the
// GitHub repository; a download is used only if it passes full validation.
import { validateContent, validateManifest, CONTENT_FILES, SUPPORTED_SCHEMA } from './content-validate.js';

export const REMOTE_BASE = 'https://raw.githubusercontent.com/EfajTahamidRifat/sotkormo/HEAD/content/';
const SYNC_EVERY_MS = 12 * 60 * 60 * 1000;

/** Picks the newest valid content: cached download if newer than bundled, else bundled. */
export function chooseContent(bundled, cached) {
  const usable = cached && CONTENT_FILES.every((n) => cached[n]) && validateContent(cached).length === 0;
  if (!usable) return bundled;
  const newer = CONTENT_FILES.some((n) => cached[n].version > bundled[n].version);
  const older = CONTENT_FILES.some((n) => cached[n].version < bundled[n].version);
  return newer && !older ? cached : bundled;
}

async function fetchJson(fetchFn, url, timeoutMs) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    const res = await fetchFn(url, { signal: ctrl?.signal, cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return await res.json();
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Downloads newer content if available. Never throws; returns
 * { status: 'updated' | 'current' | 'skipped' | 'invalid' | 'offline', bundle? }.
 */
export async function syncContent({ repo, current, fetchFn = globalThis.fetch, force = false, timeoutMs = 8000, base = REMOTE_BASE }) {
  try {
    const last = await repo.getSetting('content_last_sync', 0);
    if (!force && Date.now() - last < SYNC_EVERY_MS) return { status: 'skipped' };
    const manifest = await fetchJson(fetchFn, `${base}manifest.json?t=${Date.now()}`, timeoutMs);
    if (validateManifest(manifest).length || manifest.schema > SUPPORTED_SCHEMA) return { status: 'invalid' };
    const bundle = {};
    for (const name of CONTENT_FILES) bundle[name] = await fetchJson(fetchFn, `${base}${name}.json?v=${manifest.version}`, timeoutMs);
    await repo.setSetting('content_last_sync', Date.now());
    if (validateContent(bundle).length) return { status: 'invalid' };
    const chosen = chooseContent(current, bundle);
    if (chosen !== bundle) return { status: 'current' };
    await repo.saveContent(bundle);
    return { status: 'updated', bundle };
  } catch {
    return { status: 'offline' };
  }
}

/** Index content by id for quick lookups. */
export function indexContent(c) {
  const map = (list) => Object.fromEntries(list.map((x) => [x.id, x]));
  return {
    raw: c,
    refs: map(c.references.references),
    dhikr: c.dhikr.dhikr,
    dhikrById: map(c.dhikr.dhikr),
    categories: c.deeds.categories,
    deeds: c.deeds.deeds,
    deedById: map(c.deeds.deeds),
    challenges: c.challenges,
  };
}
