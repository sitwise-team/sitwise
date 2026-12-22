/**
 * SitWise ana süreç (SW-007).
 *
 * - Tek örnek (single instance): ikinci açılış mevcut pencereyi öne getirir.
 * - Pencere kapatılınca uygulama kapanmaz, tepsiye iner; kamera çalışmaya devam eder.
 * - Tepsi menüsü: göster, duraklat/devam, otomatik başlat, çıkış.
 * - Otomatik başlama: oturum açılışında gizli (--hidden) başlar.
 * - Kamera izni yalnızca kendi arayüzümüze verilir; görüntü hiçbir yere gönderilmez.
 */
import {
  app,
  BrowserWindow,
  ipcMain,
  nativeImage,
  net,
  protocol,
  session,
  systemPreferences,
  Tray,
  Menu,
  Notification,
} from 'electron';
import { join, normalize, relative, resolve, sep } from 'node:path';
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { IPC, type AppSettings } from '../shared/ipc';
import { isPostureAlertKind, POSTURE_ALERT_TEXT } from '../shared/postureAlert';

const here = fileURLToPath(new URL('.', import.meta.url));

const APP_SCHEME = 'app';
const APP_HOST = 'sitwise';
const HIDDEN_FLAG = '--hidden';
const isDev = !app.isPackaged && Boolean(process.env['ELECTRON_RENDERER_URL']);
const autoStartSupported = process.platform === 'win32' || process.platform === 'darwin';

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
let paused = false;
let breakMode: 'smart' | 'pomodoro' = 'smart';

function settingsPath(): string {
  return join(app.getPath('userData'), 'settings.json');
}

function loadBreakMode(): 'smart' | 'pomodoro' {
  try {
    const raw = JSON.parse(readFileSync(settingsPath(), 'utf8')) as { breakMode?: unknown };
    return raw.breakMode === 'pomodoro' ? 'pomodoro' : 'smart';
  } catch {
    return 'smart';
  }
}
const startedHidden =
  process.argv.includes(HIDDEN_FLAG) || (process.platform === 'darwin' && app.getLoginItemSettings().wasOpenedAtLogin);

// Üretimde arayüzü file:// yerine app:// ile sunuyoruz: MediaPipe wasm ve model
// dosyalarını fetch() ile yükler ve Chromium file:// üzerinde fetch'e izin vermez.
protocol.registerSchemesAsPrivileged([
  { scheme: APP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => showWindow());
  app
    .whenReady()
    .then(onReady)
    .catch((err) => {
      console.error('[main] başlatma hatası', err);
      app.quit();
    });
}

async function onReady(): Promise<void> {
  if (!isDev) registerAppProtocol();
  setupPermissions();
  registerIpc();

  if (process.platform === 'darwin') {
    // macOS kamera iznini sistem düzeyinde ister; reddedilirse arayüz hata gösterir.
    await systemPreferences.askForMediaAccess('camera').catch(() => false);
    app.dock?.hide();
  }

  createWindow();
  createTray();
}

function rendererDir(): string {
  return join(here, '../renderer');
}

function registerAppProtocol(): void {
  const root = rendererDir();
  protocol.handle(APP_SCHEME, (request) => {
    const url = new URL(request.url);
    const relative = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    const filePath = normalize(join(root, relative));
    // Kök dizinin dışına çıkmaya çalışan istekleri reddet.
    if (filePath !== root && !filePath.startsWith(root + sep)) {
      return new Response('Not found', { status: 404 });
    }
    if (!existsSync(filePath)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(filePath).toString());
  });
}

function isOwnOrigin(origin: string): boolean {
  if (isDev) return origin.startsWith(process.env['ELECTRON_RENDERER_URL'] ?? '\0');
  return origin.startsWith(`${APP_SCHEME}://${APP_HOST}`);
}

function setupPermissions(): void {
  const ses = session.defaultSession;
  // Yalnızca kamera (media) izni, yalnızca kendi arayüzümüze.
  ses.setPermissionRequestHandler((webContents, permission, callback, details) => {
    const origin = details.requestingUrl || webContents.getURL();
    const wantsOnlyVideo =
      permission === 'media' && !(details as { mediaTypes?: string[] }).mediaTypes?.includes('audio');
    callback(wantsOnlyVideo && isOwnOrigin(origin));
  });
  ses.setPermissionCheckHandler((_wc, permission, requestingOrigin) => {
    return permission === 'media' && isOwnOrigin(requestingOrigin);
  });
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 800,
    minHeight: 560,
    show: false,
    title: 'SitWise',
    autoHideMenuBar: true,
    icon: trayImage(),
    webPreferences: {
      preload: join(here, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // Pencere gizliyken de zamanlayıcılar ve kamera kısılmadan çalışsın.
      backgroundThrottling: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    if (!startedHidden) mainWindow?.show();
  });

  // Kapat = tepsiye in. Gerçek çıkış yalnızca tepsi menüsünden.
  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });

  // Dış bağlantılar uygulama içinde açılmasın.
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!isOwnOrigin(url)) event.preventDefault();
  });

  if (isDev) {
    void mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL']!);
  } else {
    void mainWindow.loadURL(`${APP_SCHEME}://${APP_HOST}/index.html`);
  }
}

function showWindow(): void {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function trayImage(): Electron.NativeImage {
  // Paketlenmiş uygulamada resources/ klasörü extraResources ile kopyalanır.
  const base = app.isPackaged ? process.resourcesPath : join(here, '../../resources');
  const file = process.platform === 'win32' ? 'tray.ico' : 'tray.png';
  const img = nativeImage.createFromPath(join(base, file));
  return img.isEmpty() ? nativeImage.createFromPath(join(base, 'tray.png')) : img;
}

function createTray(): void {
  const img = trayImage();
  tray = new Tray(process.platform === 'darwin' ? img.resize({ width: 16, height: 16 }) : img);
  tray.setToolTip('SitWise');
  tray.on('click', () => showWindow());
  refreshTrayMenu();
}

function refreshTrayMenu(): void {
  if (!tray) return;
  const settings = currentSettings();
  tray.setToolTip(paused ? 'SitWise — duraklatıldı' : 'SitWise — izleniyor');
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'SitWise’ı aç', click: () => showWindow() },
      { type: 'separator' },
      {
        label: paused ? 'İzlemeye devam et' : 'İzlemeyi duraklat',
        click: () => setPaused(!paused),
      },
      {
        label: 'Bilgisayar açılınca başlat',
        type: 'checkbox',
        checked: settings.autoStart,
        enabled: settings.autoStartSupported,
        click: (item) => setAutoStart(item.checked),
      },
      { type: 'separator' },
      {
        label: 'Çıkış',
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ]),
  );
}

function currentSettings(): AppSettings {
  breakMode = loadBreakMode();
  return {
    autoStart: autoStartSupported && app.getLoginItemSettings().openAtLogin,
    autoStartSupported,
    paused,
    startedHidden,
    platform: process.platform,
    breakMode,
  };
}

function setBreakMode(mode: 'smart' | 'pomodoro'): AppSettings {
  breakMode = mode;
  mkdirSync(app.getPath('userData'), { recursive: true });
  writeFileSync(settingsPath(), JSON.stringify({ breakMode }), 'utf8');
  return currentSettings();
}

function setAutoStart(enabled: boolean): AppSettings {
  if (autoStartSupported) {
    app.setLoginItemSettings({
      openAtLogin: enabled,
      // Windows: --hidden ile başlar. macOS: wasOpenedAtLogin ile anlaşılır.
      args: [HIDDEN_FLAG],
    });
  }
  refreshTrayMenu();
  return currentSettings();
}

function setPaused(value: boolean): AppSettings {
  paused = value;
  mainWindow?.webContents.send(IPC.pausedChanged, paused);
  refreshTrayMenu();
  return currentSettings();
}

function recordingFileIn(folder: 'recordings' | 'test_locked', filename: unknown): string {
  if (typeof filename !== 'string' || !/^P\d+_S\d+_\d{4}-\d{2}-\d{2}\.csv$/.test(filename)) {
    throw new Error('Geçersiz kayıt adı.');
  }
  const dir = join(app.getPath('userData'), folder);
  mkdirSync(dir, { recursive: true });
  const filePath = resolve(dir, filename);
  const fromDir = relative(resolve(dir), filePath);
  if (fromDir.startsWith('..') || fromDir.includes(sep) || fromDir === '') {
    throw new Error('Geçersiz kayıt yolu.');
  }
  return filePath;
}

function saveRecording(filename: unknown, csv: unknown): { path: string } {
  if (typeof csv !== 'string' || csv.length > 2_000_000 || csv.includes('\0') || !csv.startsWith('person_code,')) {
    throw new Error('Kayıt yalnızca sayı satırları içerebilir.');
  }
  const filePath = recordingFileIn('recordings', filename);
  writeFileSync(filePath, csv, 'utf8');
  return { path: filePath };
}

function exportTestSession(filename: unknown, csv: unknown): { path: string; locked: boolean } {
  if (
    typeof csv !== 'string' ||
    csv.length > 2_000_000 ||
    csv.includes('\0') ||
    csv.includes('data:image') ||
    !csv.startsWith('person_code,')
  ) {
    throw new Error('Kilitli dışa aktarım yalnızca sayı satırları içerebilir.');
  }
  const filePath = recordingFileIn('test_locked', filename);
  if (existsSync(filePath)) {
    throw new Error('Bu test oturumu zaten test_locked/ klasöründe kilitli.');
  }
  writeFileSync(filePath, csv, 'utf8');
  chmodSync(filePath, 0o444);
  return { path: filePath, locked: true };
}

function deleteRecording(filename: unknown): void {
  const filePath = recordingFileIn('recordings', filename);
  if (existsSync(filePath)) rmSync(filePath);
}

function showPostureAlert(kind: unknown): void {
  if (!isPostureAlertKind(kind) || !Notification.isSupported()) return;
  new Notification({
    title: 'SitWise',
    body: POSTURE_ALERT_TEXT[kind],
    silent: true,
  }).show();
}

function registerIpc(): void {
  ipcMain.handle(IPC.getSettings, () => currentSettings());
  ipcMain.handle(IPC.setAutoStart, (_e, enabled: unknown) => setAutoStart(enabled === true));
  ipcMain.handle(IPC.setBreakMode, (_e, mode: unknown) => setBreakMode(mode === 'pomodoro' ? 'pomodoro' : 'smart'));
  ipcMain.handle(IPC.setPaused, (_e, value: unknown) => setPaused(value === true));
  ipcMain.handle(IPC.saveRecording, (_e, filename: unknown, csv: unknown) => saveRecording(filename, csv));
  ipcMain.handle(IPC.deleteRecording, (_e, filename: unknown) => deleteRecording(filename));
  ipcMain.handle(IPC.exportTestSession, (_e, filename: unknown, csv: unknown) => exportTestSession(filename, csv));
  ipcMain.handle(IPC.showPostureAlert, (_e, kind: unknown) => showPostureAlert(kind));
}

app.on('before-quit', () => {
  isQuitting = true;
});

// Tüm pencereler gizli olsa bile uygulama tepside yaşamaya devam eder.
app.on('window-all-closed', () => {
  /* bilerek boş: çıkış yalnızca tepsiden */
});

app.on('activate', () => showWindow());
