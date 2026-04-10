import { BrowserWindow, screen } from 'electron'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { AppSettings } from '../shared/types'

const MOVE_STEP = 40
const mainDir = dirname(fileURLToPath(import.meta.url))

function preloadScriptPath(): string {
  const mjs = join(mainDir, '../preload/index.mjs')
  const js = join(mainDir, '../preload/index.js')
  return existsSync(mjs) ? mjs : js
}

export function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 520,
    height: 720,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: true,
    webPreferences: {
      preload: preloadScriptPath(),
      contextIsolation: true,
      sandbox: false,
      nodeIntegration: false
    }
  })

  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })

  return win
}

export function applyWindowPrefs(win: BrowserWindow, s: AppSettings): void {
  const opacity = Math.min(1, Math.max(0.1, s.windowOpacity))
  win.setOpacity(opacity)
  win.webContents.setZoomFactor(Math.min(2, Math.max(0.5, s.zoomFactor)))
  if (process.platform === 'darwin') {
    win.setContentProtection(s.contentProtection)
  }
}

export function nudgeWindow(win: BrowserWindow, dir: 'Left' | 'Right' | 'Up' | 'Down'): void {
  const b = win.getBounds()
  const display = screen.getDisplayMatching(b).workArea
  let { x, y } = b
  if (dir === 'Left') x -= MOVE_STEP
  if (dir === 'Right') x += MOVE_STEP
  if (dir === 'Up') y -= MOVE_STEP
  if (dir === 'Down') y += MOVE_STEP
  const maxX = display.x + display.width - b.width
  const maxY = display.y + display.height - b.height
  x = Math.min(maxX, Math.max(display.x, x))
  y = Math.min(maxY, Math.max(display.y, y))
  win.setBounds({ ...b, x, y })
}

export function adjustOpacity(win: BrowserWindow, delta: number, current: number): number {
  const next = Math.min(1, Math.max(0.1, Math.round((current + delta) * 100) / 100))
  win.setOpacity(next)
  return next
}

export function adjustZoom(win: BrowserWindow, delta: number | 'reset', current: number): number {
  let next = current
  if (delta === 'reset') next = 1
  else next = Math.min(2, Math.max(0.5, Math.round((current + delta) * 100) / 100))
  win.webContents.setZoomFactor(next)
  return next
}
