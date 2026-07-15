import type { QuickCommand, TimedCommand } from './interface'

export function useCommand() {
  const store = useSerialStore()

  const quickCommands = ref<QuickCommand[]>(
    loadJSON<QuickCommand[]>('serialQuickCommands', [])
  )

  const timedCommands = ref<TimedCommand[]>(
    loadJSON<TimedCommand[]>('serialTimedCommands', [])
  )

  const timerIds = new Map<string, NodeJS.Timeout>()

  // 监听 quickCommands 变化并保存到 localStorage
  watch(
    () => quickCommands.value,
    (newCommands) => {
      localStorage.setItem('serialQuickCommands', JSON.stringify(newCommands))
    },
    { deep: true }
  )

  // 监听 timedCommands 变化并保存到 localStorage
  watch(
    () => timedCommands.value,
    (newCommands) => {
      localStorage.setItem('serialTimedCommands', JSON.stringify(newCommands))
    },
    { deep: true }
  )

  /**
   * Quick command 操作
   */
  function addQuickCommand(command: QuickCommand) {
    quickCommands.value.push(command)
  }

  function removeQuickCommand(id: string) {
    quickCommands.value = quickCommands.value.filter((cmd) => cmd.id !== id)
  }

  function updateQuickCommand(command: QuickCommand) {
    const index = quickCommands.value.findIndex((cmd) => cmd.id === command.id)
    if (index !== -1) {
      quickCommands.value[index] = command
    }
  }

  async function sendQuickCommand(cmd: QuickCommand) {
    try {
      // HEX is validated inside sendData (single chokepoint).
      let dataToSend = cmd.command
      if (cmd.addNewline && cmd.format === 'ASCII') {
        dataToSend += '\r\n'
      }
      return await store.sendData(dataToSend, cmd.format)
    } catch (error) {
      console.error('Failed to send quick command:', error)
      throw error
    }
  }

  function getQuickCommandById(id: string) {
    return quickCommands.value.find(cmd => cmd.id === id)
  }

  /**
   * Timed command 操作
   */
  function addTimedCommand(command: TimedCommand) {
    timedCommands.value.push(command)
  }

  function removeTimedCommand(id: string) {
    stopTimedCommand(id)
    timedCommands.value = timedCommands.value.filter((cmd) => cmd.id !== id)
  }

  function startTimedCommand(id: string) {
    const command = timedCommands.value.find((cmd) => cmd.id === id)
    if (!command) return

    const quickCommand = getQuickCommandById(command.quickCommandId)
    if (!quickCommand) return

    command.isActive = true

    // Clamp at the chokepoint so a stray (or restored-from-localStorage)
    // interval of 1ms can never flood the port.
    const interval = Math.max(100, Number(command.interval) || 100)

    if (command.isLoop) {
      const timerId = setInterval(() => {
        void sendQuickCommand(quickCommand).catch(() => stopTimedCommand(command.id))
      }, interval)
      timerIds.set(command.id, timerId)
    } else {
      const timerId = setTimeout(() => {
        void sendQuickCommand(quickCommand).catch(() => undefined)
        stopTimedCommand(command.id)
      }, interval)
      timerIds.set(command.id, timerId)
    }
  }

  function stopTimedCommand(id: string) {
    const command = timedCommands.value.find((cmd) => cmd.id === id)
    if (!command) return

    const timerId = timerIds.get(command.id)
    if (timerId) {
      if (command.isLoop) {
        clearInterval(timerId)
      } else {
        clearTimeout(timerId)
      }
      timerIds.delete(command.id)
    }
    command.isActive = false
  }

  function updateTimedCommand(command: TimedCommand) {
    const index = timedCommands.value.findIndex((cmd) => cmd.id === command.id)
    if (index !== -1) {
      const existingCommand = timedCommands.value[index]
      if (!existingCommand) return
      // 如果命令处于活动状态，先停止它
      if (existingCommand.isActive) {
        stopTimedCommand(command.id)
      }
      // 更新命令
      timedCommands.value[index] = command
    }
  }

  function stopAllTimedCommands() {
    timedCommands.value.forEach((cmd) => {
      if (cmd.isActive) {
        stopTimedCommand(cmd.id)
      }
      cmd.isActive = false
    })
  }

  return {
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
  }
}
