
export interface SerialConfig {
  baudRate: number;
  dataBits: 7 | 8;
  stopBits: 1 | 2;
  parity: 'none' | 'even' | 'odd';
}

export function useSerialPort() {
  const port = ref<SerialPort | null>(null)
  const isConnected = ref(false)

  /**
   * Open the serial port. Returns the port, or null if the user cancelled the
   * picker. Throws (with a stable `.name`) on a real failure so the store can
   * map it to an i18n'd message.
   */
  async function connect(config: SerialConfig): Promise<SerialPort | null> {
    if (!navigator.serial) {
      const e = new Error('Web Serial API not supported')
      e.name = 'UnsupportedError'
      throw e
    }

    let newPort: SerialPort
    try {
      newPort = await navigator.serial.requestPort()
    } catch (e) {
      if ((e as Error).name === 'NotFoundError') return null // user cancelled the picker
      throw e
    }

    await newPort.open({
      baudRate: config.baudRate,
      dataBits: config.dataBits,
      stopBits: config.stopBits,
      parity: config.parity,
    })

    port.value = newPort
    isConnected.value = true
    return port.value
  }

  /**
   * Tear down the connection. Never throws — closing an already-unplugged port
   * rejects, but we must still reset state and release the handle.
   */
  async function disconnect() {
    if (port.value) {
      try {
        await port.value.close()
      } catch (e) {
        console.warn('Failed to close serial port:', e)
      }
      port.value = null
    }
    isConnected.value = false
  }

  return {
    isConnected,
    connect,
    disconnect,
  }
}
