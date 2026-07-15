<script setup lang="ts">
import type { QuickCommand } from '~/composables/interface'

const props = defineProps<{
  modelValue: Omit<QuickCommand, 'id'>
  errors?: {
    name?: string
    command?: string
  }
}>()

const emit = defineEmits<{
  'update:modelValue': [value: Omit<QuickCommand, 'id'>]
}>()

const command = computed({
  get: () => props.modelValue,
  set: value => emit('update:modelValue', value)
})

const localCommand = computed({
  get: () => props.modelValue.format === 'HEX' ? formatHexInput(props.modelValue.command) : props.modelValue.command,
  set: (value: string) => emit('update:modelValue', {
    ...props.modelValue,
    command: props.modelValue.format === 'HEX' ? value.replace(/[^0-9A-Fa-f]/g, '') : value
  })
})

watch(() => props.modelValue.format, (format) => {
  if (format === 'HEX') {
    emit('update:modelValue', {
      ...props.modelValue,
      command: props.modelValue.command.replace(/[^0-9A-Fa-f]/g, '')
    })
  }
})
</script>

<template>
  <div class="space-y-4">
    <UFormField :label="$t('quickCommands.form.name')" name="name" :error="errors?.name" required>
      <UInput v-model="command.name" class="w-full" autofocus />
    </UFormField>

    <UFormField :label="$t('quickCommands.form.command')" name="command" :error="errors?.command" required>
      <UInput v-model="localCommand" class="w-full font-mono" spellcheck="false" />
    </UFormField>

    <div class="grid grid-cols-1 items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-4">
      <UFormField :label="$t('quickCommands.form.format')" name="format">
        <USelect v-model="command.format" class="w-full" :items="['ASCII', 'HEX']" />
      </UFormField>
      <USwitch v-model="command.addNewline" :label="$t('quickCommands.form.addNewline')" class="sm:pb-2" />
    </div>
  </div>
</template>
