export interface SerialMessage {
  id: string;
  timestamp: number;
  data: string;
  direction: 'received' | 'sent';
  format: 'HEX' | 'ASCII' | 'RAW';
}

export type SerialPayload = Uint8Array | string
export type SerialFormat = 'ASCII' | 'HEX' | 'RAW'

export function useSerialData() {
  const reader = ref<ReadableStreamDefaultReader | null>(null)
  const writer = ref<WritableStreamDefaultWriter | null>(null)
  const onData = ref<((data: string) => void) | null>(null)

  /**
   * Acquire reader/writer and pump incoming data until the stream ends.
   * The `finally` guarantees the reader lock is released and nulled however the
   * loop exits (clean cancel, EOF, or an unplug error) so a later reconnect is
   * never blocked by a dead, still-locked reader.
   */
  async function startReading(port: SerialPort) {
    await stopReading() // clean slate

    writer.value = port.writable?.getWriter() ?? null
    if (!writer.value) throw new Error('Failed to get serial writer')

    reader.value = port.readable?.getReader() ?? null
    if (!reader.value) throw new Error('Failed to get serial reader')

    // Fresh per-session decoder: stream:true keeps multibyte UTF-8 sequences
    // intact across arbitrary read-chunk boundaries.
    const decoder = new TextDecoder()
    try {
      while (true) {
        const { value, done } = await reader.value.read()
        if (done) break
        if (value) onData.value?.(decoder.decode(value, { stream: true }))
      }
    } finally {
      try { reader.value?.releaseLock() } catch { /* errored/cancelled stream */ }
      reader.value = null
    }
  }

  /**
   * Release reader and writer. Defensive: each step is independently guarded so
   * a dead handle can never wedge teardown.
   */
  async function stopReading() {
    if (reader.value) {
      try { await reader.value.cancel() } catch { /* ignore */ }
      try { reader.value.releaseLock() } catch { /* ignore */ }
      reader.value = null
    }
    if (writer.value) {
      try { await writer.value.close() } catch { /* ignore */ }
      try { writer.value.releaseLock() } catch { /* ignore */ }
      writer.value = null
    }
  }

  /**
   * Send data to the serial port.
   * @param data - Data to send
   * @param format - Data format ('ASCII' | 'HEX' | 'RAW')
   */
  async function sendData(data: SerialPayload, format: SerialFormat = 'ASCII') {
    if (!writer.value) return

    try {
      if (format === 'RAW') {
        return await writer.value.write(data)
      } else if (format === 'ASCII' && typeof data === 'string') {
        const bytes = new TextEncoder().encode(data)
        return await writer.value.write(bytes)
      } else if (format === 'HEX' && typeof data === 'string') {
        // Single validation chokepoint: every HEX sender (quick command, sender
        // box, …) goes through the same validate-then-encode path.
        const bytes = hexToUint8Array(validateAndFormatHex(data))
        return await writer.value.write(bytes)
      }
    } catch (error) {
      console.error('Failed to send data:', error)
      throw error
    }
  }

  return {
    startReading,
    stopReading,
    sendData,
    onData,
  }
}
