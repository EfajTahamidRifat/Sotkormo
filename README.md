# সৎকর্ম | SHOTKORMO

**প্রতিদিন একটু ভালো কাজ।** A free, offline-first, privacy-first Islamic good-deed companion for Android, in Bengali and English.

Built by Dewan Efaj Tahamid · [Portfolio](https://efajtahamid.monster) · [The Code Bros](https://thecodebros.xyz)

## Features (MVP)

- **Dhikr counter** with targets, vibration, undo and session reset. Each dhikr shows its Arabic, meaning and source.
- **Good-deed tracker** with categories and your own custom deeds.
- **Challenges**: daily and weekly (picked the same for everyone on a given day/week) and community challenges from GitHub.
- **Progress**: streaks, totals, last 14 days, and a shareable progress card.
- **Backup**: export and restore your data as a JSON file.
- **Private by default**: data lives only in SQLite on the phone. No accounts, ads, analytics or servers.

Rewards are with Allah alone. The app never calculates or invents sawab; it only quotes Quran and Hadith with exact references.

## Architecture

| Part | Choice |
| --- | --- |
| UI | HTML, CSS, vanilla JavaScript (ES modules, bundled with esbuild) |
| Android | Capacitor 8 |
| Storage | SQLite (`@capacitor-community/sqlite`), versioned migrations in `src/core/migrations.js` |
| Content | `content/*.json`, bundled in the app and refreshed from this repo's raw GitHub URL |
| CI/CD | GitHub Actions on GitHub-hosted runners |

```
content/            Islamic content and challenges (JSON) + schemas
src/core/           Pure logic: database, repository, challenges, stats, i18n, content sync
src/platform/       Capacitor plugin calls (SQLite, haptics, share, files)
src/ui/             Views and DOM helpers
scripts/            build, content validation, Android project setup
android-res/        Icon, splash, Bengali app name, backup rules, debug signing key
tests/              node:test suites (run against real SQLite via node:sqlite)
```

### Data safety across updates

- Migrations only ever get appended; applied versions are stored in the `meta` table.
- CI debug APKs are signed with one fixed debug key (`android-res/shotkormo-debug.p12`), so a newer APK installs over an older one and keeps data.
- Android cloud backup is off for privacy; use **Settings → Export my data**.

### Updating content (no app update needed)

Edit files in `content/`, bump that file's `version` and the `version` in `content/manifest.json`, and push. CI validates schemas and every reference. Apps download newer content (at most every 12 hours) and only use it if it passes the same validation; otherwise they keep the bundled copy.

Hadith numbers follow sunnah.com numbering. Only add references you have checked against the source.

## CI/CD

- **CI** (`.github/workflows/ci.yml`), on every push and pull request: content validation, unit tests, web build, then a debug APK uploaded as the `shotkormo-debug-apk` artifact.
- **Release** (`.github/workflows/release.yml`), on a `v*` tag or by hand: release AAB + APK. Add the secrets `SK_KEYSTORE_BASE64`, `SK_KEYSTORE_PASSWORD`, `SK_KEY_ALIAS`, `SK_KEY_PASSWORD` for a signed, Play-ready build.

## Local development

```bash
npm ci
npm run validate:content
npm test
npm run build
npx cap add android   # first time only
npx cap sync android
npm run android:prepare
cd android && ./gradlew assembleDebug
```
