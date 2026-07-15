<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import type { TimedCommand } from '~/composables/interface'

const store = useSerialStore()
const { t } = useI18n()
const modalOpen = ref(false)
const editingId = ref<string | null>(null)
const deleteTarget = ref<TimedCommand | null>(null)
const formErrors = ref<{ quickCommandId?: string; interval?: string }>({})
const commandForm = ref<Omit<TimedCommand, 'id' | 'isActive'>>(emptyCommand())

const isEditing = computed(() => Boolean(editingId.value))

function emptyCommand(): Omit<TimedCommand, 'id' | 'isActive'> {
  return { quickCommandId: '', interval: 1000, isLoop: false }
}

function commandName(id: string) {
  return store.quickCommands.find(command => command.id === id)?.name ?? t('timedCommands.unknownCommand')
}

function openAddDialog() {
  if (!store.quickCommands.length) return
  editingId.value = null
  commandForm.value = emptyCommand()
  formErrors.value = {}
  modalOpen.value = true
}

function openEditDialog(command: TimedCommand) {
  editingId.value = command.id
  commandForm.value = {
    quickCommandId: command.quickCommandId,
    interval: command.interval,
    isLoop: command.isLoop
  }
  formErrors.value = {}
  modalOpen.value = true
}

function validateForm() {
  const errors: { quickCommandId?: string; interval?: string } = {}
  if (!commandForm.value.quickCommandId) errors.quickCommandId = t('timedCommands.validation.commandRequired')
  if (!Number.isInteger(commandForm.value.interval) || commandForm.value.interval < 100) {
    errors.interval = t('timedCommands.validation.interval')
  }
  formErrors.value = errors
  return !errors.quickCommandId && !errors.interval
}

function handleSubmit() {
  if (!validateForm()) return
  const value = { ...commandForm.value, isActive: false }
  if (editingId.value) store.updateTimedCommand({ ...value, id: editingId.value })
  else store.addTimedCommand({ ...value, id: crypto.randomUUID() })
  modalOpen.value = false
}

function toggleCommand(command: TimedCommand) {
  if (command.isActive) store.stopTimedCommand(command.id)
  else store.startTimedCommand(command.id)
}

function menuItems(command: TimedCommand): DropdownMenuItem[][] {
  return [[
    { label: t('common.edit'), icon: 'i-lucide-pencil', onSelect: () => openEditDialog(command) },
    { label: t('common.delete'), icon: 'i-lucide-trash-2', color: 'error', onSelect: () => { deleteTarget.value = command } }
  ]]
}

function confirmDelete() {
  if (!deleteTarget.value) return
  store.removeTimedCommand(deleteTarget.value.id)
  deleteTarget.value = null
}

function closeModal() {
  modalOpen.value = false
}

function updateDeleteDialog(open: boolean) {
  if (!open) deleteTarget.value = null
}
</script>

<template>
  <UCard class="instrument-panel overflow-hidden" :ui="{ header: 'px-3 py-2.5 sm:px-3 sm:py-2.5', body: 'p-0 sm:p-0' }">
    <template #header>
      <div class="flex items-center justify-between gap-2">
        <h3 class="text-sm font-semibold text-highlighted">{{ $t('timedCommands.title') }}</h3>
        <UTooltip :text="store.quickCommands.length ? $t('timedCommands.add') : $t('timedCommands.requiresQuickCommand')">
          <UButton
            color="neutral"
            variant="ghost"
            size="sm"
            icon="i-lucide-plus"
            :aria-label="$t('timedCommands.add')"
            :disabled="!store.quickCommands.length"
            @click="openAddDialog"
          />
        </UTooltip>
      </div>
    </template>

    <div v-if="store.timedCommands.length" class="divide-y divide-default">
      <article v-for="command in store.timedCommands" :key="command.id" class="flex items-center gap-2 px-3 py-2.5 transition-colors hover:bg-muted/50">
        <button type="button" class="min-w-0 flex-1 text-left" @click="openEditDialog(command)">
          <span class="block truncate text-sm font-medium text-highlighted">{{ commandName(command.quickCommandId) }}</span>
          <span class="mt-0.5 block font-mono text-[11px] text-muted">
            {{ command.interval }}ms / {{ $t(command.isLoop ? 'timedCommands.loop' : 'timedCommands.once') }}
          </span>
        </button>
        <UButton
          :color="command.isActive ? 'error' : 'success'"
          variant="soft"
          size="sm"
          :icon="command.isActive ? 'i-lucide-square' : 'i-lucide-play'"
          :aria-label="$t(command.isActive ? 'timedCommands.stop' : 'timedCommands.start')"
          :disabled="!store.canSend"
          @click="toggleCommand(command)"
        />
        <UDropdownMenu :items="menuItems(command)">
          <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-ellipsis" :aria-label="$t('common.actions')" />
        </UDropdownMenu>
      </article>
    </div>

    <div v-else class="flex min-h-11 items-center gap-2 px-3 py-2.5 text-sm text-muted">
      <UIcon name="i-lucide-timer" class="size-4 shrink-0" aria-hidden="true" />
      <span>{{ $t('timedCommands.noCommands') }}</span>
    </div>
  </UCard>

  <UModal
    v-model:open="modalOpen"
    :title="$t(isEditing ? 'timedCommands.edit' : 'timedCommands.add')"
    :description="$t('timedCommands.form.description')"
  >
    <template #body>
      <UForm id="timed-command-form" :state="commandForm" @submit="handleSubmit">
        <TimedCommandForm v-model="commandForm" :quick-commands="store.quickCommands" :errors="formErrors" />
      </UForm>
    </template>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton color="neutral" variant="outline" :label="$t('common.cancel')" @click="closeModal" />
        <UButton type="submit" form="timed-command-form" icon="i-lucide-check" :label="$t(isEditing ? 'common.save' : 'common.add')" />
      </div>
    </template>
  </UModal>

  <ConfirmDialog
    :open="Boolean(deleteTarget)"
    :title="$t('timedCommands.deleteTitle')"
    :description="$t('timedCommands.deleteDescription', { name: deleteTarget ? commandName(deleteTarget.quickCommandId) : '' })"
    :confirm-label="$t('common.delete')"
    @update:open="updateDeleteDialog"
    @confirm="confirmDelete"
  />
</template>
