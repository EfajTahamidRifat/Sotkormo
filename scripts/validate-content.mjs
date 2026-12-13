// Validates content/*.json against content/schema and checks cross-references.
import { readFile } from 'node:fs/promises';
import { validateContent, validateManifest, CONTENT_FILES } from '../src/core/content-validate.js';

const dir = new URL('../content/', import.meta.url);
const read = async (f) => JSON.parse(await readFile(new URL(f, dir), 'utf8'));

const manifest = await read('manifest.json');
const errors = validateManifest(manifest);
const bundle = {};
for (const name of CONTENT_FILES) bundle[name] = await read(`${name}.json`);
errors.push(...validateContent(bundle));
for (const name of CONTENT_FILES) {
  if (!manifest.files.includes(`${name}.json`)) errors.push(`manifest: ${name}.json is not listed`);
}

if (errors.length) {
  console.error(`Content validation failed (${errors.length}):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`Content OK: ${CONTENT_FILES.map((n) => `${n} v${bundle[n].version}`).join(', ')} (manifest v${manifest.version})`);
