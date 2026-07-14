<template>
  <aside
    v-if="peerStore.notice"
    class="alert mb-3 min-h-0 rounded-xl border px-3 py-2.5 text-sm shadow-sm"
    :class="peerStore.notice.startsWith('peerShare.errors.') ? 'alert-error' : 'alert-info'"
    data-testid="peer-notice"
    role="status"
    aria-live="polite"
  >
    <Icon
      :name="peerStore.notice.startsWith('peerShare.errors.') ? 'mdi:alert-circle-outline' : 'mdi:information-outline'"
      class="h-5 w-5 shrink-0"
    />
    <span class="min-w-0 grow">{{ noticeMessage }}</span>
    <button
      type="button"
      class="btn btn-ghost btn-sm btn-circle shrink-0"
      :aria-label="$t('peerShare.notices.dismiss')"
      @click="peerStore.dismissNotice()"
    >
      <Icon name="mdi:close" class="h-4 w-4" />
    </button>
  </aside>
</template>

<script setup lang="ts">
const peerStore = usePeerSessionStore()
const { t, te } = useI18n()

const noticeMessage = computed(() => {
  const key = peerStore.notice
  if (!key) return ''
  return te(key) ? t(key) : key
})
</script>
