import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateContent } from '../src/core/content-validate.js';
import { chooseContent, syncContent, indexContent } from '../src/core/content.js';
import { freshRepo, loadBundled } from './helpers.mjs';

const clone = (x) => structuredClone(x);

test('bundled content is valid', () => {
  assert.deepEqual(validateContent(loadBundled()), []);
});

test('every Quran reference has Arabic text and a surah in range', () => {
  for (const r of loadBundled().references.references.filter((x) => x.kind === 'quran')) {
    assert.ok(r.arabic && r.quran.surah >= 1 && r.quran.surah <= 114, r.id);
  }
});

test('Arabic text comes with Bengali and English pronunciation', () => {
  const b = loadBundled();
  const bnScript = /[\u0980-\u09FF]/;
  for (const d of b.dhikr.dhikr) {
    assert.ok(bnScript.test(d.transliteration.bn), d.id);
    assert.ok(/^[A-Za-z]/.test(d.transliteration.en), d.id);
  }
  for (const r of b.references.references.filter((x) => x.arabic)) {
    assert.ok(r.pronunciation && bnScript.test(r.pronunciation.bn), r.id);
  }
  const broken = clone(b);
  delete broken.references.references.find((x) => x.arabic).pronunciation;
  assert.ok(validateContent(broken).some((e) => e.includes('pronunciation')));
});

test('validation catches broken cross references', () => {
  const b = clone(loadBundled());
  b.dhikr.dhikr[0].refs = ['does-not-exist'];
  b.challenges.challenges[0].goal = { kind: 'dhikr', dhikrId: 'nope', target: 1 };
  const errors = validateContent(b);
  assert.ok(errors.some((e) => e.includes('unknown reference')));
  assert.ok(errors.some((e) => e.includes('unknown dhikrId')));
});

test('validation catches schema errors', () => {
  const b = clone(loadBundled());
  delete b.deeds.deeds[0].name.bn;
  b.references.references[0].extra = 1;
  const errors = validateContent(b);
  assert.ok(errors.some((e) => e.includes('missing "bn"')));
  assert.ok(errors.some((e) => e.includes('unexpected "extra"')));
});

test('chooseContent prefers newer valid downloads only', () => {
  const bundled = loadBundled();
  const newer = clone(bundled);
  newer.challenges.version = 2;
  assert.equal(chooseContent(bundled, newer), newer);
  assert.equal(chooseContent(bundled, clone(bundled)), bundled);
  const broken = clone(newer);
  broken.dhikr.dhikr = [];
  assert.equal(chooseContent(bundled, broken), bundled);
  assert.equal(chooseContent(bundled, {}), bundled);
});

test('sync works offline: failure keeps bundled content', async () => {
  const repo = await freshRepo();
  const failing = async () => { throw new Error('no network'); };
  const r = await syncContent({ repo, current: loadBundled(), fetchFn: failing, force: true });
  assert.equal(r.status, 'offline');
  assert.deepEqual(await repo.cachedContent(), {});
});

test('sync stores a newer valid download and rejects invalid ones', async () => {
  const bundled = loadBundled();
  const remote = clone(bundled);
  remote.challenges.version = 5;
  const files = { 'manifest.json': { schema: 1, version: 2, files: ['references.json', 'dhikr.json', 'deeds.json', 'challenges.json'] } };
  for (const n of Object.keys(remote)) files[`${n}.json`] = remote[n];
  const fakeFetch = async (url) => {
    const name = url.split('/').pop().split('?')[0];
    return { ok: !!files[name], status: files[name] ? 200 : 404, json: async () => structuredClone(files[name]) };
  };
  const repo = await freshRepo();
  const r = await syncContent({ repo, current: bundled, fetchFn: fakeFetch, force: true, base: 'https://x/' });
  assert.equal(r.status, 'updated');
  assert.equal((await repo.cachedContent()).challenges.version, 5);

  files['dhikr.json'] = { schema: 1, version: 9, dhikr: 'bad' };
  const r2 = await syncContent({ repo, current: bundled, fetchFn: fakeFetch, force: true, base: 'https://x/' });
  assert.equal(r2.status, 'invalid');
  // a skipped sync inside the interval
  const r3 = await syncContent({ repo, current: bundled, fetchFn: fakeFetch, base: 'https://x/' });
  assert.equal(r3.status, 'skipped');
});

test('indexContent builds lookups', () => {
  const ix = indexContent(loadBundled());
  assert.ok(ix.dhikrById.salawat);
  assert.ok(ix.refs['muslim-408']);
});
