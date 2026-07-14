<template>
  <section class="remote-card card" data-testid="remote-device-card">
    <div class="card-body gap-4 p-5">
      <div class="flex items-start justify-between gap-3">
        <div>
          <p class="eyebrow">{{ $t('peerShare.remote.eyebrow') }}</p>
          <h2 class="mt-1 flex items-center gap-2 text-lg font-bold">
            {{ $t('peerShare.remote.title') }}
            <span class="device-led" :class="peerStore.remoteSerialConnected ? 'device-led--online' : 'device-led--offline'" />
          </h2>
        </div>
        <span class="badge badge-outline h-7 gap-1.5 font-mono text-[10px] uppercase tracking-wide">
          <Icon name="mdi:cloud-outline" class="h-3.5 w-3.5" />
          P2P
        </span>
      </div>

      <div class="device-readout">
        <div>
          <span>{{ $t('peerShare.remote.session') }}</span>
          <strong class="truncate" data-testid="remote-session-id">{{ peerStore.sessionId }}</strong>
        </div>
        <div>
          <span>{{ $t('peerShare.remote.device') }}</span>
          <strong :class="peerStore.remoteSerialConnected ? 'text-success' : 'text-error'">
            {{ $t(peerStore.remoteSerialConnected ? 'peerShare.device.online' : 'peerShare.device.offline') }}
          </strong>
        </div>
        <div>
          <span>{{ $t('peerShare.remote.permission') }}</span>
          <strong :class="peerStore.canWrite ? 'text-success' : ''">
            {{ $t(peerStore.canWrite ? 'peerShare.permission.control' : 'peerShare.permission.readOnly') }}
          </strong>
        </div>
      </div>

      <p class="text-xs leading-relaxed opacity-60">
        {{ $t(peerStore.canWrite ? 'peerShare.remote.controlHint' : 'peerShare.remote.readOnlyHint') }}
      </p>

      <div class="grid grid-cols-2 gap-2">
        <button
          v-if="!peerStore.canWrite"
          type="button"
          class="btn btn-primary btn-sm col-span-2"
          data-testid="remote-request-control-button"
          :disabled="peerStore.controlRequestPending || peerStore.status !== 'connected'"
          @click="peerStore.requestControl()"
        >
          <Icon :name="peerStore.controlRequestPending ? 'mdi:clock-outline' : 'mdi:hand-back-right-outline'" class="h-4 w-4" />
          {{ $t(peerStore.controlRequestPending ? 'peerShare.guest.requestSent' : 'peerShare.guest.requestControl') }}
        </button>
        <button
          type="button"
          class="btn btn-ghost btn-sm border border-base-content/10"
          @click="$emit('openShare')"
        >
          <Icon name="mdi:information-outline" class="h-4 w-4" />
          {{ $t('peerShare.remote.details') }}
        </button>
        <button
          type="button"
          class="btn btn-ghost btn-sm text-error"
          data-testid="leave-session-button"
          @click="peerStore.leaveSession()"
        >
          <Icon name="mdi:exit-to-app" class="h-4 w-4" />
          {{ $t('peerShare.guest.leave') }}
        </button>
      </div>

      <p class="sr-only" aria-live="polite">
        {{ $t(peerStore.canWrite ? 'peerShare.guest.controlGrantedAnnouncement' : 'peerShare.guest.readOnlyAnnouncement') }}
      </p>
    </div>
  </section>
</template>

<script setup lang="ts">
defineEmits<{
  openShare: []
}>()

const peerStore = usePeerSessionStore()
</script>

<style scoped>
.remote-card {
  position: relative;
  overflow: hidden;
  border: 1px solid oklch(var(--bc) / 0.1);
  background:
    radial-gradient(circle at 110% -10%, oklch(var(--p) / 0.14), transparent 42%),
    oklch(var(--b2));
  box-shadow: inset 0 1px 0 oklch(var(--b1) / 0.8);
}

.remote-card::after {
  position: absolute;
  top: 0;
  right: 1.25rem;
  width: 3rem;
  height: 2px;
  background: oklch(var(--p));
  box-shadow: -3.75rem 0 0 oklch(var(--s) / 0.5);
  content: '';
}

.eyebrow {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.6rem;
  font-weight: 700;
  letter-spacing: 0.15em;
  opacity: 0.46;
  text-transform: uppercase;
}

.device-led {
  display: inline-block;
  width: 0.48rem;
  height: 0.48rem;
  border-radius: 999px;
}

.device-led--online {
  background: oklch(var(--su));
  box-shadow: 0 0 0 3px oklch(var(--su) / 0.12), 0 0 10px oklch(var(--su) / 0.55);
}

.device-led--offline {
  background: oklch(var(--er));
  box-shadow: 0 0 0 3px oklch(var(--er) / 0.1);
}

.device-readout {
  display: grid;
  gap: 1px;
  overflow: hidden;
  border: 1px solid oklch(var(--bc) / 0.09);
  border-radius: 0.7rem;
  background: oklch(var(--bc) / 0.07);
}

.device-readout > div {
  display: grid;
  min-width: 0;
  grid-template-columns: minmax(5rem, 0.7fr) minmax(0, 1.3fr);
  align-items: center;
  gap: 0.5rem;
  padding: 0.55rem 0.7rem;
  background: oklch(var(--b1) / 0.84);
}

.device-readout span {
  font-size: 0.68rem;
  opacity: 0.48;
}

.device-readout strong {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.68rem;
  font-weight: 650;
  text-align: right;
}
</style>
