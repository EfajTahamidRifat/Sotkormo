// Applies Shotkormo's Android settings to the project that `npx cap add android`
// generates. Fails loudly if the Capacitor template changes in a way we don't expect.
import { readFile, writeFile, cp, readdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../', import.meta.url).pathname;
const app = join(root, 'android/app');
const res = join(app, 'src/main/res');
if (!existsSync(app)) throw new Error('android/ not found. Run: npx cap add android');

const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const versionCode = Number(process.env.VERSION_CODE || 1);
const versionName = process.env.VERSION_NAME || pkg.version;

async function patch(file, edits) {
  let s = await readFile(file, 'utf8');
  for (const [from, to] of edits) {
    if (s.includes(to)) continue; // already applied
    if (!s.includes(from)) throw new Error(`${file}: expected text not found: ${from}`);
    s = s.replace(from, to);
  }
  await writeFile(file, s);
}

// 1. Resources: icon, splash, Bengali app name, backup rules.
for (const dir of await readdir(res)) {
  const p = join(res, dir, 'splash.png');
  if (existsSync(p)) await rm(p);
}
await cp(join(root, 'android-res'), res, {
  recursive: true,
  filter: (src) => !src.endsWith('.p12'),
});

// 2. Manifest: keep personal data out of cloud backups (privacy-first).
await patch(join(app, 'src/main/AndroidManifest.xml'), [[
  'android:allowBackup="true"',
  'android:allowBackup="false"\n        android:fullBackupContent="false"\n        android:dataExtractionRules="@xml/data_extraction_rules"',
]]);

// 3. Gradle: version, signing (fixed debug key so updates keep data), packaging.
const signing = `android {
    signingConfigs {
        debug {
            // Public debug key, committed on purpose so every CI debug APK can
            // update the previous one without losing data. Never used for release.
            storeFile file('../../android-res/shotkormo-debug.p12')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
        release {
            if (System.getenv('SK_KEYSTORE_FILE')) {
                storeFile file(System.getenv('SK_KEYSTORE_FILE'))
                storePassword System.getenv('SK_KEYSTORE_PASSWORD')
                keyAlias System.getenv('SK_KEY_ALIAS')
                keyPassword System.getenv('SK_KEY_PASSWORD')
            }
        }
    }
    packaging {
        resources { excludes += ['build-data.properties'] }
    }`;
await patch(join(app, 'build.gradle'), [
  ['versionCode 1\n', `versionCode ${versionCode}\n`],
  ['versionName "1.0"', `versionName "${versionName}"`],
  ['android {', signing],
  ['    buildTypes {\n        release {\n', `    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            if (System.getenv('SK_KEYSTORE_FILE')) { signingConfig signingConfigs.release }
`],
]);

console.log(`Android project prepared (versionCode ${versionCode}, versionName ${versionName}).`);
