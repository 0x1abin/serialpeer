import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { useRuntimeConfig } from '#app'
import type {
  DataConnection,
  Peer as PeerInstance,
  PeerError,
  PeerJSOption,
} from 'peerjs'
import type { SerialEvent } from '~/composables/interface'
import type { SerialFormat, SerialPayload } from '~/composables/useSerialData'
import { useSerialStore } from '~/stores/serial'
import type {
  PeerMessage,
  PeerParticipant,
  PeerRole,
  PeerRuntimeConfig,
  PeerSessionStatus,
  SerialReplayChunk,
  SerialWriteMessage,
  SerialWriteResultMessage,
} from '~/types/peer'
import {
  MAX_PENDING_WRITES_PER_PEER,
  MAX_SERIAL_WRITE_BYTES,
  PEER_PROTOCOL_VERSION,
  SLOW_PEER_BUFFER_BYTES,
  SerialReplayBuffer,
  validatePeerMessage,
} from '~/utils/peerProtocol'

const MAX_GUESTS = 5
const CONNECTION_TIMEOUT_MS = 12_000
const WRITE_RESULT_TIMEOUT_MS = 10_000
const CONTROL_REQUEST_TIMEOUT_MS = 15_000
const HANDSHAKE_TIMEOUT_MS = 15_000
const GRACEFUL_CLOSE_MS = 180
const RECONNECT_DELAYS_MS = [1_000, 2_000, 4_000, 8_000, 8_000] as const
const CONNECTION_LABEL = 'serialpeer-v1'
const SESSION_ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz'

type ErrorKey =
  | 'peerShare.errors.browserIncompatible'
  | 'peerShare.errors.network'
  | 'peerShare.errors.peerUnavailable'
  | 'peerShare.errors.sessionFull'
  | 'peerShare.errors.incompatibleProtocol'
  | 'peerShare.errors.connectionFailed'
  | 'peerShare.errors.writeDenied'
  | 'peerShare.errors.writeFailed'
  | 'peerShare.errors.configuration'
  | 'peerShare.errors.unknown'

interface PendingWrite {
  resolve: () => void
  reject: (error: Error) => void
  timer: ReturnType<typeof setTimeout>
}

interface SkippedRange {
  fromSeq: number
  toSeq: number
}

interface DeferredClose {
  promise: Promise<void>
  resolve: () => void
  timer: ReturnType<typeof setTimeout>
}

function createSessionId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  const suffix = Array.from(bytes, byte => SESSION_ALPHABET[byte % SESSION_ALPHABET.length]).join('')
  return `sp-${suffix}`
}

function isValidSessionId(value: string): boolean {
  return /^sp-[23456789abcdefghjkmnpqrstuvwxyz]{16}$/.test(value)
}

function sanitizeDisplayName(value: string | undefined, peerId = ''): string {
  const normalized = (value || '').replace(/\s+/g, ' ').trim().slice(0, 40)
  return normalized || `Guest ${peerId.slice(-4).toUpperCase() || 'LINK'}`
}

function payloadByteLength(data: SerialPayload): number {
  return typeof data === 'string' ? new TextEncoder().encode(data).byteLength : data.byteLength
}

function errorFromKey(key: ErrorKey): Error {
  const error = new Error(key)
  error.name = 'PeerSessionError'
  return error
}

function parseBoolean(value: boolean | string | undefined, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value
  if (value === 'true') return true
  if (value === 'false') return false
  return fallback
}

function buildPeerOptions(config: PeerRuntimeConfig): PeerJSOption {
  const options: PeerJSOption = { debug: import.meta.dev ? 1 : 0 }
  const host = typeof config.host === 'string' ? config.host.trim() : ''

  if (host) {
    const parsedPort = Number(config.port)
    options.host = host
    options.port = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 443
    options.path = config.path?.trim() || '/'
    options.secure = parseBoolean(config.secure, true)
  }

  const rawIceServers = config.iceServersJson?.trim()
  if (rawIceServers) {
    let parsed: unknown
    try {
      parsed = JSON.parse(rawIceServers)
    } catch {
      throw errorFromKey('peerShare.errors.configuration')
    }
    if (!Array.isArray(parsed)) throw errorFromKey('peerShare.errors.configuration')
    options.config = { iceServers: parsed as RTCIceServer[] }
  }

  return options
}

function mapPeerError(error: PeerError<string> | Error): ErrorKey {
  const type = 'type' in error ? error.type : error.name
  switch (type) {
    case 'browser-incompatible':
      return 'peerShare.errors.browserIncompatible'
    case 'network':
    case 'server-error':
    case 'socket-error':
    case 'socket-closed':
      return 'peerShare.errors.network'
    case 'peer-unavailable':
      return 'peerShare.errors.peerUnavailable'
    default:
      return 'peerShare.errors.connectionFailed'
  }
}

export const usePeerSessionStore = defineStore('peerSession', () => {
  const serialStore = useSerialStore()
  const runtimeConfig = useRuntimeConfig()

  const role = ref<PeerRole>('idle')
  const status = ref<PeerSessionStatus>('idle')
  const sessionId = ref('')
  const shareUrl = ref('')
  const participants = ref<PeerParticipant[]>([])
  const canWrite = ref(false)
  const controlRequestPending = ref(false)
  const remoteSerialConnected = ref(false)
  const error = ref<ErrorKey | null>(null)
  const notice = ref<string | null>(null)
  const streamGap = ref<SkippedRange | null>(null)

  const peer = shallowRef<PeerInstance | null>(null)
  const hostConnection = shallowRef<DataConnection | null>(null)
  const hostConnections = new Map<string, DataConnection>()
  const connectionDeadlines = new Map<DataConnection, ReturnType<typeof setTimeout>>()
  const deferredCloses = new Map<DataConnection, DeferredClose>()
  const pendingHostWrites = new Map<string, number>()
  const pendingWrites = new Map<string, PendingWrite>()
  const skippedRanges = new Map<string, SkippedRange>()
  const replayBuffer = new SerialReplayBuffer()

  const isActive = computed(() => role.value !== 'idle')
  const peerCount = computed(() => role.value === 'host'
    ? participants.value.length
    : status.value === 'connected' ? 1 : 0)

  let closing = false
  let guestDisplayName = ''
  let lastReceivedSeq = 0
  let reconnectAttempt = 0
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null
  let signallingAttempt = 0
  let signallingTimer: ReturnType<typeof setTimeout> | null = null
  let controlRequestTimer: ReturnType<typeof setTimeout> | null = null
  let terminalGuestFailure = false

  const serialDataListener = (event: SerialEvent) => {
    if (role.value !== 'host' || typeof event.data !== 'string') return
    broadcastSerialData(replayBuffer.append(event.data))
  }
  const serialStateListener = () => {
    if (role.value === 'host') broadcastSessionState()
  }

  function clearTimer(timer: ReturnType<typeof setTimeout> | null) {
    if (timer) clearTimeout(timer)
  }

  function clearReconnectTimers() {
    clearTimer(reconnectTimer)
    clearTimer(signallingTimer)
    reconnectTimer = null
    signallingTimer = null
    reconnectAttempt = 0
    signallingAttempt = 0
  }

  function clearControlRequest() {
    clearTimer(controlRequestTimer)
    controlRequestTimer = null
    controlRequestPending.value = false
  }

  function setError(key: ErrorKey, sessionStatus: PeerSessionStatus = 'error') {
    error.value = key
    status.value = sessionStatus
  }

  function participantFor(peerId: string) {
    return participants.value.find(participant => participant.peerId === peerId)
  }

  function replaceParticipant(peerId: string, patch: Partial<PeerParticipant>) {
    participants.value = participants.value.map(participant =>
      participant.peerId === peerId ? { ...participant, ...patch } : participant,
    )
  }

  async function sendMessage(connection: DataConnection, message: PeerMessage): Promise<boolean> {
    if (!connection.open) return false
    try {
      await Promise.resolve(connection.send(message))
      return true
    } catch {
      return false
    }
  }

  function sendProtocolError(
    connection: DataConnection,
    code: 'invalid-message' | 'incompatible-protocol' | 'session-full' | 'kicked',
  ) {
    void sendMessage(connection, {
      version: PEER_PROTOCOL_VERSION,
      type: 'error',
      code,
    })
  }

  function clearConnectionDeadline(connection: DataConnection) {
    const timer = connectionDeadlines.get(connection)
    if (timer) clearTimeout(timer)
    connectionDeadlines.delete(connection)
  }

  function startConnectionDeadline(connection: DataConnection, onTimeout: () => void) {
    clearConnectionDeadline(connection)
    const timer = setTimeout(() => {
      connectionDeadlines.delete(connection)
      onTimeout()
    }, HANDSHAKE_TIMEOUT_MS)
    connectionDeadlines.set(connection, timer)
  }

  function finishDeferredClose(connection: DataConnection) {
    const deferred = deferredCloses.get(connection)
    if (!deferred) return
    clearTimeout(deferred.timer)
    deferredCloses.delete(connection)
    deferred.resolve()
  }

  function forceCloseConnection(connection: DataConnection) {
    clearConnectionDeadline(connection)
    connection.close()
    finishDeferredClose(connection)
  }

  function gracefullyCloseConnection(connection: DataConnection): Promise<void> {
    const existing = deferredCloses.get(connection)
    if (existing) return existing.promise
    clearConnectionDeadline(connection)
    if (!connection.open) {
      connection.close()
      return Promise.resolve()
    }

    let resolve!: () => void
    const promise = new Promise<void>((done) => { resolve = done })
    const timer = setTimeout(() => {
      deferredCloses.delete(connection)
      connection.close()
      resolve()
    }, GRACEFUL_CLOSE_MS)
    deferredCloses.set(connection, { promise, resolve, timer })
    // PeerJS flush queues a close sentinel after previously queued messages;
    // the timer above guarantees local cleanup even if the peer ignores it.
    connection.close({ flush: true })
    return promise
  }

  function makeShareUrl(id: string): string {
    const url = new URL(window.location.href)
    url.search = ''
    url.hash = ''
    url.searchParams.set('session', id)
    return url.toString()
  }

  function clearSessionQuery() {
    if (typeof window === 'undefined') return
    const url = new URL(window.location.href)
    if (!url.searchParams.has('session')) return
    url.searchParams.delete('session')
    window.history.replaceState(window.history.state, '', url)
  }

  function peerOptions(): PeerJSOption {
    const config = runtimeConfig.public.peer as unknown as PeerRuntimeConfig
    return buildPeerOptions(config)
  }

  async function constructPeer(
    id?: string,
    onConnection?: (connection: DataConnection) => void,
  ): Promise<PeerInstance> {
    const { default: Peer } = await import('peerjs')
    const instance = id ? new Peer(id, peerOptions()) : new Peer(peerOptions())
    peer.value = instance
    bindPeerLifecycle(instance)
    if (onConnection) instance.on('connection', onConnection)
    await waitForPeerOpen(instance)
    return instance
  }

  function waitForPeerOpen(instance: PeerInstance): Promise<void> {
    if (instance.open) return Promise.resolve()
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => finish(errorFromKey('peerShare.errors.connectionFailed')), CONNECTION_TIMEOUT_MS)
      const onOpen = () => finish()
      const onError = (peerError: PeerError<string>) => finish(peerError)
      const finish = (failure?: Error) => {
        clearTimeout(timer)
        instance.off('open', onOpen)
        instance.off('error', onError)
        if (failure) reject(failure)
        else resolve()
      }
      instance.on('open', onOpen)
      instance.on('error', onError)
    })
  }

  function bindPeerLifecycle(instance: PeerInstance) {
    instance.on('open', () => {
      signallingAttempt = 0
      clearTimer(signallingTimer)
      signallingTimer = null
      if (closing || peer.value !== instance) return
      if (role.value === 'host') {
        status.value = participants.value.length ? 'connected' : 'waiting'
      }
    })

    instance.on('disconnected', () => {
      if (closing || peer.value !== instance || role.value === 'idle') return
      status.value = 'reconnecting'
      scheduleSignallingReconnect(instance)
    })

    instance.on('error', (peerError) => {
      if (closing || peer.value !== instance) return
      const key = mapPeerError(peerError)
      if (role.value === 'guest' && peerError.type === 'peer-unavailable') {
        terminalGuestFailure = true
        setError(key)
        return
      }
      error.value = key
      if (peerError.type === 'network' || peerError.type === 'socket-error' || peerError.type === 'socket-closed') {
        status.value = 'reconnecting'
        scheduleSignallingReconnect(instance)
      }
    })

    instance.on('close', () => {
      if (closing || peer.value !== instance || role.value === 'idle') return
      if (role.value === 'guest') {
        if (!terminalGuestFailure) scheduleGuestReconnect()
        return
      }
      setError('peerShare.errors.network')
    })
  }

  function scheduleSignallingReconnect(instance: PeerInstance) {
    if (signallingTimer || closing || peer.value !== instance) return
    const delay = RECONNECT_DELAYS_MS[signallingAttempt]
    if (delay === undefined) {
      setError('peerShare.errors.network')
      return
    }
    signallingAttempt += 1
    signallingTimer = setTimeout(() => {
      signallingTimer = null
      if (closing || peer.value !== instance || instance.destroyed) return
      try {
        instance.reconnect()
      } catch {
        scheduleSignallingReconnect(instance)
      }
    }, delay)
  }

  async function startSharing(): Promise<boolean> {
    if (role.value !== 'idle' || !serialStore.isConnected) return false
    error.value = null
    notice.value = null
    status.value = 'starting'
    role.value = 'host'
    closing = false
    replayBuffer.clear()
    participants.value = []
    const id = createSessionId()
    sessionId.value = id
    shareUrl.value = makeShareUrl(id)

    try {
      const instance = await constructPeer(id, handleIncomingConnection)
      if (role.value !== 'host' || peer.value !== instance) return false
      serialStore.addEventListener('data', serialDataListener)
      serialStore.addEventListener('connect', serialStateListener)
      serialStore.addEventListener('disconnect', serialStateListener)
      status.value = 'waiting'
      return true
    } catch (failure) {
      const key = failure instanceof Error && failure.message.startsWith('peerShare.errors.')
        ? failure.message as ErrorKey
        : mapPeerError(failure as Error)
      await resetSession(false)
      setError(key)
      return false
    }
  }

  function handleIncomingConnection(connection: DataConnection) {
    if (closing || role.value !== 'host') {
      forceCloseConnection(connection)
      return
    }
    const sessionIsFull = hostConnections.size >= MAX_GUESTS && !hostConnections.has(connection.peer)
    if (connection.label !== CONNECTION_LABEL || sessionIsFull) {
      startConnectionDeadline(connection, () => forceCloseConnection(connection))
      connection.on('open', () => {
        sendProtocolError(connection, sessionIsFull ? 'session-full' : 'incompatible-protocol')
        void gracefullyCloseConnection(connection)
      })
      connection.on('close', () => finishDeferredClose(connection))
      connection.on('error', () => forceCloseConnection(connection))
      return
    }

    const existing = hostConnections.get(connection.peer)
    if (existing) {
      forceCloseConnection(existing)
      removeHostConnection(connection.peer, existing)
    }
    hostConnections.set(connection.peer, connection)

    // The deadline starts when the offer arrives, not when the DataChannel
    // opens, so half-open negotiations cannot occupy all five guest slots.
    startConnectionDeadline(connection, () => {
      if (connection.open) sendProtocolError(connection, 'invalid-message')
      void gracefullyCloseConnection(connection)
      removeHostConnection(connection.peer, connection)
    })
    connection.on('data', raw => handleHostMessage(connection, raw))
    connection.on('close', () => {
      finishDeferredClose(connection)
      removeHostConnection(connection.peer, connection)
    })
    connection.on('error', () => {
      forceCloseConnection(connection)
      removeHostConnection(connection.peer, connection)
    })
  }

  function rejectHostConnection(
    connection: DataConnection,
    code: 'invalid-message' | 'incompatible-protocol',
  ) {
    sendProtocolError(connection, code)
    void gracefullyCloseConnection(connection)
    removeHostConnection(connection.peer, connection)
  }

  function handleHostMessage(connection: DataConnection, raw: unknown) {
    const message = validatePeerMessage(raw)
    if (!message) {
      const incompatible = typeof raw === 'object' && raw !== null
        && 'version' in raw && (raw as { version?: unknown }).version !== PEER_PROTOCOL_VERSION
      rejectHostConnection(connection, incompatible ? 'incompatible-protocol' : 'invalid-message')
      return
    }

    if (message.type === 'hello') {
      if (message.role !== 'guest') {
        rejectHostConnection(connection, 'invalid-message')
        return
      }
      finishGuestHandshake(connection, message.displayName, message.lastSeq)
      return
    }

    const participant = participantFor(connection.peer)
    if (!participant) {
      rejectHostConnection(connection, 'invalid-message')
      return
    }

    switch (message.type) {
      case 'control:request':
        replaceParticipant(connection.peer, { controlRequested: true })
        break
      case 'serial:write':
        void handleRemoteWrite(connection, message)
        break
      default:
        rejectHostConnection(connection, 'invalid-message')
    }
  }

  function finishGuestHandshake(connection: DataConnection, name: string, lastSeq = 0) {
    clearConnectionDeadline(connection)

    const existing = participantFor(connection.peer)
    const participant: PeerParticipant = {
      peerId: connection.peer,
      displayName: sanitizeDisplayName(name, connection.peer),
      canWrite: false,
      controlRequested: false,
      connectedAt: existing?.connectedAt || Date.now(),
    }
    participants.value = [
      ...participants.value.filter(item => item.peerId !== connection.peer),
      participant,
    ]
    status.value = 'connected'
    error.value = null
    sendSessionState(connection.peer)
    replayToConnection(connection, lastSeq)
    broadcastSessionState()
  }

  function replayToConnection(connection: DataConnection, afterSeq: number) {
    const chunks = replayBuffer.snapshot(afterSeq)
    const firstChunk = chunks[0]
    if (afterSeq > 0 && firstChunk && firstChunk.seq > afterSeq + 1) {
      void sendMessage(connection, {
        version: PEER_PROTOCOL_VERSION,
        type: 'stream:gap',
        fromSeq: afterSeq + 1,
        toSeq: firstChunk.seq - 1,
      })
    }
    for (const chunk of chunks) {
      void sendMessage(connection, {
        version: PEER_PROTOCOL_VERSION,
        type: 'serial:data',
        ...chunk,
      })
    }
  }

  function removeHostConnection(peerId: string, connection: DataConnection) {
    clearConnectionDeadline(connection)
    if (hostConnections.get(peerId) !== connection) return
    hostConnections.delete(peerId)
    pendingHostWrites.delete(peerId)
    skippedRanges.delete(peerId)
    participants.value = participants.value.filter(participant => participant.peerId !== peerId)
    if (!closing && role.value === 'host') {
      status.value = participants.value.length ? 'connected' : 'waiting'
      broadcastSessionState()
    }
  }

  function sendSessionState(peerId: string) {
    const connection = hostConnections.get(peerId)
    const participant = participantFor(peerId)
    if (!connection || !participant) return
    void sendMessage(connection, {
      version: PEER_PROTOCOL_VERSION,
      type: 'session:state',
      serialConnected: serialStore.isConnected,
      canWrite: participant.canWrite,
      peerCount: participants.value.length,
    })
  }

  function broadcastSessionState() {
    participants.value.forEach(participant => sendSessionState(participant.peerId))
  }

  function broadcastSerialData(chunk: SerialReplayChunk) {
    for (const participant of participants.value) {
      const connection = hostConnections.get(participant.peerId)
      if (!connection?.open) continue
      if (connection.dataChannel?.bufferedAmount > SLOW_PEER_BUFFER_BYTES) {
        const skipped = skippedRanges.get(participant.peerId)
        skippedRanges.set(participant.peerId, {
          fromSeq: skipped?.fromSeq ?? chunk.seq,
          toSeq: chunk.seq,
        })
        continue
      }
      const skipped = skippedRanges.get(participant.peerId)
      if (skipped) {
        void sendMessage(connection, {
          version: PEER_PROTOCOL_VERSION,
          type: 'stream:gap',
          ...skipped,
        })
        skippedRanges.delete(participant.peerId)
      }
      void sendMessage(connection, {
        version: PEER_PROTOCOL_VERSION,
        type: 'serial:data',
        ...chunk,
      })
    }
  }

  async function handleRemoteWrite(connection: DataConnection, message: SerialWriteMessage) {
    const participant = participantFor(connection.peer)
    let result: SerialWriteResultMessage
    if (!participant?.canWrite || !serialStore.isConnected) {
      result = writeResult(message.requestId, false, 'not-authorized')
    } else if (payloadByteLength(message.data) > MAX_SERIAL_WRITE_BYTES) {
      result = writeResult(message.requestId, false, 'write-too-large')
    } else if ((pendingHostWrites.get(connection.peer) || 0) >= MAX_PENDING_WRITES_PER_PEER) {
      result = writeResult(message.requestId, false, 'too-many-pending-writes')
    } else {
      pendingHostWrites.set(connection.peer, (pendingHostWrites.get(connection.peer) || 0) + 1)
      try {
        await serialStore.sendLocalData(message.data, message.format)
        result = writeResult(message.requestId, true)
      } catch {
        result = writeResult(message.requestId, false, 'write-failed')
      } finally {
        pendingHostWrites.set(connection.peer, Math.max(0, (pendingHostWrites.get(connection.peer) || 1) - 1))
      }
    }
    await sendMessage(connection, result)
  }

  function writeResult(
    requestId: string,
    ok: boolean,
    writeError?: SerialWriteResultMessage['error'],
  ): SerialWriteResultMessage {
    return {
      version: PEER_PROTOCOL_VERSION,
      type: 'serial:write-result',
      requestId,
      ok,
      ...(writeError ? { error: writeError } : {}),
    }
  }

  async function joinSession(hostId: string, name?: string): Promise<boolean> {
    const normalizedId = hostId.trim().toLowerCase()
    if (role.value !== 'idle' || serialStore.isConnected || !isValidSessionId(normalizedId)) {
      setError('peerShare.errors.peerUnavailable')
      return false
    }

    error.value = null
    notice.value = null
    status.value = 'joining'
    role.value = 'guest'
    sessionId.value = normalizedId
    guestDisplayName = sanitizeDisplayName(name)
    closing = false
    terminalGuestFailure = false
    canWrite.value = false
    remoteSerialConnected.value = false
    lastReceivedSeq = 0
    streamGap.value = null

    try {
      const instance = await constructPeer()
      const connected = await connectToHost(instance)
      if (!connected) throw errorFromKey(error.value || 'peerShare.errors.connectionFailed')
      return true
    } catch (failure) {
      const key = failure instanceof Error && failure.message.startsWith('peerShare.errors.')
        ? failure.message as ErrorKey
        : mapPeerError(failure as Error)
      await resetSession(false)
      setError(key)
      return false
    }
  }

  function connectToHost(instance: PeerInstance): Promise<boolean> {
    return new Promise((resolve) => {
      if (closing || role.value !== 'guest') return resolve(false)
      const connection = instance.connect(sessionId.value, {
        label: CONNECTION_LABEL,
        serialization: 'binary',
        reliable: true,
        metadata: { version: PEER_PROTOCOL_VERSION },
      })
      hostConnection.value = connection
      let settled = false
      let timeout: ReturnType<typeof setTimeout> | null = null
      const finish = (connected: boolean, closeAttempt = false) => {
        if (settled) return
        settled = true
        clearTimer(timeout)
        instance.off('error', onPeerError)
        if (!connected && closeAttempt && hostConnection.value === connection) {
          hostConnection.value = null
          canWrite.value = false
          remoteSerialConnected.value = false
          serialStore.setRemoteSessionState(false, false)
          forceCloseConnection(connection)
        }
        resolve(connected)
      }
      const onPeerError = (peerError: PeerError<string>) => {
        const key = mapPeerError(peerError)
        if (peerError.type === 'peer-unavailable') terminalGuestFailure = true
        setError(key)
        finish(false, true)
      }
      timeout = setTimeout(() => {
        if (!error.value) error.value = 'peerShare.errors.connectionFailed'
        finish(false, true)
      }, CONNECTION_TIMEOUT_MS)
      instance.on('error', onPeerError)

      connection.on('open', () => {
        if (settled || closing || hostConnection.value !== connection) {
          forceCloseConnection(connection)
          return
        }
        void sendMessage(connection, {
          version: PEER_PROTOCOL_VERSION,
          type: 'hello',
          role: 'guest',
          displayName: guestDisplayName,
          lastSeq: lastReceivedSeq,
        }).then((sent) => {
          if (sent || settled) return
          error.value = 'peerShare.errors.connectionFailed'
          finish(false, true)
        })
      })
      connection.on('data', (raw) => {
        const outcome = handleGuestMessage(connection, raw)
        if (outcome === 'ready') {
          reconnectAttempt = 0
          finish(true)
        } else if (outcome === 'terminal') {
          finish(false)
        }
      })
      connection.on('close', () => {
        finish(false)
        handleGuestConnectionClosed(connection)
      })
      connection.on('error', () => {
        finish(false)
        handleGuestConnectionClosed(connection)
      })
    })
  }

  function handleGuestMessage(
    connection: DataConnection,
    raw: unknown,
  ): 'handled' | 'ready' | 'terminal' {
    if (hostConnection.value !== connection || role.value !== 'guest') return 'handled'
    const message = validatePeerMessage(raw)
    if (!message) {
      terminalGuestFailure = true
      setError('peerShare.errors.incompatibleProtocol')
      forceCloseConnection(connection)
      return 'terminal'
    }

    switch (message.type) {
      case 'session:state':
        serialStore.attachRemoteEndpoint(sendRemoteSerial)
        remoteSerialConnected.value = message.serialConnected
        canWrite.value = message.canWrite
        status.value = 'connected'
        error.value = null
        terminalGuestFailure = false
        if (message.canWrite) clearControlRequest()
        serialStore.setRemoteSessionState(true, message.canWrite && message.serialConnected)
        return 'ready'
      case 'serial:data':
        if (message.seq <= lastReceivedSeq) return 'handled'
        if (lastReceivedSeq > 0 && message.seq > lastReceivedSeq + 1) {
          streamGap.value = { fromSeq: lastReceivedSeq + 1, toSeq: message.seq - 1 }
        }
        lastReceivedSeq = message.seq
        serialStore.injectPeerData(message.data)
        return 'handled'
      case 'serial:write-result':
        settlePendingWrite(message)
        return 'handled'
      case 'control:update':
        clearControlRequest()
        canWrite.value = message.canWrite
        serialStore.setRemoteSessionState(true, message.canWrite && remoteSerialConnected.value)
        return 'handled'
      case 'stream:gap':
        streamGap.value = { fromSeq: message.fromSeq, toSeq: message.toSeq }
        return 'handled'
      case 'session:end':
        notice.value = 'peerShare.notices.hostEnded'
        void resetSession(true)
        return 'terminal'
      case 'error':
        if (handleProtocolError(message.code)) {
          if (message.code !== 'kicked') forceCloseConnection(connection)
          return 'terminal'
        }
        return 'handled'
      default:
        return 'handled'
    }
  }

  function handleProtocolError(code: string): boolean {
    switch (code) {
      case 'session-full':
        terminalGuestFailure = true
        setError('peerShare.errors.sessionFull')
        return true
      case 'incompatible-protocol':
      case 'invalid-message':
        terminalGuestFailure = true
        setError('peerShare.errors.incompatibleProtocol')
        return true
      case 'not-authorized':
        setError('peerShare.errors.writeDenied', 'connected')
        notice.value = 'peerShare.errors.writeDenied'
        return false
      case 'write-failed':
        setError('peerShare.errors.writeFailed', 'connected')
        notice.value = 'peerShare.errors.writeFailed'
        return false
      case 'kicked':
        terminalGuestFailure = true
        notice.value = 'peerShare.notices.kicked'
        void resetSession(true)
        return true
      default:
        terminalGuestFailure = true
        setError('peerShare.errors.connectionFailed')
        return true
    }
  }

  function settlePendingWrite(message: SerialWriteResultMessage) {
    const pending = pendingWrites.get(message.requestId)
    if (!pending) return
    clearTimeout(pending.timer)
    pendingWrites.delete(message.requestId)
    if (message.ok) {
      if (error.value === 'peerShare.errors.writeDenied' || error.value === 'peerShare.errors.writeFailed') {
        error.value = null
      }
      if (notice.value === 'peerShare.errors.writeDenied' || notice.value === 'peerShare.errors.writeFailed') {
        notice.value = null
      }
      pending.resolve()
      return
    }
    const key = message.error === 'not-authorized'
      ? 'peerShare.errors.writeDenied'
      : 'peerShare.errors.writeFailed'
    error.value = key
    notice.value = key
    pending.reject(errorFromKey(key))
  }

  function handleGuestConnectionClosed(connection: DataConnection) {
    if (hostConnection.value !== connection) return
    hostConnection.value = null
    canWrite.value = false
    clearControlRequest()
    remoteSerialConnected.value = false
    serialStore.setRemoteSessionState(false, false)
    rejectPendingWrites('peerShare.errors.connectionFailed')
    if (!closing && role.value === 'guest' && !terminalGuestFailure) {
      status.value = 'reconnecting'
      scheduleGuestReconnect()
    }
  }

  function scheduleGuestReconnect() {
    if (reconnectTimer || closing || terminalGuestFailure || role.value !== 'guest') return
    const delay = RECONNECT_DELAYS_MS[reconnectAttempt]
    if (delay === undefined) {
      setError('peerShare.errors.connectionFailed')
      return
    }
    reconnectAttempt += 1
    reconnectTimer = setTimeout(async () => {
      reconnectTimer = null
      if (closing || role.value !== 'guest') return
      try {
        let instance = peer.value
        if (!instance || instance.destroyed) instance = await constructPeer()
        else if (instance.disconnected) {
          instance.destroy()
          instance = await constructPeer()
        }
        const connected = await connectToHost(instance)
        if (!connected && !reconnectTimer) scheduleGuestReconnect()
      } catch {
        if (!reconnectTimer) scheduleGuestReconnect()
      }
    }, delay)
  }

  function rejectPendingWrites(key: ErrorKey) {
    for (const pending of pendingWrites.values()) {
      clearTimeout(pending.timer)
      pending.reject(errorFromKey(key))
    }
    pendingWrites.clear()
  }

  function requestControl() {
    const connection = hostConnection.value
    if (role.value !== 'guest' || !connection?.open || controlRequestPending.value) return
    controlRequestPending.value = true
    void sendMessage(connection, {
      version: PEER_PROTOCOL_VERSION,
      type: 'control:request',
    }).then((sent) => {
      if (!sent) {
        clearControlRequest()
        return
      }
      clearTimer(controlRequestTimer)
      controlRequestTimer = setTimeout(clearControlRequest, CONTROL_REQUEST_TIMEOUT_MS)
    })
  }

  function setWritePermission(peerId: string, allowed: boolean) {
    if (role.value !== 'host' || !participantFor(peerId)) return
    replaceParticipant(peerId, { canWrite: allowed, controlRequested: false })
    const connection = hostConnections.get(peerId)
    if (connection) {
      void sendMessage(connection, {
        version: PEER_PROTOCOL_VERSION,
        type: 'control:update',
        canWrite: allowed,
      })
      sendSessionState(peerId)
    }
  }

  function kickPeer(peerId: string) {
    if (role.value !== 'host') return
    const connection = hostConnections.get(peerId)
    if (!connection) return
    sendProtocolError(connection, 'kicked')
    void gracefullyCloseConnection(connection)
    removeHostConnection(peerId, connection)
  }

  function sendRemoteSerial(data: SerialPayload, format: SerialFormat = 'ASCII'): Promise<void> {
    const connection = hostConnection.value
    if (role.value !== 'guest' || !connection?.open || !canWrite.value || !remoteSerialConnected.value) {
      error.value = 'peerShare.errors.writeDenied'
      notice.value = 'peerShare.errors.writeDenied'
      return Promise.reject(errorFromKey('peerShare.errors.writeDenied'))
    }
    if ((format === 'RAW' && typeof data === 'string')
      || payloadByteLength(data) > MAX_SERIAL_WRITE_BYTES
      || pendingWrites.size >= MAX_PENDING_WRITES_PER_PEER) {
      error.value = 'peerShare.errors.writeFailed'
      notice.value = 'peerShare.errors.writeFailed'
      return Promise.reject(errorFromKey('peerShare.errors.writeFailed'))
    }

    const requestId = crypto.randomUUID()
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pendingWrites.delete(requestId)
        error.value = 'peerShare.errors.writeFailed'
        notice.value = 'peerShare.errors.writeFailed'
        reject(errorFromKey('peerShare.errors.writeFailed'))
      }, WRITE_RESULT_TIMEOUT_MS)
      pendingWrites.set(requestId, { resolve, reject, timer })
      void sendMessage(connection, {
        version: PEER_PROTOCOL_VERSION,
        type: 'serial:write',
        requestId,
        data,
        format,
      }).then((sent) => {
        if (sent) return
        const pending = pendingWrites.get(requestId)
        if (!pending) return
        clearTimeout(pending.timer)
        pendingWrites.delete(requestId)
        error.value = 'peerShare.errors.writeFailed'
        notice.value = 'peerShare.errors.writeFailed'
        reject(errorFromKey('peerShare.errors.writeFailed'))
      })
    })
  }

  async function stopSharing() {
    if (role.value !== 'host') return
    closing = true
    await Promise.all([...hostConnections.values()].map(async (connection) => {
      await sendMessage(connection, {
        version: PEER_PROTOCOL_VERSION,
        type: 'session:end',
        reason: 'host-ended',
      })
      await gracefullyCloseConnection(connection)
    }))
    await resetSession(true)
  }

  async function leaveSession() {
    if (role.value !== 'guest') return
    closing = true
    await resetSession(true)
  }

  async function resetSession(clearError: boolean, preserveError = false) {
    const wasGuest = role.value === 'guest'
    closing = true
    clearReconnectTimers()
    clearControlRequest()
    serialStore.removeEventListener('data', serialDataListener)
    serialStore.removeEventListener('connect', serialStateListener)
    serialStore.removeEventListener('disconnect', serialStateListener)

    for (const timer of connectionDeadlines.values()) clearTimeout(timer)
    connectionDeadlines.clear()
    for (const connection of [...deferredCloses.keys()]) forceCloseConnection(connection)
    rejectPendingWrites('peerShare.errors.connectionFailed')
    if (hostConnection.value) forceCloseConnection(hostConnection.value)
    hostConnection.value = null
    for (const connection of [...hostConnections.values()]) forceCloseConnection(connection)
    hostConnections.clear()
    pendingHostWrites.clear()
    skippedRanges.clear()
    peer.value?.destroy()
    peer.value = null
    if (wasGuest) serialStore.detachRemoteEndpoint()
    replayBuffer.clear()

    role.value = 'idle'
    status.value = 'idle'
    sessionId.value = ''
    shareUrl.value = ''
    participants.value = []
    canWrite.value = false
    remoteSerialConnected.value = false
    streamGap.value = null
    guestDisplayName = ''
    lastReceivedSeq = 0
    terminalGuestFailure = false
    if (clearError && !preserveError) error.value = null
    clearSessionQuery()
    closing = false
  }

  function dismissNotice() {
    notice.value = null
  }

  return {
    role,
    status,
    sessionId,
    shareUrl,
    participants,
    canWrite,
    controlRequestPending,
    remoteSerialConnected,
    error,
    notice,
    streamGap,
    isActive,
    peerCount,
    startSharing,
    stopSharing,
    joinSession,
    leaveSession,
    requestControl,
    setWritePermission,
    kickPeer,
    sendRemoteSerial,
    dismissNotice,
  }
})
