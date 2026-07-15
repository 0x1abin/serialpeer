<script setup lang="ts">
withDefaults(defineProps<{
  open: boolean
  title: string
  description: string
  confirmLabel: string
  loading?: boolean
}>(), {
  loading: false
})

const emit = defineEmits<{
  'update:open': [value: boolean]
  confirm: []
}>()

function updateOpen(value: boolean) {
  emit('update:open', value)
}
</script>

<template>
  <UModal
    :open="open"
    :title="title"
    :description="description"
    :dismissible="!loading"
    @update:open="updateOpen"
  >
    <template #body>
      <div class="flex items-start gap-3 rounded-md border border-error/20 bg-error/5 p-3 text-sm" aria-hidden="true">
        <UIcon name="i-lucide-triangle-alert" class="mt-0.5 size-5 shrink-0 text-error" />
        <p class="leading-relaxed text-muted">{{ description }}</p>
      </div>
    </template>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton color="neutral" variant="outline" :label="$t('common.cancel')" :disabled="loading" @click="updateOpen(false)" />
        <UButton
          color="error"
          icon="i-lucide-trash-2"
          :label="confirmLabel"
          :loading="loading"
          data-testid="confirm-destructive-action"
          @click="$emit('confirm')"
        />
      </div>
    </template>
  </UModal>
</template>
