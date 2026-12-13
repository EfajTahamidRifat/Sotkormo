// Validates a full content bundle: JSON schemas first, then cross-references
// (every ref, dhikr and deed id used must exist; ids must be unique).
import { createSchemaValidator } from './schema.js';
import common from '../../content/schema/common.schema.json' with { type: 'json' };
import references from '../../content/schema/references.schema.json' with { type: 'json' };
import dhikr from '../../content/schema/dhikr.schema.json' with { type: 'json' };
import deeds from '../../content/schema/deeds.schema.json' with { type: 'json' };
import challenges from '../../content/schema/challenges.schema.json' with { type: 'json' };
import manifest from '../../content/schema/manifest.schema.json' with { type: 'json' };

export const SUPPORTED_SCHEMA = 1;
export const CONTENT_FILES = ['references', 'dhikr', 'deeds', 'challenges'];

const validateSchema = createSchemaValidator([common, references, dhikr, deeds, challenges, manifest]);

export function validateManifest(m) {
  return validateSchema('manifest', m);
}

function uniqueIds(list, label, errors) {
  const seen = new Set();
  for (const item of list || []) {
    if (seen.has(item.id)) errors.push(`${label}: duplicate id "${item.id}"`);
    seen.add(item.id);
  }
  return seen;
}

/** bundle = { references, dhikr, deeds, challenges } (parsed JSON). Returns error strings. */
export function validateContent(bundle) {
  const errors = [];
  for (const name of CONTENT_FILES) {
    if (!bundle[name]) { errors.push(`${name}: missing`); continue; }
    errors.push(...validateSchema(name, bundle[name]));
    if (bundle[name].schema > SUPPORTED_SCHEMA) errors.push(`${name}: schema ${bundle[name].schema} is newer than this app supports`);
  }
  if (errors.length) return errors;

  const refIds = uniqueIds(bundle.references.references, 'references', errors);
  const dhikrIds = uniqueIds(bundle.dhikr.dhikr, 'dhikr', errors);
  const deedIds = uniqueIds(bundle.deeds.deeds, 'deeds', errors);
  const catIds = uniqueIds(bundle.deeds.categories, 'categories', errors);
  uniqueIds(bundle.challenges.challenges, 'challenges', errors);

  const checkRefs = (refs, where) => {
    for (const r of refs || []) if (!refIds.has(r)) errors.push(`${where}: unknown reference "${r}"`);
  };

  for (const r of bundle.references.references) {
    if (r.kind === 'quran' && !r.quran) errors.push(`references.${r.id}: quran reference needs "quran"`);
    if (r.kind === 'hadith' && !r.hadith) errors.push(`references.${r.id}: hadith reference needs "hadith"`);
    if (r.kind === 'quran' && !r.arabic) errors.push(`references.${r.id}: quran reference needs the Arabic text`);
    if (r.arabic && !r.pronunciation) errors.push(`references.${r.id}: Arabic text needs a pronunciation`);
  }
  for (const d of bundle.dhikr.dhikr) checkRefs(d.refs, `dhikr.${d.id}`);
  for (const d of bundle.deeds.deeds) {
    checkRefs(d.refs, `deeds.${d.id}`);
    if (!catIds.has(d.category)) errors.push(`deeds.${d.id}: unknown category "${d.category}"`);
  }

  const c = bundle.challenges;
  const counts = { daily: 0, weekly: 0 };
  for (const ch of c.challenges) {
    const where = `challenges.${ch.id}`;
    checkRefs(ch.refs, where);
    if (ch.type in counts) counts[ch.type]++;
    const g = ch.goal;
    if (g.kind === 'dhikr' && !dhikrIds.has(g.dhikrId)) errors.push(`${where}: unknown dhikrId "${g.dhikrId}"`);
    if (g.kind === 'deed' && !deedIds.has(g.deedId)) errors.push(`${where}: unknown deedId "${g.deedId}"`);
    if (g.kind !== 'manual' && !g.target) errors.push(`${where}: goal needs a target`);
    if (ch.type === 'community') {
      if (!ch.start || !ch.end) errors.push(`${where}: community challenge needs start and end`);
      else if (ch.start > ch.end) errors.push(`${where}: start is after end`);
      if (!ch.description) errors.push(`${where}: community challenge needs a description`);
    }
  }
  if (counts.daily < c.dailyCount) errors.push(`challenges: only ${counts.daily} daily challenges for dailyCount ${c.dailyCount}`);
  if (counts.weekly < c.weeklyCount) errors.push(`challenges: only ${counts.weekly} weekly challenges for weeklyCount ${c.weeklyCount}`);
  return errors;
}
