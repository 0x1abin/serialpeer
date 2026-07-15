<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import { saveAs } from 'file-saver'
import { serialDB } from '~/utils/db'

interface LogFile {
  id: number
  content: string[]
  createdAt: number
  updatedAt: number
}

const store = useSerialStore()
const { t } = useI18n()
const toast = useToast()
const logFiles = ref<LogFile[]>([])
const deleteTarget = ref<LogFile | null>(null)
const isDeleting = ref(false)
let updateInterval: ReturnType<typeof setInterval> | undefined

const sortedLogFiles = computed(() => [...logFiles.value].sort((a, b) => b.updatedAt - a.updatedAt))
const mostRecentLogId = computed(() => sortedLogFiles.value.reduce((latest, file) => Math.max(latest, file.id), -1))

async function loadLogFiles() {
  logFiles.value = await serialDB.getLogFiles()
}

function formatFileSize(content: string[]) {
  const bytes = content.join('\n').length
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatTimestamp(timestamp: number) {
  const difference = Date.now() - timestamp
  if (difference < 60_000) return t('logRecords.timeFormat.justNow')
  if (difference < 3_600_000) return t('logRecords.timeFormat.minutesAgo', { n: Math.floor(difference / 60_000) })
  if (difference < 86_400_000) return t('logRecords.timeFormat.hoursAgo', { n: Math.floor(difference / 3_600_000) })
  return t('logRecords.timeFormat.daysAgo', { n: Math.floor(difference / 86_400_000) })
}

function formatDisplayName(timestamp: number) {
  return new Date(timestamp).toLocaleString()
}

function downloadLog(file: LogFile) {
  const content = file.content.join('\n').replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '')
  const timestamp = new Date(file.createdAt).toISOString().replace(/[:.]/g, '-')
  saveAs(new Blob([content], { type: 'text/plain;charset=utf-8' }), `SerialLog_${timestamp}.txt`)
}

async function confirmDelete() {
  if (!deleteTarget.value || isDeleting.value) return
  isDeleting.value = true
  try {
    await serialDB.deleteLogFile(deleteTarget.value.id)
    await loadLogFiles()
    deleteTarget.value = null
  } catch {
    toast.add({ title: t('logRecords.deleteFailed'), color: 'error', icon: 'i-lucide-circle-alert' })
  } finally {
    isDeleting.value = false
  }
}

function toggleLogging() {
  if (store.isLogRecording) void store.stopLogRecording()
  else store.startLogRecording()
}

function menuItems(file: LogFile): DropdownMenuItem[][] {
  return [[
    { label: t('logRecords.download'), icon: 'i-lucide-download', onSelect: () => downloadLog(file) },
    { label: t('logRecords.delete'), icon: 'i-lucide-trash-2', color: 'error', onSelect: () => { deleteTarget.value = file } }
  ]]
}

function updateDeleteDialog(open: boolean) {
  if (!open && !isDeleting.value) deleteTarget.value = null
}

onMounted(loadLogFiles)

watch(() => store.isLogRecording, (recording) => {
  if (recording) {
    if (!updateInterval) updateInterval = setInterval(loadLogFiles, 1000)
  } else if (updateInterval) {
    clearInterval(updateInterval)
    updateInterval = undefined
    void loadLogFiles()
  }
})

onUnmounted(() => {
  if (updateInterval) clearInterval(updateInterval)
})

defineExpose({ loadLogFiles })
</script>

<template>
  <UCard class="instrument-panel overflow-hidden" :ui="{ header: 'px-3 py-2.5 sm:px-3 sm:py-2.5', body: 'p-0 sm:p-0' }">
    <template #header>
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span v-if="store.isLogRecording" class="status-lamp status-lamp--error animate-pulse" aria-hidden="true" />
          <h3 class="text-sm font-semibold text-highlighted">{{ $t('logRecords.title') }}</h3>
        </div>
        <UTooltip :text="$t(store.isLogRecording ? 'logRecords.stopRecording' : 'logRecords.startRecording')">
          <UButton
            :color="store.isLogRecording ? 'error' : 'neutral'"
            :variant="store.isLogRecording ? 'soft' : 'ghost'"
            size="sm"
            :icon="store.isLogRecording ? 'i-lucide-square' : 'i-lucide-circle'"
            :aria-label="$t(store.isLogRecording ? 'logRecords.stopRecording' : 'logRecords.startRecording')"
            :disabled="!store.canReceive"
            @click="toggleLogging"
          />
        </UTooltip>
      </div>
    </template>

    <div v-if="sortedLogFiles.length" class="bench-scrollbar max-h-64 divide-y divide-default overflow-y-auto">
      <article v-for="file in sortedLogFiles" :key="file.id" class="flex items-center gap-2 px-3 py-2.5 transition-colors hover:bg-muted/50">
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2">
            <span v-if="store.isLogRecording && file.id === mostRecentLogId" class="status-lamp status-lamp--error animate-pulse" />
            <span class="truncate text-xs font-medium text-highlighted">{{ formatDisplayName(file.createdAt) }}</span>
          </div>
          <p class="mt-1 font-mono text-xs leading-4 text-muted">{{ formatFileSize(file.content) }} / {{ formatTimestamp(file.updatedAt) }}</p>
        </div>
        <UDropdownMenu :items="menuItems(file)">
          <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-ellipsis" :aria-label="$t('common.actions')" />
        </UDropdownMenu>
      </article>
    </div>

    <div v-else class="flex min-h-11 items-center gap-2 px-3 py-2.5 text-sm text-muted">
      <UIcon name="i-lucide-file-clock" class="size-4 shrink-0" aria-hidden="true" />
      <span>{{ $t('logRecords.noLogs') }}</span>
    </div>
  </UCard>

  <ConfirmDialog
    :open="Boolean(deleteTarget)"
    :title="$t('logRecords.deleteTitle')"
    :description="$t('logRecords.confirmDelete')"
    :confirm-label="$t('common.delete')"
    :loading="isDeleting"
    @update:open="updateDeleteDialog"
    @confirm="confirmDelete"
  />
</template>
