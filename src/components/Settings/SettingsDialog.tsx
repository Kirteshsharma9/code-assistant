import { useEffect, useState } from 'react'
import type { AppSettings } from '../../../shared/types'

const MODELS = ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo'] as const

interface Props {
  open: boolean
  onClose: () => void
}

export function SettingsDialog({ open, onClose }: Props) {
  const [draft, setDraft] = useState<AppSettings | null>(null)

  useEffect(() => {
    if (!open) return
    void window.electronAPI.getSettings().then(setDraft)
  }, [open])

  if (!open || !draft) return null

  const save = () => {
    void window.electronAPI.setSettings(draft).then(() => {
      void window.electronAPI.applyWindowPrefs()
      onClose()
    })
  }

  return (
    <div className="settings-overlay no-drag" role="dialog" aria-modal="true">
      <div className="settings-dialog">
        <h2>Settings</h2>

        <div className="field">
          <label htmlFor="apiKey">OpenAI API key</label>
          <input
            id="apiKey"
            type="password"
            autoComplete="off"
            placeholder="sk-..."
            value={draft.openaiApiKey}
            onChange={(e) => setDraft({ ...draft, openaiApiKey: e.target.value })}
          />
          <p className="hint" style={{ marginTop: 6 }}>
            Stored only on this machine.{' '}
            <button
              type="button"
              className="btn"
              style={{ marginTop: 4 }}
              onClick={() =>
                void window.electronAPI.openExternal('https://platform.openai.com/api-keys')
              }
            >
              Get a key
            </button>
          </p>
        </div>

        <div className="field">
          <label htmlFor="baseUrl">API base URL (optional)</label>
          <input
            id="baseUrl"
            type="url"
            placeholder="https://api.openai.com/v1"
            value={draft.openaiBaseUrl}
            onChange={(e) => setDraft({ ...draft, openaiBaseUrl: e.target.value })}
          />
        </div>

        <div className="field">
          <label htmlFor="lang">Preferred language</label>
          <input
            id="lang"
            type="text"
            value={draft.preferredLanguage}
            onChange={(e) => setDraft({ ...draft, preferredLanguage: e.target.value })}
          />
        </div>

        <div className="row">
          <div className="field">
            <label htmlFor="m1">Analyze model</label>
            <select
              id="m1"
              value={draft.modelAnalyze}
              onChange={(e) => setDraft({ ...draft, modelAnalyze: e.target.value })}
            >
              {MODELS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="m2">Solution model</label>
            <select
              id="m2"
              value={draft.modelSolve}
              onChange={(e) => setDraft({ ...draft, modelSolve: e.target.value })}
            >
              {MODELS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor="m3">Debug model</label>
          <select
            id="m3"
            value={draft.modelDebug}
            onChange={(e) => setDraft({ ...draft, modelDebug: e.target.value })}
          >
            {MODELS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="mChat">Chat model</label>
          <select
            id="mChat"
            value={draft.modelChat}
            onChange={(e) => setDraft({ ...draft, modelChat: e.target.value })}
          >
            {MODELS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="m4">Meeting transcription (Whisper)</label>
          <input
            id="m4"
            type="text"
            placeholder="whisper-1"
            value={draft.modelTranscribe}
            onChange={(e) => setDraft({ ...draft, modelTranscribe: e.target.value })}
          />
          <p className="hint" style={{ marginTop: 6 }}>
            Used for the live transcript add-on (<kbd>Cmd/Ctrl+Shift+M</kbd>). Requires a working
            OpenAI API key.
          </p>
        </div>

        <div className="row">
          <div className="field">
            <label htmlFor="op">Window opacity ({draft.windowOpacity})</label>
            <input
              id="op"
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={draft.windowOpacity}
              onChange={(e) =>
                setDraft({ ...draft, windowOpacity: parseFloat(e.target.value) })
              }
            />
          </div>
          <div className="field">
            <label htmlFor="zoom">Zoom ({draft.zoomFactor}x)</label>
            <input
              id="zoom"
              type="range"
              min={0.5}
              max={2}
              step={0.1}
              value={draft.zoomFactor}
              onChange={(e) =>
                setDraft({ ...draft, zoomFactor: parseFloat(e.target.value) })
              }
            />
          </div>
        </div>

        <div className="field">
          <label>
            <input
              type="checkbox"
              checked={draft.contentProtection}
              onChange={(e) => setDraft({ ...draft, contentProtection: e.target.checked })}
            />{' '}
            macOS content protection (exclude window from screen capture where supported)
          </label>
        </div>

        <div className="shortcuts-ref">
          <strong>Shortcuts</strong>
          <div>
            <kbd>Cmd/Ctrl+B</kbd> toggle · <kbd>H</kbd> capture full screen + AI ·{' '}
            <kbd>Shift+M</kbd> live transcript · <kbd>L</kbd> delete last · <kbd>Enter</kbd> run AI
            again · <kbd>R</kbd> new problem · <kbd>Q</kbd> quit
          </div>
          <div>
            <kbd>Arrows</kbd> move · <kbd>[</kbd> / <kbd>]</kbd> opacity · <kbd>-</kbd> / <kbd>=</kbd>{' '}
            zoom · <kbd>0</kbd> reset zoom
          </div>
        </div>

        <div className="settings-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={save}>
            Save
          </button>
        </div>
      </div>
    </div>
  )
}
