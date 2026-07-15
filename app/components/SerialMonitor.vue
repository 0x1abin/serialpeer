<script setup lang="ts">
import { saveAs } from 'file-saver'
import '@xterm/xterm/css/xterm.css'
import { useTerminal } from '~/composables/useTerminal'
import { handleKeyboardEvent } from '~/utils/keyboardHandler'

const store = useSerialStore()
const { t } = useI18n()
const toast = useToast()
const terminalContainer = ref<HTMLElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const maximizeButtonRef = ref<{ $el?: HTMLElement } | null>(null)
const isMaximized = ref(false)
const { terminal, initTerminal, handleResize, dispose } = useTerminal()

let resizeObserver: ResizeObserver | undefined
let previousOverflow = ''
let restoreFocusTo: HTMLElement | null = null

function writeToTerminal(event: SerialEvent) {
  if (event?.data) terminal.value?.write(event.data)
}

function reportWriteFailure() {
  toast.add({
    title: t('serialSender.sendFailed'),
    description: t('serialSender.sendFailedHint'),
    color: 'error',
    icon: 'i-lucide-circle-alert'
  })
}

onMounted(async () => {
  if (!terminalContainer.value) return

  initTerminal(terminalContainer.value)
  terminal.value?.onKey((event) => {
    void handleKeyboardEvent(event, store).catch(reportWriteFailure)
  })
  terminal.value?.onData((data) => {
    if (!store.canSend || data.length <= 1) return
    void store.sendData(data, 'ASCII').catch(reportWriteFailure)
  })

  window.addEventListener('resize', handleResize)
  store.addEventListener('data', writeToTerminal)
  resizeObserver = new ResizeObserver(() => handleResize())
  resizeObserver.observe(terminalContainer.value)

  await document.fonts.ready
  handleResize()
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  store.removeEventListener('data', writeToTerminal)
  resizeObserver?.disconnect()
  document.documentElement.style.overflow = previousOverflow
  dispose()
})

watch(isMaximized, async (maximized) => {
  if (maximized) {
    restoreFocusTo = document.activeElement as HTMLElement | null
    previousOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
  } else {
    document.documentElement.style.overflow = previousOverflow
    restoreFocusTo?.focus()
  }
  await nextTick()
  handleResize()
  if (maximized) (maximizeButtonRef.value?.$el ?? maximizeButtonRef.value as unknown as HTMLElement)?.focus?.()
})

function handleDialogKeydown(event: KeyboardEvent) {
  if (!isMaximized.value) return
  if (event.key === 'Escape') {
    event.preventDefault()
    isMaximized.value = false
    return
  }
  if (event.key !== 'Tab' || !panelRef.value) return

  const focusable = [...panelRef.value.querySelectorAll<HTMLElement>(
    'button:not([disabled]), [href], textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  )]
  if (!focusable.length) return
  const first = focusable[0]
  const last = focusable[focusable.length - 1]
  if (!first || !last) return
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

function clearTerminal() {
  terminal.value?.clear()
}

function exportLogs() {
  if (!terminal.value) return
  const buffer = terminal.value.buffer.active
  const lines: string[] = []
  for (let index = 0; index < buffer.length; index += 1) {
    const line = buffer.getLine(index)
    if (line) lines.push(line.translateToString(true))
  }
  const content = lines.join('\n').replace(/\n+$/, '\n')
  saveAs(new Blob([content], { type: 'text/plain;charset=utf-8' }), `serial-logs-${new Date().toISOString()}.txt`)
}

function toggleMaximize() {
  isMaximized.value = !isMaximized.value
}
</script>

<template>
  <div
    v-if="isMaximized"
    class="console-backdrop fixed inset-0 z-[90]"
    data-testid="serial-monitor-backdrop"
    aria-hidden="true"
  />

  <Teleport to="body" :disabled="!isMaximized">
    <section
      ref="panelRef"
      class="flex min-h-0 flex-1 flex-col"
      :class="isMaximized ? 'console-dialog fixed inset-2 z-[100] overflow-hidden rounded-lg border sm:inset-4' : ''"
      data-testid="serial-monitor-panel"
      :data-maximized="isMaximized ? 'true' : 'false'"
      :role="isMaximized ? 'dialog' : undefined"
      :aria-modal="isMaximized ? 'true' : undefined"
      :aria-label="$t('serialMonitor.title')"
      @keydown="handleDialogKeydown"
    >
      <div class="flex min-h-12 shrink-0 items-center justify-between gap-2.5 px-2.5 sm:px-3">
        <div class="min-w-0">
          <p class="bench-eyebrow">Live stream / RX TX</p>
          <div class="mt-1 flex items-center gap-2">
            <span class="status-lamp" :class="store.canReceive ? 'status-lamp--online' : ''" aria-hidden="true" />
            <h2 class="truncate text-sm font-semibold text-highlighted sm:text-base">{{ $t('serialMonitor.title') }}</h2>
          </div>
        </div>

        <div class="flex items-center gap-1">
          <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-eraser" :label="$t('serialMonitor.clear')" @click="clearTerminal" />
          <UButton class="hidden sm:inline-flex" color="neutral" variant="ghost" size="sm" icon="i-lucide-download" :label="$t('serialMonitor.export')" @click="exportLogs" />
          <UTooltip :text="isMaximized ? $t('serialMonitor.minimize') : $t('serialMonitor.maximize')">
            <UButton
              ref="maximizeButtonRef"
              color="neutral"
              variant="ghost"
              size="sm"
              :icon="isMaximized ? 'i-lucide-minimize-2' : 'i-lucide-maximize-2'"
              data-testid="serial-monitor-maximize"
              :aria-label="isMaximized ? $t('serialMonitor.minimize') : $t('serialMonitor.maximize')"
              @click="toggleMaximize"
            />
          </UTooltip>
        </div>
      </div>

      <div class="min-h-0 flex-1 px-2 pb-2 sm:px-2.5 sm:pb-2.5">
        <div
          ref="terminalContainer"
          class="serial-terminal console-surface h-full min-h-[12rem] overflow-hidden rounded-lg sm:min-h-[16rem]"
          data-testid="terminal-surface"
        />
      </div>
    </section>
  </Teleport>
</template>

<style scoped>
:deep(.xterm) {
  height: 100%;
  padding: 0.625rem;
}

:deep(.xterm-viewport) {
  overflow-y: auto !important;
  scrollbar-color: var(--console-scrollbar) transparent;
  scrollbar-width: thin;
}

:deep(.xterm:focus) {
  outline: 2px solid color-mix(in srgb, var(--ui-primary) 72%, transparent);
  outline-offset: -2px;
}

@media (max-height: 640px) {
  .serial-terminal {
    min-height: 9rem !important;
  }
}
</style>
