import { useCallback, useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { SettingsDialog } from './components/Settings/SettingsDialog'
import { useMeetingListen } from './hooks/useMeetingListen'
import { stripMarkdownForSpeech } from './stripForSpeech'
import type { ChatTurn, ProcessResultPayload, ScreenshotItem } from '../shared/types'

type Tab = 'home' | 'debug' | 'chat'

export default function App() {
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [shots, setShots] = useState<ScreenshotItem[]>([])
  const [tab, setTab] = useState<Tab>('home')
  const [resultMd, setResultMd] = useState('')
  const [liveMd, setLiveMd] = useState('')
  const [lastTranscript, setLastTranscript] = useState('')
  const [oneShotListen, setOneShotListen] = useState(false)
  const [pipelineBusy, setPipelineBusy] = useState(false)
  const [voiceEnabled, setVoiceEnabled] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [debugCode, setDebugCode] = useState('')
  const [debugNotes, setDebugNotes] = useState('')
  const [debugMd, setDebugMd] = useState('')
  const [chatMessages, setChatMessages] = useState<ChatTurn[]>([])
  const [chatInput, setChatInput] = useState('')
  const [chatBusy, setChatBusy] = useState(false)
  const prevResultSpoken = useRef('')
  const prevLiveSpoken = useRef('')
  const chatEndRef = useRef<HTMLDivElement>(null)

  const onLiveSegment = useCallback(async (audioBase64: string) => {
    try {
      const res = await window.electronAPI.processMeetingAudio(audioBase64)
      if (res.error) {
        setError(res.error)
        return
      }
      setError(null)
      if (res.mode === 'meeting') {
        setLiveMd(res.content)
        if (res.transcript) setLastTranscript(res.transcript)
      }
    } finally {
      setOneShotListen(false)
    }
  }, [])

  const clearOneShot = useCallback(() => setOneShotListen(false), [])
  const livePhase = useMeetingListen(oneShotListen, onLiveSegment, clearOneShot)

  useEffect(() => {
    const off1 = window.electronAPI.onScreenshotsState(setShots)
    const off2 = window.electronAPI.onProcessResult((p: ProcessResultPayload) => {
      setBusy(false)
      if (p.error) {
        setError(p.error)
        return
      }
      setError(null)
      if (p.mode === 'result' || p.mode === 'solve') setResultMd(p.content)
      if (p.mode === 'debug') setDebugMd(p.content)
      if (p.mode === 'meeting') {
        setLiveMd(p.content)
        if (p.transcript) setLastTranscript(p.transcript)
      }
    })
    const off3 = window.electronAPI.onSessionReset(() => {
      setResultMd('')
      setLiveMd('')
      setLastTranscript('')
      setDebugMd('')
      setChatMessages([])
      setChatInput('')
      setOneShotListen(false)
      setError(null)
      prevResultSpoken.current = ''
      prevLiveSpoken.current = ''
    })
    const off4 = window.electronAPI.onPipelineBusy(setPipelineBusy)
    const off5 = window.electronAPI.onLiveTranscriptArm(() => {
      setOneShotListen((cur) => (cur ? cur : true))
    })
    void window.electronAPI.getScreenshots().then(setShots)
    void window.electronAPI.getSettings().then(() => {
      void window.electronAPI.applyWindowPrefs()
    })
    return () => {
      off1()
      off2()
      off3()
      off4()
      off5()
    }
  }, [])

  useEffect(() => {
    if (!voiceEnabled) {
      window.speechSynthesis.cancel()
      return
    }
    if (resultMd && resultMd !== prevResultSpoken.current) {
      prevResultSpoken.current = resultMd
      window.speechSynthesis.cancel()
      window.speechSynthesis.speak(new SpeechSynthesisUtterance(stripMarkdownForSpeech(resultMd)))
    }
  }, [voiceEnabled, resultMd])

  useEffect(() => {
    if (!voiceEnabled) {
      window.speechSynthesis.cancel()
      return
    }
    if (liveMd && liveMd !== prevLiveSpoken.current) {
      prevLiveSpoken.current = liveMd
      window.speechSynthesis.cancel()
      window.speechSynthesis.speak(new SpeechSynthesisUtterance(stripMarkdownForSpeech(liveMd)))
    }
  }, [voiceEnabled, liveMd])

  const runPipeline = useCallback(async () => {
    setBusy(true)
    setError(null)
    const res = await window.electronAPI.process('analyze')
    setBusy(false)
    if (res.error) setError(res.error)
    else if (res.mode === 'result') setResultMd(res.content)
  }, [])

  const submitDebug = useCallback(async () => {
    setBusy(true)
    setError(null)
    const res = await window.electronAPI.debugSubmit({ code: debugCode, notes: debugNotes })
    setBusy(false)
    if (res.error) setError(res.error)
    else setDebugMd(res.content)
  }, [debugCode, debugNotes])

  const captureOnly = useCallback(async () => {
    try {
      setError(null)
      await window.electronAPI.captureScreenshot()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [])

  const armLiveTranscript = useCallback(() => {
    setOneShotListen((cur) => (cur ? cur : true))
  }, [])

  const sendChat = useCallback(async () => {
    const text = chatInput.trim()
    if ((!text && shots.length === 0) || chatBusy) return
    setChatBusy(true)
    const historySnapshot = chatMessages
    setChatInput('')
    setError(null)
    const res = await window.electronAPI.chatSend({ history: historySnapshot, message: text })
    setChatBusy(false)
    if (res.error) {
      setError(res.error)
      setChatInput(text)
      return
    }
    const displayedUser = text || 'Help me with the problem in the screenshots.'
    setChatMessages((prev) => [
      ...prev,
      { role: 'user', content: displayedUser },
      { role: 'assistant', content: res.content }
    ])
  }, [chatInput, chatBusy, chatMessages, shots.length])

  useEffect(() => {
    if (tab !== 'chat') return
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [tab, chatMessages, chatBusy])

  const aiBusy = busy || pipelineBusy

  return (
    <div className="app-shell">
      <header className="toolbar drag">
        <h1>Screen Interview Prep</h1>
        <button type="button" className="btn no-drag" onClick={() => setSettingsOpen(true)}>
          Settings
        </button>
        <button
          type="button"
          className="btn btn-primary no-drag"
          disabled={aiBusy || shots.length === 0}
          onClick={() => void runPipeline()}
          title="Re-run AI on current screenshots (same as Cmd/Ctrl+Enter)"
        >
          Run AI again
        </button>
        <button
          type="button"
          className={`btn no-drag ${voiceEnabled ? 'btn-primary' : ''}`}
          onClick={() => {
            setVoiceEnabled((v) => {
              const next = !v
              if (!next) window.speechSynthesis.cancel()
              return next
            })
          }}
          title="Read AI text aloud"
        >
          Voice {voiceEnabled ? 'on' : 'off'}
        </button>
      </header>

      <nav className="tabs drag">
        <button
          type="button"
          className={`tab no-drag ${tab === 'home' ? 'active' : ''}`}
          onClick={() => setTab('home')}
        >
          Result
        </button>
        <button
          type="button"
          className={`tab no-drag ${tab === 'debug' ? 'active' : ''}`}
          onClick={() => setTab('debug')}
        >
          Debug
        </button>
        <button
          type="button"
          className={`tab no-drag ${tab === 'chat' ? 'active' : ''}`}
          onClick={() => setTab('chat')}
        >
          Chat
        </button>
      </nav>

      <div className="body">
        <div className="panel">
          <p className="hint drag">
            <kbd className="no-drag">Cmd/Ctrl+H</kbd> captures the <strong>whole screen</strong> and
            runs <strong>problem + solution</strong> in one step. <kbd className="no-drag">Enter</kbd>{' '}
            re-runs AI on existing captures. <kbd className="no-drag">Cmd/Ctrl+Shift+M</kbd> arms{' '}
            <strong>live transcript</strong> (addon): speak, pause ~1.4s, get an answer below.
          </p>
          <div className="capture-actions no-drag">
            <button type="button" className="btn btn-primary" onClick={() => void captureOnly()}>
              Capture screen &amp; solve
            </button>
            <button
              type="button"
              className="btn"
              disabled={oneShotListen}
              onClick={() => armLiveTranscript()}
            >
              Live transcript (listen once)
            </button>
          </div>
          {(oneShotListen || livePhase !== 'idle') && (
            <p className="hint no-drag meeting-status" style={{ marginTop: 0 }}>
              {oneShotListen || livePhase === 'listening'
                ? 'Live transcript: speak now — answer after a short pause.'
                : 'Live transcript: processing…'}
            </p>
          )}
          <div className="thumbs">
            {shots.map((s) => (
              <div key={s.id} className="thumb">
                <span>{s.label}</span>
                <img src={`data:image/png;base64,${s.pngBase64}`} alt="" />
              </div>
            ))}
          </div>

          {error && <div className="error-banner">{error}</div>}
          {aiBusy && <p className="hint no-drag">Working…</p>}

          {tab === 'home' && (
            <div className="markdown-body unified-result no-drag">
              {resultMd ? (
                <ReactMarkdown>{resultMd}</ReactMarkdown>
              ) : (
                <p className="hint">
                  Capture a screen to analyze. Everything appears here: problem breakdown and solution
                  together.
                </p>
              )}
              {(liveMd || lastTranscript) && (
                <section className="live-addon">
                  <h3 className="addon-heading">Live transcript (add-on)</h3>
                  {lastTranscript ? (
                    <p className="hint">
                      <strong>Heard:</strong> {lastTranscript}
                    </p>
                  ) : null}
                  {liveMd ? <ReactMarkdown>{liveMd}</ReactMarkdown> : null}
                </section>
              )}
            </div>
          )}

          {tab === 'chat' && (
            <div className="chat-panel no-drag">
              <p className="hint">
                Follow-up questions use your screenshots and the structured analysis from the last{' '}
                <strong>Run AI</strong> / capture pipeline.
              </p>
              <div className="chat-log">
                {chatMessages.length === 0 ? (
                  <p className="hint">No messages yet.</p>
                ) : (
                  chatMessages.map((m, i) => (
                    <div
                      key={`chat-turn-${i}`}
                      className={`chat-msg ${m.role === 'user' ? 'chat-msg-user' : 'chat-msg-assistant'}`}
                    >
                      <span className="chat-role">{m.role === 'user' ? 'You' : 'AI'}</span>
                      <div className="markdown-body chat-msg-body">
                        <ReactMarkdown>{m.content}</ReactMarkdown>
                      </div>
                    </div>
                  ))
                )}
                {chatBusy && (
                  <div className="chat-msg chat-msg-assistant">
                    <span className="chat-role">AI</span>
                    <p className="hint" style={{ marginBottom: 0 }}>
                      Thinking…
                    </p>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>
              <div className="chat-compose">
                <textarea
                  className="chat-input"
                  rows={3}
                  placeholder="Ask a question, request hints, or paste extra context…"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      void sendChat()
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-primary chat-send"
                  disabled={chatBusy || (!chatInput.trim() && shots.length === 0)}
                  onClick={() => void sendChat()}
                >
                  Send
                </button>
              </div>
            </div>
          )}

          {tab === 'debug' && (
            <>
              <div className="debug-form">
                <label className="hint" htmlFor="dbg-notes">
                  Error / notes
                </label>
                <textarea
                  id="dbg-notes"
                  className="no-drag"
                  value={debugNotes}
                  onChange={(e) => setDebugNotes(e.target.value)}
                  placeholder="Paste compiler error, failing test, or what goes wrong"
                />
                <label className="hint" htmlFor="dbg-code">
                  Code
                </label>
                <textarea
                  id="dbg-code"
                  className="no-drag"
                  value={debugCode}
                  onChange={(e) => setDebugCode(e.target.value)}
                  placeholder="Your code"
                />
                <button
                  type="button"
                  className="btn btn-primary no-drag"
                  disabled={busy}
                  onClick={() => void submitDebug()}
                >
                  Debug with AI
                </button>
              </div>
              <div className="markdown-body" style={{ marginTop: 16 }}>
                {debugMd ? <ReactMarkdown>{debugMd}</ReactMarkdown> : null}
              </div>
            </>
          )}
        </div>
      </div>

      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  )
}
