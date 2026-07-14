<template>
  <div class="bench-shell min-h-screen bg-base-100">
    <div class="relative z-10 mx-auto max-w-[1600px] p-3 sm:p-4 lg:p-5">
      <AppHeader @open-share="openPeerDialog" />
      <PeerNotice />
      <PeerSessionBar @open-share="openPeerDialog" />

      <main class="grid grid-cols-1 gap-3 lg:grid-cols-4">
        <aside class="order-2 space-y-3 lg:order-1">
          <SerialConnect v-if="peerStore.role !== 'guest'" />
          <RemoteDeviceCard v-else @open-share="openPeerDialog" />

          <div v-if="peerStore.role === 'guest'" class="local-tools-label">
            <span>{{ $t('peerShare.localTools') }}</span>
            <i aria-hidden="true" />
          </div>
          <QuickCommands />
          <TimedCommands />
          <LogRecords />
        </aside>

        <section class="order-1 space-y-3 lg:order-2 lg:col-span-3">
          <SerialMonitor />
          <SerialSender />
        </section>
      </main>

      <PeerShareDialog ref="peerDialog" />
    </div>
  </div>
</template>

<script setup lang="ts">
const peerStore = usePeerSessionStore()
const peerDialog = ref<{ open: () => void } | null>(null)

function openPeerDialog() {
  peerDialog.value?.open()
}
</script>

<style scoped>
.bench-shell {
  position: relative;
  isolation: isolate;
  overflow-x: hidden;
}

.bench-shell::before {
  position: fixed;
  z-index: 0;
  inset: 0;
  background:
    linear-gradient(oklch(var(--bc) / 0.018) 1px, transparent 1px),
    linear-gradient(90deg, oklch(var(--bc) / 0.018) 1px, transparent 1px),
    radial-gradient(circle at 8% 0%, oklch(var(--p) / 0.055), transparent 28rem),
    radial-gradient(circle at 94% 18%, oklch(var(--s) / 0.035), transparent 24rem);
  background-size: 24px 24px, 24px 24px, auto, auto;
  content: '';
  pointer-events: none;
}

.local-tools-label {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.15rem 0.2rem 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.58rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  opacity: 0.4;
  text-transform: uppercase;
}

.local-tools-label i {
  height: 1px;
  flex: 1;
  background: oklch(var(--bc) / 0.18);
}
</style>
