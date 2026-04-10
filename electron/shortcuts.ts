import { globalShortcut } from 'electron'

export type ShortcutAction =
  | { type: 'toggleVisibility' }
  | { type: 'move'; dir: 'Left' | 'Right' | 'Up' | 'Down' }
  | { type: 'screenshot' }
  /** Arm one-shot mic: speak, then after pause we transcribe and answer (add-on). */
  | { type: 'liveTranscript' }
  | { type: 'deleteLastScreenshot' }
  | { type: 'processAnalyze' }
  | { type: 'newProblem' }
  | { type: 'quit' }
  | { type: 'opacity'; delta: number }
  | { type: 'zoom'; delta: number | 'reset' }

const ACCELERATORS: { acc: string; action: ShortcutAction }[] = [
  { acc: 'CommandOrControl+B', action: { type: 'toggleVisibility' } },
  { acc: 'CommandOrControl+Left', action: { type: 'move', dir: 'Left' } },
  { acc: 'CommandOrControl+Right', action: { type: 'move', dir: 'Right' } },
  { acc: 'CommandOrControl+Up', action: { type: 'move', dir: 'Up' } },
  { acc: 'CommandOrControl+Down', action: { type: 'move', dir: 'Down' } },
  { acc: 'CommandOrControl+H', action: { type: 'screenshot' } },
  { acc: 'CommandOrControl+Shift+M', action: { type: 'liveTranscript' } },
  { acc: 'CommandOrControl+L', action: { type: 'deleteLastScreenshot' } },
  { acc: 'CommandOrControl+Enter', action: { type: 'processAnalyze' } },
  { acc: 'CommandOrControl+R', action: { type: 'newProblem' } },
  { acc: 'CommandOrControl+Q', action: { type: 'quit' } },
  { acc: 'CommandOrControl+[', action: { type: 'opacity', delta: -0.05 } },
  { acc: 'CommandOrControl+]', action: { type: 'opacity', delta: 0.05 } },
  { acc: 'CommandOrControl+-', action: { type: 'zoom', delta: -0.1 } },
  { acc: 'CommandOrControl+0', action: { type: 'zoom', delta: 'reset' } },
  { acc: 'CommandOrControl+=', action: { type: 'zoom', delta: 0.1 } }
]

export function registerGlobalShortcuts(handler: (a: ShortcutAction) => void): void {
  for (const { acc, action } of ACCELERATORS) {
    const ok = globalShortcut.register(acc, () => handler(action))
    if (!ok) {
      console.warn(`[shortcuts] Failed to register: ${acc}`)
    }
  }
}

export function unregisterGlobalShortcuts(): void {
  globalShortcut.unregisterAll()
}
