/**
 * Arayüze yalnızca ihtiyaç duyduğu dar API'yi açar (contextIsolation açık, Node kapalı).
 */
import { contextBridge, ipcRenderer } from 'electron';
import { IPC, type SitWiseApi } from '../shared/ipc';
import { parseMascotLook } from '../shared/mascotLook';
import { parseMiniState } from '../shared/miniIndicator';

const api: SitWiseApi = {
  getSettings: () => ipcRenderer.invoke(IPC.getSettings),
  setAutoStart: (enabled) => ipcRenderer.invoke(IPC.setAutoStart, enabled),
  setBreakMode: (mode) => ipcRenderer.invoke(IPC.setBreakMode, mode),
  setMiniIndicator: (enabled) => ipcRenderer.invoke(IPC.setMiniIndicator, enabled),
  setMascotLook: (look) => ipcRenderer.invoke(IPC.setMascotLook, look),
  onMascotLookChanged: (listener) => {
    const handler = (_e: Electron.IpcRendererEvent, look: unknown): void => listener(parseMascotLook(look));
    ipcRenderer.on(IPC.mascotLookChanged, handler);
    return () => ipcRenderer.removeListener(IPC.mascotLookChanged, handler);
  },
  setPaused: (paused) => ipcRenderer.invoke(IPC.setPaused, paused),
  onPausedChanged: (listener) => {
    const handler = (_e: Electron.IpcRendererEvent, paused: boolean): void => listener(paused);
    ipcRenderer.on(IPC.pausedChanged, handler);
    return () => ipcRenderer.removeListener(IPC.pausedChanged, handler);
  },
  saveRecording: (filename, csv) => ipcRenderer.invoke(IPC.saveRecording, filename, csv),
  deleteRecording: (filename) => ipcRenderer.invoke(IPC.deleteRecording, filename),
  exportTestSession: (filename, csv) => ipcRenderer.invoke(IPC.exportTestSession, filename, csv),
  showPostureAlert: (kind) => ipcRenderer.invoke(IPC.showPostureAlert, kind),
  updateMiniState: (state) => ipcRenderer.invoke(IPC.updateMiniState, state),
  onMiniState: (listener) => {
    const handler = (_e: Electron.IpcRendererEvent, state: unknown): void => {
      const parsed = parseMiniState(state);
      if (parsed) listener(parsed);
    };
    ipcRenderer.on(IPC.miniState, handler);
    return () => ipcRenderer.removeListener(IPC.miniState, handler);
  },
  openFromMini: () => ipcRenderer.invoke(IPC.openFromMini),
};

contextBridge.exposeInMainWorld('sitwise', api);
