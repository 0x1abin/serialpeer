<script setup lang="ts">
defineEmits<{
  openShare: []
}>()

const peerStore = usePeerSessionStore()
</script>

<template>
  <UCard class="instrument-panel overflow-hidden" data-testid="remote-device-card" :ui="{ header: 'px-3 py-2.5 sm:px-3 sm:py-2.5', body: 'space-y-3 p-3 sm:p-3' }">
    <template #header>
      <div class="flex items-start justify-between gap-3">
        <div>
          <p class="bench-eyebrow">Remote endpoint</p>
          <h3 class="mt-1 flex items-center gap-2 text-sm font-semibold text-highlighted">
            <span class="status-lamp" :class="peerStore.remoteSerialConnected ? 'status-lamp--online' : 'status-lamp--error'" />
            {{ $t('peerShare.remote.title') }}
          </h3>
        </div>
        <UBadge color="secondary" variant="subtle" icon="i-lucide-cloud" size="sm">P2P</UBadge>
      </div>
    </template>

    <dl class="-mx-3 divide-y divide-default border-y border-default text-xs">
      <div class="grid grid-cols-[5rem_minmax(0,1fr)] gap-2 px-3 py-2.5">
        <dt class="text-muted">{{ $t('peerShare.remote.session') }}</dt>
        <dd class="truncate text-right font-mono font-semibold" data-testid="remote-session-id">{{ peerStore.sessionId }}</dd>
      </div>
      <div class="grid grid-cols-[5rem_minmax(0,1fr)] gap-2 px-3 py-2.5">
        <dt class="text-muted">{{ $t('peerShare.remote.device') }}</dt>
        <dd class="text-right font-semibold" :class="peerStore.remoteSerialConnected ? 'text-success' : 'text-error'">
          {{ $t(peerStore.remoteSerialConnected ? 'peerShare.device.online' : 'peerShare.device.offline') }}
        </dd>
      </div>
      <div class="grid grid-cols-[5rem_minmax(0,1fr)] gap-2 px-3 py-2.5">
        <dt class="text-muted">{{ $t('peerShare.remote.permission') }}</dt>
        <dd class="text-right font-semibold" :class="peerStore.canWrite ? 'text-success' : 'text-muted'">
          {{ $t(peerStore.canWrite ? 'peerShare.permission.control' : 'peerShare.permission.readOnly') }}
        </dd>
      </div>
    </dl>

    <p class="text-xs leading-relaxed text-muted">
      {{ $t(peerStore.canWrite ? 'peerShare.remote.controlHint' : 'peerShare.remote.readOnlyHint') }}
    </p>

    <UButton
      v-if="!peerStore.canWrite"
      block
      :icon="peerStore.controlRequestPending ? 'i-lucide-clock-3' : 'i-lucide-hand'"
      :label="$t(peerStore.controlRequestPending ? 'peerShare.guest.requestSent' : 'peerShare.guest.requestControl')"
      data-testid="remote-request-control-button"
      :loading="peerStore.controlRequestPending"
      :disabled="peerStore.status !== 'connected'"
      @click="peerStore.requestControl()"
    />

    <div class="grid grid-cols-2 gap-2">
      <UButton color="neutral" variant="outline" icon="i-lucide-info" :label="$t('peerShare.remote.details')" @click="$emit('openShare')" />
      <UButton
        color="error"
        variant="ghost"
        icon="i-lucide-log-out"
        :label="$t('peerShare.guest.leave')"
        data-testid="leave-session-button"
        @click="peerStore.leaveSession()"
      />
    </div>

    <p class="sr-only" aria-live="polite">
      {{ $t(peerStore.canWrite ? 'peerShare.guest.controlGrantedAnnouncement' : 'peerShare.guest.readOnlyAnnouncement') }}
    </p>
  </UCard>
</template>
