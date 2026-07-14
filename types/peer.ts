export type PeerRole = 'idle' | 'host' | 'guest'

export type PeerSessionStatus =
  | 'idle'
  | 'starting'
  | 'waiting'
  | 'joining'
  | 'connected'
  | 'reconnecting'
  | 'error'

export interface PeerParticipant {
  peerId: string
  displayName: string
  canWrite: boolean
  controlRequested: boolean
  connectedAt: number
}

export interface SerialReplayChunk {
  seq: number
  timestamp: number
  data: string
}

export type PeerProtocolErrorCode =
  | 'invalid-message'
  | 'incompatible-protocol'
  | 'session-full'
  | 'not-authorized'
  | 'write-too-large'
  | 'too-many-pending-writes'
  | 'write-failed'
  | 'kicked'
  | 'host-unavailable'
  | 'connection-failed'

interface PeerMessageBase {
  version: 1
  type: string
}

export interface HelloMessage extends PeerMessageBase {
  type: 'hello'
  role: 'host' | 'guest'
  displayName: string
  lastSeq?: number
}

export interface SessionStateMessage extends PeerMessageBase {
  type: 'session:state'
  serialConnected: boolean
  canWrite: boolean
  peerCount: number
}

export interface SessionEndMessage extends PeerMessageBase {
  type: 'session:end'
  reason: 'host-ended' | 'host-disconnected'
}

export interface SerialDataMessage extends PeerMessageBase, SerialReplayChunk {
  type: 'serial:data'
}

export interface SerialWriteMessage extends PeerMessageBase {
  type: 'serial:write'
  requestId: string
  data: string | Uint8Array
  format: 'ASCII' | 'HEX' | 'RAW'
}

export interface SerialWriteResultMessage extends PeerMessageBase {
  type: 'serial:write-result'
  requestId: string
  ok: boolean
  error?: 'not-authorized' | 'write-too-large' | 'too-many-pending-writes' | 'write-failed'
}

export interface ControlRequestMessage extends PeerMessageBase {
  type: 'control:request'
}

export interface ControlUpdateMessage extends PeerMessageBase {
  type: 'control:update'
  canWrite: boolean
}

export interface StreamGapMessage extends PeerMessageBase {
  type: 'stream:gap'
  fromSeq: number
  toSeq: number
}

export interface PeerErrorMessage extends PeerMessageBase {
  type: 'error'
  code: PeerProtocolErrorCode
  message?: string
}

export type PeerMessage =
  | HelloMessage
  | SessionStateMessage
  | SessionEndMessage
  | SerialDataMessage
  | SerialWriteMessage
  | SerialWriteResultMessage
  | ControlRequestMessage
  | ControlUpdateMessage
  | StreamGapMessage
  | PeerErrorMessage

export interface PeerRuntimeConfig {
  host?: string
  port?: number | string
  path?: string
  secure?: boolean | string
  iceServersJson?: string
}
