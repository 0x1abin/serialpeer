import { serialDB } from '~/utils/db'

export function useLogRecord() {
  const currentLogId = ref<number | null>(null)
  const isLogRecording = ref(false)
  const store = useSerialStore()

  // Authoritative in-memory copy of the active session's log. The DB is just a
  // durable mirror written from this — never read back mid-session — which is
  // what removes the read-modify-write lost-update race.
  let content: string[] = []
  let createdAt = 0
  let partialLine = ''
  let dirty = false
  let saveTimeout: ReturnType<typeof setTimeout> | null = null
  let saveChain: Promise<unknown> = Promise.resolve() // serializes DB writes

  const SAVE_INTERVAL = 35000
  const FLUSH_EVERY_LINES = 1000

  /**
   * Persist the current content. Writes are chained so two flushes never
   * overlap; on failure the data is kept (dirty stays true) and recording is
   * stopped so the pulsing "recording" dot doesn't lie.
   *
   * ponytail: rewrites the whole content[] each flush — O(n^2) bytes over a
   * very long high-rate session. Upgrade path: append-only [logId,seq] store
   * via an IDB v1->v2 upgrade. Not worth it until huge logs are a real workload.
   */
  function flush() {
    if (saveTimeout) { clearTimeout(saveTimeout); saveTimeout = null }
    const id = currentLogId.value
    if (id == null || !dirty) return saveChain
    dirty = false
    const snapshot = content.slice()
    saveChain = saveChain.then(() =>
      serialDB.updateLogFile(id, snapshot, createdAt).catch((e) => {
        console.error('Failed to save log:', e)
        dirty = true // keep the data; surface honestly by stopping the recorder
        isLogRecording.value = false
        store.removeEventListener('data', handleData)
      })
    )
    return saveChain
  }

  function scheduleFlush() {
    // Throttle (not debounce): a slow steady trickle still flushes on schedule.
    if (!saveTimeout) saveTimeout = setTimeout(flush, SAVE_INTERVAL)
  }

  /** Split incoming data into complete lines, carrying any partial line over. */
  function processReceivedData(data: string): string[] {
    const text = partialLine + data
    const parts = text.split(/\r\n|\n|\r/)
    partialLine = parts.pop() || ''
    return parts.filter(line => line)
  }

  function handleData(event: SerialEvent) {
    if (event.key !== 'data') return
    const lines = processReceivedData(event.data)
    if (lines.length === 0) return
    content.push(...lines)
    dirty = true
    if (content.length % FLUSH_EVERY_LINES === 0) flush()
    else scheduleFlush()
  }

  /** Best-effort flush when the tab is hidden/closed (crash durability). */
  function onHidden() {
    if (isLogRecording.value && document.visibilityState === 'hidden') flush()
  }

  async function startLogRecording() {
    if (isLogRecording.value) return
    isLogRecording.value = true

    content = []
    partialLine = ''
    dirty = false
    createdAt = Date.now()
    currentLogId.value = await serialDB.saveLogFile({
      content: [],
      createdAt,
      updatedAt: createdAt,
    }) as number

    store.addEventListener('data', handleData)
    window.addEventListener('visibilitychange', onHidden)
    window.addEventListener('pagehide', onHidden)
  }

  async function stopLogRecording() {
    if (!isLogRecording.value) return
    isLogRecording.value = false

    store.removeEventListener('data', handleData)
    window.removeEventListener('visibilitychange', onHidden)
    window.removeEventListener('pagehide', onHidden)

    // Flush the trailing partial line plus any buffered content.
    if (partialLine) { content.push(partialLine); partialLine = ''; dirty = true }
    await flush()
    await saveChain

    currentLogId.value = null
  }

  return {
    isLogRecording,
    startLogRecording,
    stopLogRecording,
  }
}
