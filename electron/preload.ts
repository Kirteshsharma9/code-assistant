import { contextBridge, ipcRenderer } from 'electron'
import { IPC_CHANNELS } from './ipc/channels'
import type {
  AppSettings,
  ChatResultPayload,
  ChatTurn,
  ProcessMode,
  ProcessResultPayload,
  ScreenshotItem
} from '../shared/types'

const api = {
  getScreenshots: (): Promise<ScreenshotItem[]> => ipcRenderer.invoke(IPC_CHANNELS.GET_SCREENSHOTS),
  getSettings: (): Promise<AppSettings> => ipcRenderer.invoke(IPC_CHANNELS.GET_SETTINGS),
  setSettings: (partial: Partial<AppSettings>): Promise<AppSettings> =>
    ipcRenderer.invoke(IPC_CHANNELS.SET_SETTINGS, partial),
  process: (mode: ProcessMode): Promise<ProcessResultPayload> =>
    ipcRenderer.invoke(IPC_CHANNELS.PROCESS, mode),
  debugSubmit: (payload: { code: string; notes: string }): Promise<ProcessResultPayload> =>
    ipcRenderer.invoke(IPC_CHANNELS.DEBUG_SUBMIT, payload),
  processMeetingAudio: (audioBase64: string): Promise<ProcessResultPayload> =>
    ipcRenderer.invoke(IPC_CHANNELS.MEETING_PROCESS_AUDIO, audioBase64),
  captureScreenshot: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.CAPTURE_SCREENSHOT),
  chatSend: (payload: { history: ChatTurn[]; message: string }): Promise<ChatResultPayload> =>
    ipcRenderer.invoke(IPC_CHANNELS.CHAT_SEND, payload),
  applyWindowPrefs: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_APPLY_PREFS),
  openExternal: (url: string): Promise<void> => ipcRenderer.invoke('app:open-external', url),

  onScreenshotsState: (cb: (items: ScreenshotItem[]) => void): (() => void) => {
    const listener = (_e: Electron.IpcRendererEvent, items: ScreenshotItem[]) => cb(items)
    ipcRenderer.on(IPC_CHANNELS.SCREENSHOTS_STATE, listener)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.SCREENSHOTS_STATE, listener)
  },
  onProcessResult: (cb: (p: ProcessResultPayload) => void): (() => void) => {
    const ch = 'app:process:result'
    const listener = (_e: Electron.IpcRendererEvent, p: ProcessResultPayload) => cb(p)
    ipcRenderer.on(ch, listener)
    return () => ipcRenderer.removeListener(ch, listener)
  },
  onSessionReset: (cb: () => void): (() => void) => {
    const ch = 'app:session:reset'
    const listener = () => cb()
    ipcRenderer.on(ch, listener)
    return () => ipcRenderer.removeListener(ch, listener)
  },
  onPipelineBusy: (cb: (busy: boolean) => void): (() => void) => {
    const listener = (_e: Electron.IpcRendererEvent, busy: boolean) => cb(busy)
    ipcRenderer.on(IPC_CHANNELS.PIPELINE_BUSY, listener)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.PIPELINE_BUSY, listener)
  },
  onLiveTranscriptArm: (cb: () => void): (() => void) => {
    const listener = () => cb()
    ipcRenderer.on(IPC_CHANNELS.LIVE_TRANSCRIPT_ARM, listener)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.LIVE_TRANSCRIPT_ARM, listener)
  }
}

contextBridge.exposeInMainWorld('electronAPI', api)
