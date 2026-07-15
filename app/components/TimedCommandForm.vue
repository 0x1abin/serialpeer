<script setup lang="ts">
import type { TimedCommand, QuickCommand } from '~/composables/interface'

const props = defineProps<{
  modelValue: Omit<TimedCommand, 'id' | 'isActive'>
  quickCommands: QuickCommand[]
  errors?: {
    quickCommandId?: string
    interval?: string
  }
}>()

const emit = defineEmits<{
  'update:modelValue': [value: Omit<TimedCommand, 'id' | 'isActive'>]
}>()

const command = computed({
  get: () => props.modelValue,
  set: value => emit('update:modelValue', value)
})

const commandItems = computed(() => props.quickCommands.map(item => ({ label: item.name, value: item.id })))
</script>

<template>
  <div class="space-y-4">
    <UFormField :label="$t('timedCommands.form.quickCommand')" name="quickCommandId" :error="errors?.quickCommandId" required>
      <USelect
        v-model="command.quickCommandId"
        class="w-full"
        :items="commandItems"
        value-key="value"
        :placeholder="$t('timedCommands.form.selectCommand')"
      />
    </UFormField>

    <UFormField :label="$t('timedCommands.interval')" name="interval" :error="errors?.interval" required>
      <UInputNumber v-model="command.interval" class="w-full" :min="100" :step="100" />
    </UFormField>

    <USwitch v-model="command.isLoop" :label="$t('timedCommands.loop')" />
  </div>
</template>
