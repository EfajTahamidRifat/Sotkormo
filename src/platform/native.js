// Everything that touches Capacitor plugins lives here, so core logic stays testable in Node.
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { CapacitorSQLite, SQLiteConnection } from '@capacitor-community/sqlite';

export const isNative = () => Capacitor.isNativePlatform();

/** SQLite driver backed by @capacitor-community/sqlite (data in the app's private storage). */
export async function openNativeDriver(name = 'shotkormo') {
  const sqlite = new SQLiteConnection(CapacitorSQLite);
  await sqlite.checkConnectionsConsistency().catch(() => {});
  const exists = (await sqlite.isConnection(name, false)).result;
  const conn = exists
    ? await sqlite.retrieveConnection(name, false)
    : await sqlite.createConnection(name, false, 'no-encryption', 1, false);
  await conn.open();
  return {
    exec: (sql) => conn.execute(sql, true),
    run: async (sql, params = []) => {
      const r = await conn.run(sql, params, false);
      return { changes: r?.changes?.changes ?? 0 };
    },
    all: async (sql, params = []) => (await conn.query(sql, params)).values || [],
  };
}

export async function tapHaptic() {
  try { await Haptics.impact({ style: ImpactStyle.Light }); } catch { /* not available */ }
}
export async function successHaptic() {
  try { await Haptics.notification({ type: NotificationType.Success }); } catch { /* not available */ }
}

export function onBackButton(fn) {
  if (isNative()) App.addListener('backButton', fn);
}
export function onPause(fn) {
  if (isNative()) App.addListener('pause', fn);
  document.addEventListener('visibilitychange', () => { if (document.hidden) fn(); });
}
export function exitApp() {
  if (isNative()) App.exitApp();
}
export async function appVersion() {
  try { return (await App.getInfo()).version; } catch { return 'web'; }
}

/** Shares a PNG (base64 without prefix) through the Android share sheet. */
export async function sharePng(base64, fileName, title, text) {
  if (!isNative()) {
    const a = document.createElement('a');
    a.href = `data:image/png;base64,${base64}`;
    a.download = fileName;
    a.click();
    return;
  }
  const { uri } = await Filesystem.writeFile({ path: fileName, data: base64, directory: Directory.Cache });
  await Share.share({ title, text, files: [uri], dialogTitle: title });
}

/** Shares a JSON text file (used for backups). */
export async function shareJson(json, fileName, title) {
  if (!isNative()) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    a.download = fileName;
    a.click();
    return;
  }
  const { uri } = await Filesystem.writeFile({ path: fileName, data: json, directory: Directory.Cache, encoding: Encoding.UTF8 });
  await Share.share({ title, files: [uri], dialogTitle: title });
}
