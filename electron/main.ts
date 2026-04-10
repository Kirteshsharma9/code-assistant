import { app, BrowserWindow, ipcMain, shell } from 'electron'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { IPC_CHANNELS } from './ipc/channels'
import {
  runAnalyzeAndSolve,
  runChat,
  runDebug,
  runMeetingAnswer,
  runSolve,
  transcribeAudioWebM
} from './ProcessingHelper'
import {
  captureScreenToQueue,
  clearScreenshots,
  deleteLastScreenshot,
  getScreenshotQueue
} from './screenshotService'
import { registerGlobalShortcuts, unregisterGlobalShortcuts, type ShortcutAction } from './shortcuts'
import { getSettings, setSettings } from './store'
import {
  adjustOpacity,
  adjustZoom,
  applyWindowPrefs,
  createMainWindow,
  nudgeWindow
} from './windowManager'
import type {
  AppSettings,
  ChatResultPayload,
  ChatTurn,
  ProcessMode,
  ProcessResultPayload
} from '../shared/types'

const __dirname = dirname(fileURLToPath(import.meta.url))

let mainWindow: BrowserWindow | null = null
/** Last successful analysis markdown (for Solve without re-running vision). */
let lastAnalysis = ''

/** Avoid overlapping OpenAI runs (screenshot + hotkey + button). */
let pipelineLocked = false

function sendScreenshotsState(): void {
  if (!mainWindow) return
  mainWindow.webContents.send(IPC_CHANNELS.SCREENSHOTS_STATE, getScreenshotQueue())
}

function sendProcessResult(payload: ProcessResultPayload): void {
  if (!mainWindow) return
  mainWindow.webContents.send('app:process:result', payload)
}

function sendPipelineBusy(busy: boolean): void {
  if (!mainWindow) return
  mainWindow.webContents.send(IPC_CHANNELS.PIPELINE_BUSY, busy)
}

async function executePipeline(): Promise<ProcessResultPayload> {
  if (pipelineLocked) {
    return {
      mode: 'result',
      content: '',
      error: 'Already processing. Wait a moment.'
    }
  }
  const settings = getSettings()
  const shots = getScreenshotQueue()
  if (shots.length === 0) {
    return {
      mode: 'result',
      content: '',
      error: 'No screenshots. Use Cmd/Ctrl+H to capture first.'
    }
  }
  pipelineLocked = true
  sendPipelineBusy(true)
  try {
    const { analysis, combined } = await runAnalyzeAndSolve(settings, shots)
    lastAnalysis = analysis
    return { mode: 'result', content: combined }
  } catch (e) {
    return {
      mode: 'result',
      content: '',
      error: e instanceof Error ? e.message : String(e)
    }
  } finally {
    pipelineLocked = false
    sendPipelineBusy(false)
  }
}

async function handleShortcut(action: ShortcutAction): Promise<void> {
  const win = mainWindow
  if (!win) return

  const settings = getSettings()

  switch (action.type) {
    case 'toggleVisibility':
      if (win.isVisible()) win.hide()
      else win.show()
      break
    case 'move':
      nudgeWindow(win, action.dir)
      break
    case 'screenshot':
      try {
        await captureScreenToQueue()
        sendScreenshotsState()
      } catch (e) {
        sendProcessResult({
          mode: 'result',
          content: '',
          error: e instanceof Error ? e.message : String(e)
        })
        break
      }
      sendProcessResult(await executePipeline())
      break
    case 'liveTranscript':
      win.webContents.send(IPC_CHANNELS.LIVE_TRANSCRIPT_ARM)
      break
    case 'deleteLastScreenshot':
      deleteLastScreenshot()
      sendScreenshotsState()
      break
    case 'processAnalyze':
      sendProcessResult(await executePipeline())
      break
    case 'newProblem':
      clearScreenshots()
      lastAnalysis = ''
      sendScreenshotsState()
      win.webContents.send('app:session:reset')
      break
    case 'quit':
      app.quit()
      break
    case 'opacity': {
      const next = adjustOpacity(win, action.delta, settings.windowOpacity)
      setSettings({ windowOpacity: next })
      break
    }
    case 'zoom': {
      const next = adjustZoom(win, action.delta, settings.zoomFactor)
      setSettings({ zoomFactor: next })
      break
    }
    default:
      break
  }
}

function createWindow(): void {
  mainWindow = createMainWindow()
  const settings = getSettings()
  applyWindowPrefs(mainWindow, settings)

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  mainWindow.webContents.session.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(permission === 'media')
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    void mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show()
  })

  registerGlobalShortcuts((a) => {
    void handleShortcut(a)
  })
}

app.whenReady().then(() => {
  createWindow()

  ipcMain.handle(IPC_CHANNELS.GET_SCREENSHOTS, () => getScreenshotQueue())
  ipcMain.handle(IPC_CHANNELS.GET_SETTINGS, () => getSettings())
  ipcMain.handle(IPC_CHANNELS.SET_SETTINGS, (_e, partial: Partial<AppSettings>) => {
    const next = setSettings(partial)
    if (mainWindow) applyWindowPrefs(mainWindow, next)
    return next
  })

  ipcMain.handle(
    IPC_CHANNELS.PROCESS,
    async (_e, mode: ProcessMode): Promise<ProcessResultPayload> => {
      const s = getSettings()
      const shots = getScreenshotQueue()
      try {
        if (mode === 'analyze') {
          return await executePipeline()
        }
        if (mode === 'solve') {
          if (!lastAnalysis.trim()) {
            return {
              mode: 'solve',
              content: '',
              error: 'Capture a screen first so analysis and solution can run.'
            }
          }
          const md = await runSolve(s, shots, lastAnalysis)
          return { mode: 'solve', content: md }
        }
        if (mode === 'meeting') {
          return {
            mode: 'meeting',
            content: '',
            error: 'Use Cmd/Ctrl+Shift+M or the Live transcript button, then speak.'
          }
        }
        if (mode === 'result') {
          return await executePipeline()
        }
        return { mode, content: '', error: 'Use debug channel with code and notes.' }
      } catch (e) {
        return {
          mode,
          content: '',
          error: e instanceof Error ? e.message : String(e)
        }
      }
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.DEBUG_SUBMIT,
    async (_e, payload: { code: string; notes: string }): Promise<ProcessResultPayload> => {
      const s = getSettings()
      const shots = getScreenshotQueue()
      try {
        const md = await runDebug(s, payload.code, payload.notes, shots)
        return { mode: 'debug', content: md }
      } catch (e) {
        return {
          mode: 'debug',
          content: '',
          error: e instanceof Error ? e.message : String(e)
        }
      }
    }
  )

  ipcMain.handle(IPC_CHANNELS.WINDOW_APPLY_PREFS, () => {
    if (mainWindow) applyWindowPrefs(mainWindow, getSettings())
  })

  ipcMain.handle(IPC_CHANNELS.CAPTURE_SCREENSHOT, async (): Promise<void> => {
    try {
      await captureScreenToQueue()
      sendScreenshotsState()
      sendProcessResult(await executePipeline())
    } catch (e) {
      sendProcessResult({
        mode: 'result',
        content: '',
        error: e instanceof Error ? e.message : String(e)
      })
    }
  })

  ipcMain.handle(
    IPC_CHANNELS.CHAT_SEND,
    async (_e, payload: { history: ChatTurn[]; message: string }): Promise<ChatResultPayload> => {
      const s = getSettings()
      try {
        const text = await runChat(
          s,
          getScreenshotQueue(),
          lastAnalysis,
          payload.history,
          payload.message
        )
        return { content: text }
      } catch (e) {
        return {
          content: '',
          error: e instanceof Error ? e.message : String(e)
        }
      }
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.MEETING_PROCESS_AUDIO,
    async (_e, audioBase64: string): Promise<ProcessResultPayload> => {
      const s = getSettings()
      try {
        const transcript = await transcribeAudioWebM(s, audioBase64)
        if (!transcript.trim()) {
          return { mode: 'meeting', content: '', error: 'No speech detected in that segment.' }
        }
        const md = await runMeetingAnswer(s, transcript, getScreenshotQueue(), lastAnalysis)
        return { mode: 'meeting', content: md, transcript }
      } catch (e) {
        return {
          mode: 'meeting',
          content: '',
          error: e instanceof Error ? e.message : String(e)
        }
      }
    }
  )

  ipcMain.handle('app:open-external', (_e, url: string) => {
    void shell.openExternal(url)
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  unregisterGlobalShortcuts()
  if (process.platform !== 'darwin') app.quit()
})

app.on('will-quit', () => {
  unregisterGlobalShortcuts()
})
