export const IPC_CHANNELS = {
  GET_SETTINGS: 'app:settings:get',
  SET_SETTINGS: 'app:settings:set',
  GET_SCREENSHOTS: 'app:screenshots:get',
  SCREENSHOTS_STATE: 'app:screenshots:state',
  PROCESS: 'app:process',
  DEBUG_SUBMIT: 'app:debug:submit',
  WINDOW_APPLY_PREFS: 'app:window:apply-prefs',
  MEETING_PROCESS_AUDIO: 'app:meeting:process-audio',
  CAPTURE_SCREENSHOT: 'app:screenshots:capture',
  CHAT_SEND: 'app:chat:send',
  PIPELINE_BUSY: 'app:pipeline:busy',
  LIVE_TRANSCRIPT_ARM: 'app:live-transcript:arm'
} as const

export type IpcChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS]
