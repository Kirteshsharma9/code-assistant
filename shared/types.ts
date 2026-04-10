export type ScreenshotLabel = 'question' | 'code'

export interface ScreenshotItem {
  id: string
  label: ScreenshotLabel
  /** PNG as base64 (no data URL prefix) */
  pngBase64: string
  createdAt: number
}

export interface AppSettings {
  openaiApiKey: string
  /** Optional API base URL (e.g. Azure or proxy) */
  openaiBaseUrl: string
  modelAnalyze: string
  modelSolve: string
  modelDebug: string
  /** OpenAI Whisper model for meeting transcription */
  modelTranscribe: string
  /** Model for free-form Chat tab */
  modelChat: string
  windowOpacity: number
  zoomFactor: number
  contentProtection: boolean
  preferredLanguage: string
}

export type ProcessMode = 'analyze' | 'solve' | 'debug' | 'meeting' | 'result'

export interface ProcessResultPayload {
  mode: ProcessMode
  content: string
  error?: string
  /** Raw Whisper text when mode is meeting */
  transcript?: string
}

export interface ChatTurn {
  role: 'user' | 'assistant'
  content: string
}

export interface ChatResultPayload {
  content: string
  error?: string
}
