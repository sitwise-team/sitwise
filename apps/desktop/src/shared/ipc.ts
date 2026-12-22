/**
 * Ana süreç (main) ile arayüz (renderer) arasındaki IPC kanalları ve tipleri.
 * Kanal adları tek yerde durur; iki taraf da buradan içe aktarır.
 */
import type { MascotLook } from './mascotLook';
import type { MiniState } from './miniIndicator';
import type { PostureAlertKind } from './postureAlert';

export const IPC = {
  getSettings: 'settings:get',
  setAutoStart: 'settings:set-auto-start',
  setBreakMode: 'settings:set-break-mode',
  setMiniIndicator: 'settings:set-mini-indicator',
  setMascotLook: 'settings:set-mascot-look',
  mascotLookChanged: 'settings:mascot-look-changed',
  setPaused: 'monitoring:set-paused',
  pausedChanged: 'monitoring:paused-changed',
  saveRecording: 'recording:save',
  deleteRecording: 'recording:delete',
  exportTestSession: 'recording:export-test-locked',
  showPostureAlert: 'alert:show-posture',
  updateMiniState: 'mini:update-state',
  miniState: 'mini:state',
  openFromMini: 'mini:open-main',
} as const;

export interface AppSettings {
  autoStart: boolean;
  /** Otomatik başlatma bu platformda destekleniyor mu (Linux'ta değil). */
  autoStartSupported: boolean;
  paused: boolean;
  /** Uygulama oturum açılışında gizli başlatıldı mı. */
  startedHidden: boolean;
  platform: string;
  breakMode: 'smart' | 'pomodoro';
  miniIndicator: boolean;
  mascotLook: MascotLook;
}

/** preload'ın window.sitwise üzerinden açtığı güvenli API. */
export interface SitWiseApi {
  getSettings(): Promise<AppSettings>;
  setAutoStart(enabled: boolean): Promise<AppSettings>;
  setBreakMode(mode: 'smart' | 'pomodoro'): Promise<AppSettings>;
  setMiniIndicator(enabled: boolean): Promise<AppSettings>;
  setMascotLook(look: MascotLook): Promise<AppSettings>;
  onMascotLookChanged(listener: (look: MascotLook) => void): () => void;
  setPaused(paused: boolean): Promise<AppSettings>;
  onPausedChanged(listener: (paused: boolean) => void): () => void;
  /** Writes one CSV of numbers. The renderer cannot choose a folder or send a camera frame. */
  saveRecording(filename: string, csv: string): Promise<{ path: string }>;
  deleteRecording(filename: string): Promise<void>;
  /** Exports one single-session numeric CSV into the read-only test_locked/ folder. */
  exportTestSession(filename: string, csv: string): Promise<{ path: string; locked: boolean }>;
  /** Asks the main process to show one silent posture notification. */
  showPostureAlert(kind: PostureAlertKind): Promise<void>;
  /** Sends only the mini-indicator tone. Camera frames stay in the main window. */
  updateMiniState(state: MiniState): Promise<void>;
  onMiniState(listener: (state: MiniState) => void): () => void;
  openFromMini(): Promise<void>;
}
