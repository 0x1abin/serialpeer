<script setup lang="ts">
defineProps<{
  busy: boolean
}>()

defineEmits<{
  leave: []
}>()

const peerStore = usePeerSessionStore()
const { t, te } = useI18n()

const statusLabel = computed(() => {
  const key = `peerShare.status.${peerStore.status}`
  return te(key) ? t(key) : peerStore.status
})

const statusLampClass = computed(() => ({
  'status-lamp--online': peerStore.status === 'connected',
  'status-lamp--working': ['joining', 'reconnecting'].includes(peerStore.status),
  'status-lamp--error': peerStore.status === 'error',
}))
</script>

<template>
  <div class="space-y-4">
    <div class="guest-orbit" :class="{ 'guest-orbit--live': peerStore.status === 'connected' }" aria-hidden="true">
      <span><UIcon name="i-lucide-laptop" class="size-7" /></span>
      <i />
      <span><UIcon name="i-lucide-cable" class="size-7" /></span>
    </div>

    <div class="text-center">
      <div class="inline-flex items-center gap-2">
        <span class="status-lamp" :class="statusLampClass" />
        <h3 class="text-lg font-semibold text-highlighted">{{ statusLabel }}</h3>
      </div>
      <p class="mx-auto mt-1 max-w-md text-sm leading-relaxed text-muted">
        {{ $t(peerStore.remoteSerialConnected ? 'peerShare.guest.connectedHint' : 'peerShare.guest.deviceOfflineHint') }}
      </p>
    </div>

    <div class="guest-readouts">
      <div>
        <span>{{ $t('peerShare.guest.session') }}</span>
        <strong class="truncate font-mono">{{ peerStore.sessionId }}</strong>
      </div>
      <div>
        <span>{{ $t('peerShare.guest.remoteDevice') }}</span>
        <strong :class="peerStore.remoteSerialConnected ? 'text-success' : 'text-error'">
          {{ $t(peerStore.remoteSerialConnected ? 'peerShare.device.online' : 'peerShare.device.offline') }}
        </strong>
      </div>
      <div>
        <span>{{ $t('peerShare.guest.permission') }}</span>
        <strong :class="{ 'text-success': peerStore.canWrite }">
          {{ $t(peerStore.canWrite ? 'peerShare.permission.control' : 'peerShare.permission.readOnly') }}
        </strong>
      </div>
    </div>

    <UAlert
      v-if="peerStore.canWrite"
      color="success"
      variant="subtle"
      icon="i-lucide-badge-check"
      :title="$t('peerShare.guest.controlGranted')"
      :description="$t('peerShare.guest.controlGrantedHint')"
    />
    <UButton
      v-else
      block
      size="lg"
      icon="i-lucide-hand"
      data-testid="request-control-button"
      :label="$t(peerStore.controlRequestPending ? 'peerShare.guest.requestSent' : 'peerShare.guest.requestControl')"
      :loading="peerStore.controlRequestPending"
      :disabled="peerStore.controlRequestPending || peerStore.status !== 'connected' || busy"
      @click="peerStore.requestControl()"
    />

    <div class="text-center">
      <UButton
        color="error"
        variant="ghost"
        icon="i-lucide-log-out"
        data-testid="leave-session-button"
        :label="$t('peerShare.guest.leave')"
        :disabled="busy"
        @click="$emit('leave')"
      />
    </div>
  </div>
</template>

<style scoped>
.guest-orbit {
  display: flex;
  min-height: 6.5rem;
  align-items: center;
  justify-content: center;
}

.guest-orbit > span {
  z-index: 1;
  display: grid;
  width: 4.25rem;
  height: 4.25rem;
  place-items: center;
  border: 1px solid var(--ui-border-accented);
  border-radius: 0.5rem;
  background: var(--ui-bg-muted);
  color: var(--ui-text-dimmed);
  box-shadow: 0 4px 14px color-mix(in srgb, black 6%, transparent);
}

.guest-orbit > i {
  position: relative;
  width: clamp(4rem, 22vw, 9rem);
  height: 1px;
  background: repeating-linear-gradient(90deg, var(--ui-border-accented) 0 6px, transparent 6px 10px);
}

.guest-orbit > i::after {
  position: absolute;
  top: -2px;
  left: 0;
  width: 5px;
  height: 5px;
  border-radius: 999px;
  background: var(--ui-primary);
  content: '';
  opacity: 0;
}

.guest-orbit--live > span {
  border-color: color-mix(in srgb, var(--ui-primary) 38%, transparent);
  color: var(--ui-primary);
}

.guest-orbit--live > i::after {
  animation: packet-travel 2.2s ease-in-out infinite;
}

.guest-readouts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1px;
  overflow: hidden;
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius);
  background: var(--ui-border);
}

.guest-readouts > div {
  min-width: 0;
  padding: 0.75rem;
  background: color-mix(in srgb, var(--ui-bg-muted) 72%, transparent);
  text-align: center;
}

.guest-readouts span,
.guest-readouts strong {
  display: block;
}

.guest-readouts span {
  font-size: 0.75rem;
  color: var(--ui-text-dimmed);
}

.guest-readouts strong {
  margin-top: 0.25rem;
  font-size: 0.75rem;
}

@keyframes packet-travel {
  0%, 16% { left: 0; opacity: 0; }
  25%, 75% { opacity: 1; }
  84%, 100% { left: calc(100% - 5px); opacity: 0; }
}

@media (max-width: 480px) {
  .guest-readouts {
    grid-template-columns: 1fr;
  }

  .guest-readouts > div {
    display: grid;
    grid-template-columns: 1fr 1fr;
    align-items: center;
    gap: 0.5rem;
    text-align: left;
  }

  .guest-readouts strong {
    margin: 0;
    text-align: right;
  }
}
</style>
