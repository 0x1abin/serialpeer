import { defineStore } from 'pinia'
import { useSerialPort } from '~/composables/useSerialPort'
import type { SerialConfig } from '~/composables/useSerialPort'
import type { QuickCommand, TimedCommand } from '~/composables/interface'
import { useSerialData } from '~/composables/useSerialData'
import { useLogRecord } from '~/composables/useLogRecord'
import { useCommand } from '~/composables/useCommand'

export interface LogConfig {
  maxSize: number;
  autoScroll: boolean;
  showTimestamp: boolean;
}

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
    sendData,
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
    error.value = null
    try {
      stopAllTimedCommands()

      const serialPort = await connect(config.value)
      if (!serialPort) return // user cancelled the port picker — stay silent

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

  onData.value = (data: string) => {
    triggerEvent('data', data)
  }

  return {
    config,
    quickCommands,
    timedCommands,
    isConnected,
    onData,
    connect: handleConnect,
    disconnect: handleDisconnect,
    sendData,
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