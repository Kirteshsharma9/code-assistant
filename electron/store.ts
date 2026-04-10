import { app } from 'electron'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { AppSettings } from '../shared/types'

export const defaultSettings: AppSettings = {
  openaiApiKey: '',
  openaiBaseUrl: '',
  modelAnalyze: 'gpt-4o',
  modelSolve: 'gpt-4o',
  modelDebug: 'gpt-4o-mini',
  modelTranscribe: 'whisper-1',
  modelChat: 'gpt-4o',
  windowOpacity: 0.95,
  zoomFactor: 1,
  contentProtection: true,
  preferredLanguage: 'TypeScript'
}

function settingsPath(): string {
  return join(app.getPath('userData'), 'app-settings.json')
}

export function getSettings(): AppSettings {
  const p = settingsPath()
  if (!existsSync(p)) {
    return { ...defaultSettings }
  }
  try {
    const raw = readFileSync(p, 'utf-8')
    const data = JSON.parse(raw) as Partial<AppSettings>
    return { ...defaultSettings, ...data }
  } catch {
    return { ...defaultSettings }
  }
}

export function setSettings(partial: Partial<AppSettings>): AppSettings {
  const next = { ...getSettings(), ...partial }
  writeFileSync(settingsPath(), JSON.stringify(next, null, 2), 'utf-8')
  return next
}
