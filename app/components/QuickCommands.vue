<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import type { QuickCommand } from '~/composables/interface'

const { t } = useI18n()
const toast = useToast()
const store = useSerialStore()
const modalOpen = ref(false)
const editingId = ref<string | null>(null)
const deleteTarget = ref<QuickCommand | null>(null)
const formErrors = ref<{ name?: string; command?: string }>({})
const commandForm = ref<Omit<QuickCommand, 'id'>>(emptyCommand())

const isEditing = computed(() => Boolean(editingId.value))

function emptyCommand(): Omit<QuickCommand, 'id'> {
  return { name: '', command: '', format: 'ASCII', addNewline: false }
}

function openAddDialog() {
  editingId.value = null
  commandForm.value = emptyCommand()
  formErrors.value = {}
  modalOpen.value = true
}

function openEditDialog(command: QuickCommand) {
  editingId.value = command.id
  commandForm.value = {
    name: command.name,
    command: command.command,
    format: command.format,
    addNewline: command.addNewline
  }
  formErrors.value = {}
  modalOpen.value = true
}

function validateForm() {
  const name = commandForm.value.name.trim()
  const value = commandForm.value.command.trim()
  const duplicate = store.quickCommands.some(command => command.id !== editingId.value && command.name.trim() === name)
  const errors: { name?: string; command?: string } = {}
  if (!name) errors.name = t('quickCommands.validation.nameRequired')
  else if (duplicate) errors.name = t('quickCommands.duplicateNameError')
  if (!value) errors.command = t('quickCommands.validation.commandRequired')
  else if (commandForm.value.format === 'HEX' && value.replace(/\s/g, '').length % 2 !== 0) {
    errors.command = t('quickCommands.validation.hexPairs')
  }
  formErrors.value = errors
  return !errors.name && !errors.command
}

function handleSubmit() {
  if (!validateForm()) return
  const value = {
    ...commandForm.value,
    name: commandForm.value.name.trim(),
    command: commandForm.value.command.trim()
  }
  if (editingId.value) store.updateQuickCommand({ ...value, id: editingId.value })
  else store.addQuickCommand({ ...value, id: crypto.randomUUID() })
  modalOpen.value = false
}

async function sendCommand(command: QuickCommand) {
  try {
    await store.sendQuickCommand(command)
  } catch {
    toast.add({ title: t('serialSender.sendFailed'), description: t('serialSender.sendFailedHint'), color: 'error', icon: 'i-lucide-circle-alert' })
  }
}

function menuItems(command: QuickCommand): DropdownMenuItem[][] {
  return [[
    { label: t('common.edit'), icon: 'i-lucide-pencil', onSelect: () => openEditDialog(command) },
    { label: t('common.delete'), icon: 'i-lucide-trash-2', color: 'error', onSelect: () => { deleteTarget.value = command } }
  ]]
}

function confirmDelete() {
  if (!deleteTarget.value) return
  store.removeQuickCommand(deleteTarget.value.id)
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
        <h3 class="text-sm font-semibold text-highlighted">{{ $t('quickCommands.title') }}</h3>
        <UTooltip :text="$t('quickCommands.add')">
          <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-plus" :aria-label="$t('quickCommands.add')" @click="openAddDialog" />
        </UTooltip>
      </div>
    </template>

    <div v-if="store.quickCommands.length" class="divide-y divide-default">
      <article v-for="command in store.quickCommands" :key="command.id" class="group flex items-center gap-2 px-3 py-2.5 transition-colors hover:bg-muted/50">
        <button type="button" class="min-w-0 flex-1 text-left" @click="openEditDialog(command)">
          <span class="block truncate text-sm font-medium text-highlighted">{{ command.name }}</span>
          <span class="mt-0.5 block truncate font-mono text-[11px] text-muted">{{ command.command }}</span>
        </button>
        <UButton
          color="primary"
          variant="soft"
          size="sm"
          icon="i-lucide-play"
          :aria-label="$t('quickCommands.send')"
          :disabled="!store.canSend"
          @click="sendCommand(command)"
        />
        <UDropdownMenu :items="menuItems(command)">
          <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-ellipsis" :aria-label="$t('common.actions')" />
        </UDropdownMenu>
      </article>
    </div>

    <div v-else class="flex min-h-11 items-center gap-2 px-3 py-2.5 text-sm text-muted">
      <UIcon name="i-lucide-terminal-square" class="size-4 shrink-0" aria-hidden="true" />
      <span>{{ $t('quickCommands.noCommands') }}</span>
    </div>
  </UCard>

  <UModal
    v-model:open="modalOpen"
    :title="$t(isEditing ? 'quickCommands.edit' : 'quickCommands.add')"
    :description="$t('quickCommands.form.description')"
  >
    <template #body>
      <UForm id="quick-command-form" :state="commandForm" @submit="handleSubmit">
        <QuickCommandForm v-model="commandForm" :errors="formErrors" />
      </UForm>
    </template>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton color="neutral" variant="outline" :label="$t('common.cancel')" @click="closeModal" />
        <UButton type="submit" form="quick-command-form" icon="i-lucide-check" :label="$t(isEditing ? 'common.save' : 'common.add')" />
      </div>
    </template>
  </UModal>

  <ConfirmDialog
    :open="Boolean(deleteTarget)"
    :title="$t('quickCommands.deleteTitle')"
    :description="$t('quickCommands.deleteDescription', { name: deleteTarget?.name ?? '' })"
    :confirm-label="$t('common.delete')"
    @update:open="updateDeleteDialog"
    @confirm="confirmDelete"
  />
</template>
