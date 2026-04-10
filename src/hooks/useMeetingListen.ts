import { useEffect, useRef, useState } from 'react'

function rms(analyser: AnalyserNode): number {
  const buf = new Uint8Array(analyser.fftSize)
  analyser.getByteTimeDomainData(buf)
  let s = 0
  for (let i = 0; i < buf.length; i++) {
    const v = (buf[i]! - 128) / 128
    s += v * v
  }
  return Math.sqrt(s / buf.length)
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onloadend = () => {
      const res = r.result
      if (typeof res !== 'string') {
        reject(new Error('read failed'))
        return
      }
      const i = res.indexOf(',')
      resolve(i >= 0 ? res.slice(i + 1) : res)
    }
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })
}

export type MeetingHookStatus = 'idle' | 'listening' | 'thinking'

/**
 * Mic capture with simple RMS gate: when speech drops for ~1.4s, sends that segment as WebM base64.
 */
export function useMeetingListen(
  enabled: boolean,
  onSegment: (audioBase64: string) => Promise<void>,
  onMicError?: () => void
): MeetingHookStatus {
  const [status, setStatus] = useState<MeetingHookStatus>('idle')
  const onSegmentRef = useRef(onSegment)
  onSegmentRef.current = onSegment

  useEffect(() => {
    if (!enabled) {
      setStatus('idle')
      return
    }

    let disposed = false
    let raf = 0
    const st: {
      recorder: MediaRecorder | null
      stream: MediaStream | null
      ctx: AudioContext | null
    } = { recorder: null, stream: null, ctx: null }

    void (async () => {
      try {
        st.stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          }
        })
      } catch {
        if (!disposed) {
          setStatus('idle')
          onMicError?.()
        }
        return
      }
      if (disposed) {
        st.stream.getTracks().forEach((t) => t.stop())
        st.stream = null
        return
      }

      const stream = st.stream
      st.ctx = new AudioContext()
      const source = st.ctx.createMediaStreamSource(stream)
      const analyser = st.ctx.createAnalyser()
      analyser.fftSize = 2048
      analyser.smoothingTimeConstant = 0.88
      source.connect(analyser)

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm'

      let inSpeech = false
      let speechMs = 0
      let silenceMs = 0
      let lastT = performance.now()
      let chunks: Blob[] = []
      let segmentBusy = false

      const stopRecorderAndSend = async (): Promise<void> => {
        const rec = st.recorder
        if (!rec || rec.state !== 'recording') return
        st.recorder = null
        await new Promise<void>((resolve) => {
          rec.onstop = () => resolve()
          try {
            rec.stop()
          } catch {
            resolve()
          }
        })
        if (disposed) return
        const blob = new Blob(chunks, { type: 'audio/webm' })
        chunks = []
        if (blob.size < 1500) return
        setStatus('thinking')
        try {
          const b64 = await blobToBase64(blob)
          await onSegmentRef.current(b64)
        } finally {
          if (!disposed) setStatus('listening')
        }
      }

      const loop = (): void => {
        if (disposed) return
        const now = performance.now()
        const dt = Math.min(now - lastT, 100)
        lastT = now

        const level = rms(analyser)
        const TH = 0.034
        const SILENCE_MS = 1450
        const SPEECH_MS = 140

        if (level > TH) {
          speechMs += dt
          silenceMs = 0
          if (!inSpeech && !segmentBusy && speechMs >= SPEECH_MS) {
            inSpeech = true
            setStatus('listening')
            chunks = []
            try {
              const rec = new MediaRecorder(stream, { mimeType })
              st.recorder = rec
              rec.ondataavailable = (e) => {
                if (e.data.size) chunks.push(e.data)
              }
              rec.start()
            } catch {
              inSpeech = false
              st.recorder = null
            }
          }
        } else {
          speechMs = 0
          if (inSpeech && !segmentBusy) {
            silenceMs += dt
            if (silenceMs >= SILENCE_MS) {
              inSpeech = false
              silenceMs = 0
              segmentBusy = true
              void stopRecorderAndSend().finally(() => {
                segmentBusy = false
              })
            }
          }
        }

        raf = requestAnimationFrame(loop)
      }

      setStatus('listening')
      raf = requestAnimationFrame(loop)
    })()

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      try {
        if (st.recorder?.state === 'recording') st.recorder.stop()
      } catch {
        /* */
      }
      st.recorder = null
      st.stream?.getTracks().forEach((t) => t.stop())
      st.stream = null
      void st.ctx?.close()
      st.ctx = null
    }
  }, [enabled, onMicError])

  return enabled ? status : 'idle'
}
