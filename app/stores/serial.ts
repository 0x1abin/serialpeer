import { defineStore } from 'pinia'
import { useSerialPort } from '~/composables/useSerialPort'
import type { SerialConfig } from '~/composables/useSerialPort'
import type { QuickCommand, SerialEvent, TimedCommand } from '~/composables/interface'
import { useSerialData } from '~/composables/useSerialData'
import type { SerialFormat, SerialPayload } from '~/composables/useSerialData'
import { useLogRecord } from '~/composables/useLogRecord'
import { useCommand } from '~/composables/useCommand'

export interface LogConfig {
  maxSize: number;
  autoScroll: boolean;
  showTimestamp: boolean;
}

export type RemoteSerialSender = (
  data: SerialPayload,
  format: SerialFormat
) => Promise<unknown>

export type SerialConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'disconnecting'

export const useSerialStore = defineStore('serial', () => {
  // Plain map — the listener arrays are never read reactively.
  const eventListeners: { [key: string]: ((event: SerialEvent) => void)[] } = {}

  const {
    isConnected,
    connect,
    disconnect
  } = useSerialPort()

  const {
    startReading,
    stopReading,
    sendData: sendLocalDataInternal,
    onData,
  } = useSerialData()

  const {
    isLogRecording,
    startLogRecording,
    stopLogRecording,
  } = useLogRecord()

  const {
    quickCommands,
    timedCommands,
    addQuickCommand,
    removeQuickCommand,
    updateQuickCommand,
    sendQuickCommand,
    addTimedCommand,
    removeTimedCommand,
    startTimedCommand,
    stopTimedCommand,
    updateTimedCommand,
    stopAllTimedCommands
  } = useCommand()

  // Reactive state
  const config = ref<SerialConfig>({
    baudRate: 115200,
    dataBits: 8,
    stopBits: 1,
    parity: 'none',
  })
  const connectionStatus = ref<SerialConnectionStatus>('disconnected')

  // A guest session is a second serial transport. Keep it separate from the
  // physical port so the UI can distinguish "device online" from "peer online".
  const isSessionConnected = ref(false)
  const remoteWriteAllowed = ref(false)
  let remoteSender: RemoteSerialSender | null = null

  const canSend = computed(() =>
    isConnected.value
    || Boolean(isSessionConnected.value && remoteWriteAllowed.value && remoteSender)
  )
  const canReceive = computed(() => isConnected.value || isSessionConnected.value)

  // Holds an i18n key (or null), rendered via $t() in the UI.
  const error = ref<string | null>(null)

  /**
   * Handle serial port connection.
   * `startReading` only returns once the read loop ends — cleanly on a
   * user-initiated disconnect, or via a thrown error when the device is
   * unplugged. Either way we make sure the connection is fully torn down so the
   * UI never gets stuck showing "connected" against a dead port.
   */
  async function handleConnect() {
    if (connectionStatus.value !== 'disconnected') return
    error.value = null
    if (isSessionConnected.value) {
      error.value = 'serialConnect.errors.remoteSessionActive'
      return
    }
    try {
      connectionStatus.value = 'connecting'
      stopAllTimedCommands()

      const serialPort = await connect(config.value)
      if (!serialPort) {
        connectionStatus.value = 'disconnected'
        return // user cancelled the port picker — stay silent
      }

      connectionStatus.value = 'connected'
      triggerEvent('connect', { port: serialPort })
      await startReading(serialPort)
    } catch (err) {
      const name = (err as Error)?.name
      if (name === 'UnsupportedError') {
        error.value = 'serialConnect.errors.unsupported'
      } else if (name !== 'NotFoundError') {
        error.value = 'serialConnect.errors.connectFailed'
      }
      // Reset state + release locks (covers unplug mid-session and open failure).
      await handleDisconnect()
    }
  }

  /**
   * Handle serial port disconnection. Idempotent and non-throwing so it is safe
   * to call from the connect error path and from an unexpected unplug.
   */
  async function handleDisconnect() {
    if (connectionStatus.value === 'disconnecting') return
    connectionStatus.value = 'disconnecting'
    try {
      if (isLogRecording.value) {
        await stopLogRecording()
      }
      stopAllTimedCommands()
      await stopReading()
      await disconnect()
      triggerEvent('disconnect', null)
    } catch (err) {
      console.error('Disconnect cleanup failed:', err)
    } finally {
      connectionStatus.value = 'disconnected'
    }
  }

  function addEventListener(event: string, callback: (e: SerialEvent) => void) {
    if (!eventListeners[event]) {
      eventListeners[event] = []
    }
    eventListeners[event].push(callback)
  }

  function removeEventListener(event: string, callback: (e: SerialEvent) => void) {
    if (eventListeners[event]) {
      eventListeners[event] = eventListeners[event].filter(cb => cb !== callback)
    }
  }

  function triggerEvent(event: string, data: any) {
    eventListeners[event]?.forEach(listener => listener({ key: event, data }))
  }

  /** Write directly to the physical serial port (used by the P2P host). */
  async function sendLocalData(data: SerialPayload, format: SerialFormat = 'ASCII') {
    if (!isConnected.value) {
      const err = new Error('The local serial port is not connected')
      err.name = 'InvalidStateError'
      throw err
    }
    return sendLocalDataInternal(data, format)
  }

  /** Write to whichever transport owns the current workspace. */
  async function sendData(data: SerialPayload, format: SerialFormat = 'ASCII') {
    if (isConnected.value) {
      return sendLocalData(data, format)
    }
    if (isSessionConnected.value && remoteWriteAllowed.value && remoteSender) {
      return remoteSender(data, format)
    }

    const err = new Error('The serial session is read-only or disconnected')
    err.name = 'NotAllowedError'
    throw err
  }

  function attachRemoteEndpoint(sender: RemoteSerialSender) {
    if (isConnected.value) {
      throw new Error('Disconnect the local serial port before joining a remote session')
    }
    remoteSender = sender
  }

  function setRemoteSessionState(connected: boolean, canWrite: boolean) {
    isSessionConnected.value = connected
    remoteWriteAllowed.value = connected && canWrite
    if (!remoteWriteAllowed.value) stopAllTimedCommands()
  }

  function detachRemoteEndpoint() {
    remoteSender = null
    isSessionConnected.value = false
    remoteWriteAllowed.value = false
    stopAllTimedCommands()
    if (isLogRecording.value) void stopLogRecording()
  }

  /** Feed host output through the same event path used by the local terminal. */
  function injectPeerData(data: string) {
    triggerEvent('data', data)
  }

  onData.value = (data: string) => {
    triggerEvent('data', data)
  }

  return {
    config,
    connectionStatus,
    quickCommands,
    timedCommands,
    isConnected,
    isSessionConnected,
    canSend,
    canReceive,
    onData,
    connect: handleConnect,
    disconnect: handleDisconnect,
    sendData,
    sendLocalData,
    attachRemoteEndpoint,
    setRemoteSessionState,
    detachRemoteEndpoint,
    injectPeerData,
    addQuickCommand,
    removeQuickCommand,
    updateQuickCommand,
    sendQuickCommand,
    error,
    addTimedCommand,
    removeTimedCommand,
    startTimedCommand,
    stopTimedCommand,
    updateTimedCommand,
    isLogRecording,
    startLogRecording,
    stopLogRecording,
    addEventListener,
    removeEventListener,
  }
})

export type SerialStore = ReturnType<typeof useSerialStore>
