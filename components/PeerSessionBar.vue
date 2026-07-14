<template>
  <section
    v-if="peerStore.isActive"
    class="session-rail mb-3"
    data-testid="session-status"
    :data-status="peerStore.status"
    :aria-label="$t('peerShare.sessionBar.label')"
  >
    <div class="flex min-w-0 items-center gap-3">
      <div class="hidden shrink-0 items-center gap-2 sm:flex" aria-hidden="true">
        <span class="signal-node" :class="deviceOnline ? 'signal-node--online' : 'signal-node--offline'">
          <Icon name="mdi:serial-port" class="h-3.5 w-3.5" />
        </span>
        <span class="signal-trace" :class="{ 'signal-trace--live': linkIsLive }">
          <i />
        </span>
        <span class="signal-node" :class="linkIsLive ? 'signal-node--online' : 'signal-node--pending'">
          <Icon name="mdi:access-point" class="h-3.5 w-3.5" />
        </span>
      </div>

      <div class="min-w-0">
        <div class="flex items-center gap-2">
          <span class="status-dot" :class="statusDotClass" aria-hidden="true" />
          <span class="truncate text-sm font-semibold" data-testid="session-status-label">
            {{ statusLabel }}
          </span>
          <span class="role-chip">{{ roleLabel }}</span>
        </div>
        <div class="mt-0.5 flex min-w-0 items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider opacity-55">
          <span class="truncate">{{ peerStore.sessionId }}</span>
          <span aria-hidden="true">·</span>
          <span v-if="peerStore.role === 'host'" class="flex items-center gap-1.5">
            {{ $t('peerShare.sessionBar.peerCount', { count: peerStore.peerCount }) }}
            <template v-if="pendingRequestCount">
              <span aria-hidden="true">·</span>
              <span class="text-primary opacity-100">
                {{ $t('peerShare.sessionBar.controlRequests', { count: pendingRequestCount }) }}
              </span>
            </template>
          </span>
          <span v-else :class="peerStore.canWrite ? 'text-success opacity-100' : ''">
            {{ $t(peerStore.canWrite ? 'peerShare.permission.control' : 'peerShare.permission.readOnly') }}
          </span>
        </div>
        <p
          v-if="peerStore.role === 'guest' && peerStore.streamGap"
          class="mt-1 flex items-center gap-1 text-[11px] font-medium text-warning"
          data-testid="stream-gap-notice"
          role="status"
        >
          <Icon name="mdi:alert-outline" class="h-3.5 w-3.5 shrink-0" />
          <span>{{ $t('peerShare.sessionBar.streamGap', peerStore.streamGap) }}</span>
        </p>
      </div>
    </div>

    <div class="flex shrink-0 items-center gap-2">
      <button
        v-if="peerStore.role === 'guest' && !peerStore.canWrite && linkIsLive"
        type="button"
        class="btn btn-ghost btn-sm hidden rounded-lg sm:inline-flex"
        data-testid="request-control-button"
        :disabled="peerStore.controlRequestPending"
        @click="peerStore.requestControl()"
      >
        <Icon :name="peerStore.controlRequestPending ? 'mdi:clock-outline' : 'mdi:hand-back-right-outline'" class="h-4 w-4" />
        {{ $t(peerStore.controlRequestPending ? 'peerShare.guest.requestSent' : 'peerShare.guest.requestControl') }}
      </button>
      <button
        type="button"
        class="btn btn-sm rounded-lg border border-base-content/10 px-2.5 sm:px-3"
        :class="pendingRequestCount > 0 ? 'btn-primary' : 'btn-ghost'"
        @click="$emit('openShare')"
      >
        <Icon name="mdi:tune-variant" class="h-4 w-4" />
        <span class="hidden sm:inline">{{ $t('peerShare.sessionBar.manage') }}</span>
      </button>
    </div>

    <p class="sr-only" aria-live="polite">{{ accessibleStatus }}</p>
  </section>
</template>

<script setup lang="ts">
defineEmits<{
  openShare: []
}>()

const peerStore = usePeerSessionStore()
const serialStore = useSerialStore()
const { t, te } = useI18n()

const linkIsLive = computed(() => peerStore.status === 'connected' || peerStore.status === 'waiting')
const pendingRequestCount = computed(() => (
  peerStore.role === 'host'
    ? peerStore.participants.filter(participant => participant.controlRequested).length
    : 0
))
const deviceOnline = computed(() => (
  peerStore.role === 'host' ? serialStore.isConnected : peerStore.remoteSerialConnected
))

const statusLabel = computed(() => {
  const key = `peerShare.status.${peerStore.status}`
  return te(key) ? t(key) : peerStore.status
})

const roleLabel = computed(() => t(`peerShare.role.${peerStore.role}`))

const statusDotClass = computed(() => ({
  'status-dot--live': peerStore.status === 'connected' || peerStore.status === 'waiting',
  'status-dot--working': ['starting', 'joining', 'reconnecting'].includes(peerStore.status),
  'status-dot--error': peerStore.status === 'error',
}))

const accessibleStatus = computed(() => t('peerShare.sessionBar.announcement', {
  status: statusLabel.value,
  device: t(deviceOnline.value ? 'peerShare.device.online' : 'peerShare.device.offline'),
}))
</script>

<style scoped>
.session-rail {
  position: relative;
  display: flex;
  min-height: 4rem;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  overflow: hidden;
  padding: 0.65rem 0.75rem;
  border: 1px solid oklch(var(--bc) / 0.1);
  border-radius: 1rem;
  background:
    linear-gradient(90deg, oklch(var(--p) / 0.075), transparent 32%),
    oklch(var(--b2) / 0.74);
  box-shadow: inset 0 1px 0 oklch(var(--b1) / 0.85), 0 8px 24px oklch(var(--bc) / 0.035);
  backdrop-filter: blur(12px);
}

.session-rail::before {
  position: absolute;
  inset: 0 auto 0 0;
  width: 3px;
  background: oklch(var(--p));
  content: '';
  opacity: 0.8;
}

.signal-node {
  display: grid;
  width: 1.8rem;
  height: 1.8rem;
  place-items: center;
  border: 1px solid oklch(var(--bc) / 0.16);
  border-radius: 0.55rem;
  background: oklch(var(--b1));
  color: oklch(var(--bc) / 0.5);
}

.signal-node--online {
  border-color: oklch(var(--su) / 0.42);
  color: oklch(var(--su));
  box-shadow: inset 0 0 0 2px oklch(var(--su) / 0.08);
}

.signal-node--pending {
  color: oklch(var(--wa));
}

.signal-node--offline {
  color: oklch(var(--er) / 0.75);
}

.signal-trace {
  position: relative;
  display: block;
  width: 2.25rem;
  height: 1px;
  overflow: visible;
  background: repeating-linear-gradient(90deg, oklch(var(--bc) / 0.2) 0 4px, transparent 4px 7px);
}

.signal-trace i {
  position: absolute;
  top: -2px;
  left: 0;
  width: 5px;
  height: 5px;
  border-radius: 999px;
  background: oklch(var(--p));
  box-shadow: 0 0 8px oklch(var(--p) / 0.8);
  opacity: 0;
}

.signal-trace--live i {
  animation: trace-pulse 2.2s ease-in-out infinite;
}

.status-dot {
  width: 0.48rem;
  height: 0.48rem;
  flex: 0 0 auto;
  border-radius: 999px;
  background: oklch(var(--bc) / 0.28);
}

.status-dot--live {
  background: oklch(var(--su));
  box-shadow: 0 0 0 3px oklch(var(--su) / 0.13), 0 0 10px oklch(var(--su) / 0.45);
}

.status-dot--working {
  background: oklch(var(--wa));
  animation: status-breathe 1.3s ease-in-out infinite;
}

.status-dot--error {
  background: oklch(var(--er));
  box-shadow: 0 0 0 3px oklch(var(--er) / 0.12);
}

.role-chip {
  padding: 0.12rem 0.42rem;
  border: 1px solid oklch(var(--bc) / 0.11);
  border-radius: 0.35rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.58rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  line-height: 1.2;
  text-transform: uppercase;
  opacity: 0.62;
}

@keyframes trace-pulse {
  0%, 18% { left: 0; opacity: 0; }
  28% { opacity: 1; }
  72% { opacity: 1; }
  82%, 100% { left: calc(100% - 5px); opacity: 0; }
}

@keyframes status-breathe {
  50% { box-shadow: 0 0 0 4px oklch(var(--wa) / 0.12); opacity: 0.65; }
}

@media (prefers-reduced-motion: reduce) {
  .signal-trace--live i,
  .status-dot--working {
    animation: none;
  }
}
</style>
