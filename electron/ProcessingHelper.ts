import type { AppSettings, ChatTurn, ProcessMode, ScreenshotItem } from '../shared/types'

type ChatContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string; detail: 'high' | 'low' | 'auto' } }

function baseUrl(s: AppSettings): string {
  const u = s.openaiBaseUrl?.trim()
  if (u) return u.replace(/\/$/, '')
  return 'https://api.openai.com/v1'
}

function modelForMode(s: AppSettings, mode: ProcessMode): string {
  if (mode === 'analyze') return s.modelAnalyze
  if (mode === 'solve' || mode === 'meeting') return s.modelSolve
  return s.modelDebug
}

function imageParts(items: ScreenshotItem[]): ChatContentPart[] {
  return items.map((it) => ({
    type: 'image_url' as const,
    image_url: {
      url: `data:image/png;base64,${it.pngBase64}`,
      detail: 'high' as const
    }
  }))
}

async function chatCompletion(
  s: AppSettings,
  model: string,
  messages: { role: 'system' | 'user' | 'assistant'; content: string | ChatContentPart[] }[],
  maxTokens: number
): Promise<string> {
  if (!s.openaiApiKey?.trim()) {
    throw new Error('OpenAI API key is missing. Open Settings and add your key.')
  }
  const url = `${baseUrl(s)}/chat/completions`
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${s.openaiApiKey.trim()}`
    },
    body: JSON.stringify({ model, messages, max_tokens: maxTokens })
  })
  const raw = await res.text()
  if (!res.ok) {
    let msg = raw || `HTTP ${res.status}`
    try {
      const j = JSON.parse(raw) as { error?: { message?: string } }
      if (j.error?.message) msg = j.error.message
    } catch {
      /* keep msg */
    }
    throw new Error(msg)
  }
  const data = JSON.parse(raw) as {
    choices?: Array<{ message?: { content?: string | null } }>
  }
  return (data.choices?.[0]?.message?.content ?? '').trim()
}

export async function runAnalyze(s: AppSettings, shots: ScreenshotItem[]): Promise<string> {
  const model = modelForMode(s, 'analyze')
  const text =
    'You are an expert at coding interviews. From the screenshot(s), extract the coding problem: ' +
    'statement, constraints, input/output format, examples, and any starter code visible. ' +
    'Organize as clear Markdown with sections. If images are labeled conceptually as question vs code, use both.'

  const userContent: ChatContentPart[] = [{ type: 'text', text }, ...imageParts(shots)]

  return chatCompletion(
    s,
    model,
    [
      { role: 'system', content: 'Respond in well-structured Markdown only.' },
      { role: 'user', content: userContent }
    ],
    4096
  )
}

export async function runSolve(
  s: AppSettings,
  shots: ScreenshotItem[],
  priorAnalysis: string
): Promise<string> {
  const model = modelForMode(s, 'solve')
  const text =
    `Preferred implementation language: ${s.preferredLanguage}.\n\n` +
    'Here is the extracted problem analysis:\n\n' +
    priorAnalysis +
    '\n\nProvide a complete solution with explanation, final code, and time/space complexity. Use Markdown.'

  const userContent: ChatContentPart[] = [{ type: 'text', text }, ...imageParts(shots)]

  return chatCompletion(
    s,
    model,
    [
      {
        role: 'system',
        content:
          'You are an interview coach. Give correct, clear solutions. Use Markdown with fenced code blocks.'
      },
      { role: 'user', content: userContent }
    ],
    8192
  )
}

/** Analyze then solve; returns one Markdown document for a single UI surface. */
export async function runAnalyzeAndSolve(
  s: AppSettings,
  shots: ScreenshotItem[]
): Promise<{ analysis: string; solution: string; combined: string }> {
  const analysis = await runAnalyze(s, shots)
  const solution = await runSolve(s, shots, analysis)
  const combined =
    '## Problem overview\n\n' +
    analysis +
    '\n\n---\n\n## Solution\n\n' +
    solution
  return { analysis, solution, combined }
}

/**
 * Transcribes WebM/Opus audio (base64) via OpenAI speech-to-text.
 */
export async function transcribeAudioWebM(s: AppSettings, webmBase64: string): Promise<string> {
  if (!s.openaiApiKey?.trim()) {
    throw new Error('OpenAI API key is missing. Open Settings and add your key.')
  }
  const buf = Buffer.from(webmBase64, 'base64')
  if (buf.length < 64) {
    return ''
  }
  const model = s.modelTranscribe?.trim() || 'whisper-1'
  const blob = new Blob([buf], { type: 'audio/webm' })
  const form = new FormData()
  form.append('file', blob, 'segment.webm')
  form.append('model', model)

  const url = `${baseUrl(s)}/audio/transcriptions`
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${s.openaiApiKey.trim()}`
    },
    body: form
  })
  const raw = await res.text()
  if (!res.ok) {
    let msg = raw || `HTTP ${res.status}`
    try {
      const j = JSON.parse(raw) as { error?: { message?: string } }
      if (j.error?.message) msg = j.error.message
    } catch {
      /* keep */
    }
    throw new Error(msg)
  }
  const data = JSON.parse(raw) as { text?: string }
  return (data.text ?? '').trim()
}

/**
 * Suggests what to say after an interviewer finishes speaking (uses screenshots + prior analysis).
 */
export async function runMeetingAnswer(
  s: AppSettings,
  transcript: string,
  shots: ScreenshotItem[],
  priorAnalysis: string
): Promise<string> {
  const model = modelForMode(s, 'meeting')
  const text =
    'You are helping the user in a live interview. The following is a transcript of what they just heard ' +
    '(treat it as the interviewer speaking). When they are done asking, give a concise reply the user can say aloud: ' +
    'key points, approach for coding questions, or a brief clarifying question if needed.\n\n' +
    'Transcript:\n\n' +
    transcript +
    (priorAnalysis.trim()
      ? '\n\nEarlier context from their screen (analysis):\n\n' + priorAnalysis
      : '')

  const userContent: ChatContentPart[] = [{ type: 'text', text }, ...imageParts(shots)]

  return chatCompletion(
    s,
    model,
    [
      {
        role: 'system',
        content:
          'Reply in Markdown. Be concise (spoken length). Use short bullets when helpful. Under ~200 words unless the problem is deep.'
      },
      { role: 'user', content: userContent }
    ],
    2048
  )
}

export async function runChat(
  s: AppSettings,
  shots: ScreenshotItem[],
  priorAnalysis: string,
  history: ChatTurn[],
  userMessage: string
): Promise<string> {
  const model = s.modelChat?.trim() || s.modelSolve
  const sys =
    'You are a knowledgeable coding interview assistant. Answer in Markdown (fenced code blocks for code). ' +
    `Preferred implementation language when writing code: ${s.preferredLanguage}.\n\n` +
    (priorAnalysis.trim()
      ? 'Earlier structured analysis from the user screenshots (may be incomplete):\n\n' +
        priorAnalysis +
        '\n\n'
      : '') +
    'Current screenshots are attached to the user message when present—use them with this context.'

  const past = history
    .filter((t) => t.content.trim())
    .map((t) => ({ role: t.role, content: t.content.trim() } as const))

  const trimmed = userMessage.trim()
  const userContent: string | ChatContentPart[] =
    shots.length > 0
      ? [{ type: 'text', text: trimmed || 'Help me with the problem shown in the screenshots.' }, ...imageParts(shots)]
      : trimmed

  if (typeof userContent === 'string' && !userContent) {
    throw new Error('Type a message or add a screenshot first.')
  }

  const messages: {
    role: 'system' | 'user' | 'assistant'
    content: string | ChatContentPart[]
  }[] = [{ role: 'system', content: sys }, ...past, { role: 'user', content: userContent }]

  return chatCompletion(s, model, messages, 4096)
}

export async function runDebug(
  s: AppSettings,
  code: string,
  errorOrNotes: string,
  shots: ScreenshotItem[]
): Promise<string> {
  const model = modelForMode(s, 'debug')
  const text =
    `Debug the following ${s.preferredLanguage} code. User notes / error:\n\n` +
    errorOrNotes +
    '\n\nCode:\n\n```\n' +
    code +
    '\n```\n\nProvide structured feedback: likely root cause, fixed code, and test suggestions. Markdown.'

  const userContent: ChatContentPart[] = [{ type: 'text', text }, ...imageParts(shots)]

  return chatCompletion(
    s,
    model,
    [
      { role: 'system', content: 'You are a careful debugging assistant. Markdown only.' },
      { role: 'user', content: userContent }
    ],
    4096
  )
}
