import type {
  PeerMessage,
  PeerProtocolErrorCode,
  SerialReplayChunk,
} from '~/types/peer'

export const PEER_PROTOCOL_VERSION = 1 as const
export const MAX_SERIAL_WRITE_BYTES = 64 * 1024
export const MAX_PENDING_WRITES_PER_PEER = 16
export const MAX_REPLAY_BYTES = 256 * 1024
export const MAX_REPLAY_CHUNKS = 2_000
export const SLOW_PEER_BUFFER_BYTES = 1024 * 1024

const errorCodes = new Set<PeerProtocolErrorCode>([
  'invalid-message',
  'incompatible-protocol',
  'session-full',
  'not-authorized',
  'write-too-large',
  'too-many-pending-writes',
  'write-failed',
  'kicked',
  'host-unavailable',
  'connection-failed',
])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown, maxLength = 256): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= maxLength
}

function isSequence(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0
}

function isByteArray(value: unknown): value is Uint8Array {
  return value instanceof Uint8Array
}

function isValidMessageShape(message: Record<string, unknown>): boolean {
  switch (message.type) {
    case 'hello':
      return (message.role === 'host' || message.role === 'guest')
        && isNonEmptyString(message.displayName, 80)
        && (message.lastSeq === undefined || isSequence(message.lastSeq))

    case 'session:state':
      return typeof message.serialConnected === 'boolean'
        && typeof message.canWrite === 'boolean'
        && Number.isSafeInteger(message.peerCount)
        && (message.peerCount as number) >= 0
        && (message.peerCount as number) <= 5

    case 'session:end':
      return message.reason === 'host-ended' || message.reason === 'host-disconnected'

    case 'serial:data':
      return isSequence(message.seq)
        && isSequence(message.timestamp)
        && typeof message.data === 'string'
        && message.data.length <= MAX_REPLAY_BYTES

    case 'serial:write':
      return isNonEmptyString(message.requestId, 128)
        && (message.format === 'ASCII' || message.format === 'HEX' || message.format === 'RAW')
        && (message.format === 'RAW'
          ? isByteArray(message.data) && message.data.byteLength <= MAX_SERIAL_WRITE_BYTES
          : typeof message.data === 'string' && message.data.length <= MAX_SERIAL_WRITE_BYTES)

    case 'serial:write-result':
      return isNonEmptyString(message.requestId, 128)
        && typeof message.ok === 'boolean'
        && (message.error === undefined
          || message.error === 'not-authorized'
          || message.error === 'write-too-large'
          || message.error === 'too-many-pending-writes'
          || message.error === 'write-failed')

    case 'control:request':
      return true

    case 'control:update':
      return typeof message.canWrite === 'boolean'

    case 'stream:gap':
      return isSequence(message.fromSeq)
        && isSequence(message.toSeq)
        && (message.fromSeq as number) <= (message.toSeq as number)

    case 'error':
      return typeof message.code === 'string'
        && errorCodes.has(message.code as PeerProtocolErrorCode)
        && (message.message === undefined
          || typeof message.message === 'string' && message.message.length <= 256)

    default:
      return false
  }
}

/** Validate untrusted PeerJS payloads without throwing. */
export function validatePeerMessage(raw: unknown): PeerMessage | null {
  if (!isRecord(raw) || raw.version !== PEER_PROTOCOL_VERSION || typeof raw.type !== 'string') {
    return null
  }

  return isValidMessageShape(raw) ? raw as unknown as PeerMessage : null
}

export function isPeerMessage(raw: unknown): raw is PeerMessage {
  return validatePeerMessage(raw) !== null
}

function utf8ByteLength(value: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(value).byteLength
  }
  return unescape(encodeURIComponent(value)).length
}

/** In-memory, sharing-session-only serial replay window. */
export class SerialReplayBuffer {
  private chunks: Array<SerialReplayChunk & { byteLength: number }> = []
  private totalBytes = 0
  private nextSequence = 1

  constructor(
    private readonly maxBytes = MAX_REPLAY_BYTES,
    private readonly maxChunks = MAX_REPLAY_CHUNKS,
  ) {
    if (!Number.isSafeInteger(maxBytes) || maxBytes < 0) {
      throw new RangeError('maxBytes must be a non-negative integer')
    }
    if (!Number.isSafeInteger(maxChunks) || maxChunks < 0) {
      throw new RangeError('maxChunks must be a non-negative integer')
    }
  }

  append(data: string, timestamp = Date.now()): SerialReplayChunk {
    const chunk = { seq: this.nextSequence++, timestamp, data }
    const storedChunk = { ...chunk, byteLength: utf8ByteLength(data) }
    this.chunks.push(storedChunk)
    this.totalBytes += storedChunk.byteLength
    this.trim()
    return chunk
  }

  snapshot(afterSeq = 0): SerialReplayChunk[] {
    return this.chunks
      .filter(chunk => chunk.seq > afterSeq)
      .map(({ seq, timestamp, data }) => ({ seq, timestamp, data }))
  }

  clear(): void {
    this.chunks = []
    this.totalBytes = 0
    this.nextSequence = 1
  }

  get byteLength(): number {
    return this.totalBytes
  }

  get size(): number {
    return this.chunks.length
  }

  get latestSeq(): number {
    return this.nextSequence - 1
  }

  private trim(): void {
    while (this.chunks.length > this.maxChunks || this.totalBytes > this.maxBytes) {
      const removed = this.chunks.shift()
      if (!removed) break
      this.totalBytes -= removed.byteLength
    }
  }
}
