<script setup lang="ts">
const peerStore = usePeerSessionStore()
const { t, te } = useI18n()

const isError = computed(() => peerStore.notice?.startsWith('peerShare.errors.') ?? false)
const noticeMessage = computed(() => {
  const key = peerStore.notice
  if (!key) return ''
  return te(key) ? t(key) : key
})
</script>

<template>
  <aside
    v-if="peerStore.notice"
    class="instrument-panel flex min-h-11 items-center gap-3 rounded-md px-3 py-2 text-sm"
    data-testid="peer-notice"
    :role="isError ? 'alert' : 'status'"
    :aria-live="isError ? 'assertive' : 'polite'"
  >
    <UIcon :name="isError ? 'i-lucide-circle-alert' : 'i-lucide-info'" class="size-5 shrink-0" :class="isError ? 'text-error' : 'text-info'" />
    <span class="min-w-0 flex-1">{{ noticeMessage }}</span>
    <UButton
      color="neutral"
      variant="ghost"
      size="sm"
      icon="i-lucide-x"
      :aria-label="$t('peerShare.notices.dismiss')"
      @click="peerStore.dismissNotice()"
    />
  </aside>
</template>
