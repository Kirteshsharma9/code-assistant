/// <reference types="vite/client" />

import type {
  AppSettings,
  ChatResultPayload,
  ChatTurn,
  ProcessMode,
  ProcessResultPayload,
  ScreenshotItem
} from '../shared/types'

declare global {
  interface Window {
    electronAPI: {
      getScreenshots: () => Promise<ScreenshotItem[]>
      getSettings: () => Promise<AppSettings>
      setSettings: (partial: Partial<AppSettings>) => Promise<AppSettings>
      process: (mode: ProcessMode) => Promise<ProcessResultPayload>
      processMeetingAudio: (audioBase64: string) => Promise<ProcessResultPayload>
      captureScreenshot: () => Promise<void>
      chatSend: (payload: { history: ChatTurn[]; message: string }) => Promise<ChatResultPayload>
      debugSubmit: (payload: { code: string; notes: string }) => Promise<ProcessResultPayload>
      applyWindowPrefs: () => Promise<void>
      openExternal: (url: string) => Promise<void>
      onScreenshotsState: (cb: (items: ScreenshotItem[]) => void) => () => void
      onProcessResult: (cb: (p: ProcessResultPayload) => void) => () => void
      onSessionReset: (cb: () => void) => () => void
      onPipelineBusy: (cb: (busy: boolean) => void) => () => void
      onLiveTranscriptArm: (cb: () => void) => () => void
    }
  }
}

export {}
