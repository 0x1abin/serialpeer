<script setup lang="ts">
defineEmits<{
  openShare: []
}>()

const peerStore = usePeerSessionStore()
const serialStore = useSerialStore()
const { t, te } = useI18n()

const linkIsLive = computed(() => peerStore.status === 'connected' || peerStore.status === 'waiting')
const pendingRequestCount = computed(() => peerStore.role === 'host'
  ? peerStore.participants.filter(participant => participant.controlRequested).length
  : 0)
const deviceOnline = computed(() => peerStore.role === 'host' ? serialStore.isConnected : peerStore.remoteSerialConnected)
const statusLabel = computed(() => {
  const key = `peerShare.status.${peerStore.status}`
  return te(key) ? t(key) : peerStore.status
})
const roleLabel = computed(() => t(`peerShare.role.${peerStore.role}`))
const lampClass = computed(() => ({
  'status-lamp--online': linkIsLive.value,
  'status-lamp--working': ['starting', 'joining', 'reconnecting'].includes(peerStore.status),
  'status-lamp--error': peerStore.status === 'error'
}))
const accessibleStatus = computed(() => t('peerShare.sessionBar.announcement', {
  status: statusLabel.value,
  device: t(deviceOnline.value ? 'peerShare.device.online' : 'peerShare.device.offline')
}))
</script>

<template>
  <section
    v-if="peerStore.isActive"
    class="session-rail instrument-panel"
    data-testid="session-status"
    :data-status="peerStore.status"
    :aria-label="$t('peerShare.sessionBar.label')"
  >
    <div class="flex min-w-0 items-center gap-3">
      <div class="hidden shrink-0 items-center gap-2 sm:flex" aria-hidden="true">
        <span class="signal-node" :class="deviceOnline ? 'signal-node--online' : 'signal-node--offline'">
          <UIcon name="i-lucide-cable" class="size-3.5" />
        </span>
        <span class="signal-trace" :class="{ 'signal-trace--live': linkIsLive }"><i /></span>
        <span class="signal-node" :class="linkIsLive ? 'signal-node--online' : 'signal-node--pending'">
          <UIcon name="i-lucide-radio-tower" class="size-3.5" />
        </span>
      </div>

      <div class="min-w-0">
        <div class="flex items-center gap-2">
          <span class="status-lamp" :class="lampClass" aria-hidden="true" />
          <span class="truncate text-sm font-semibold text-highlighted" data-testid="session-status-label">{{ statusLabel }}</span>
          <UBadge color="neutral" variant="subtle" size="sm" class="font-mono uppercase">{{ roleLabel }}</UBadge>
        </div>
        <div class="mt-1 hidden min-w-0 items-center gap-1.5 font-mono text-xs tracking-normal text-muted min-[390px]:flex">
          <span class="truncate">{{ peerStore.sessionId }}</span>
          <span aria-hidden="true">/</span>
          <span v-if="peerStore.role === 'host'">
            {{ $t('peerShare.sessionBar.peerCount', { count: peerStore.peerCount }) }}
            <template v-if="pendingRequestCount"> · {{ $t('peerShare.sessionBar.controlRequests', { count: pendingRequestCount }) }}</template>
          </span>
          <span v-else :class="peerStore.canWrite ? 'text-success' : ''">
            {{ $t(peerStore.canWrite ? 'peerShare.permission.control' : 'peerShare.permission.readOnly') }}
          </span>
        </div>
        <p v-if="peerStore.role === 'guest' && peerStore.streamGap" class="mt-1 flex items-center gap-1 text-xs text-warning" data-testid="stream-gap-notice">
          <UIcon name="i-lucide-triangle-alert" class="size-3.5" />
          {{ $t('peerShare.sessionBar.streamGap', peerStore.streamGap) }}
        </p>
      </div>
    </div>

    <div class="flex shrink-0 items-center gap-1.5">
      <UButton
        v-if="peerStore.role === 'guest' && !peerStore.canWrite && linkIsLive"
        class="hidden sm:inline-flex"
        color="primary"
        variant="soft"
        size="sm"
        :icon="peerStore.controlRequestPending ? 'i-lucide-clock-3' : 'i-lucide-hand'"
        :label="$t(peerStore.controlRequestPending ? 'peerShare.guest.requestSent' : 'peerShare.guest.requestControl')"
        data-testid="request-control-button"
        :loading="peerStore.controlRequestPending"
        @click="peerStore.requestControl()"
      />
      <UButton
        :color="pendingRequestCount ? 'primary' : 'neutral'"
        :variant="pendingRequestCount ? 'soft' : 'ghost'"
        size="sm"
        icon="i-lucide-settings-2"
        :label="$t('peerShare.sessionBar.manage')"
        :aria-label="$t('peerShare.sessionBar.manage')"
        :ui="{ label: 'hidden sm:inline' }"
        @click="$emit('openShare')"
      />
    </div>

    <p class="sr-only" aria-live="polite">{{ accessibleStatus }}</p>
  </section>
</template>

<style scoped>
.session-rail {
  position: relative;
  display: flex;
  min-height: 3.5rem;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  overflow: hidden;
  padding: 0.55rem 0.7rem;
  border-radius: 0.5rem;
  background: linear-gradient(90deg, color-mix(in srgb, var(--ui-primary) 8%, transparent), transparent 34%), color-mix(in srgb, var(--ui-bg-elevated) 92%, transparent);
}

.session-rail::before {
  position: absolute;
  inset: 0 auto 0 0;
  width: 3px;
  background: var(--ui-primary);
  content: '';
}

.signal-node {
  display: grid;
  width: 1.75rem;
  height: 1.75rem;
  place-items: center;
  border: 1px solid var(--ui-border);
  border-radius: 0.25rem;
  background: var(--ui-bg-elevated);
  color: var(--ui-text-muted);
}

.signal-node--online { border-color: color-mix(in srgb, var(--ui-success) 45%, transparent); color: var(--ui-success); }
.signal-node--pending { color: var(--ui-warning); }
.signal-node--offline { color: var(--ui-error); }

.signal-trace {
  position: relative;
  width: 2rem;
  height: 1px;
  background: repeating-linear-gradient(90deg, var(--ui-border-accented) 0 4px, transparent 4px 7px);
}

.signal-trace i {
  position: absolute;
  top: -2px;
  left: 0;
  width: 5px;
  height: 5px;
  border-radius: 999px;
  background: var(--ui-primary);
  opacity: 0;
}

.signal-trace--live i { animation: trace-pulse 2.2s ease-in-out infinite; }

@keyframes trace-pulse {
  0%, 18% { left: 0; opacity: 0; }
  28%, 72% { opacity: 1; }
  82%, 100% { left: calc(100% - 5px); opacity: 0; }
}
</style>
