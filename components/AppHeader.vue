<template>
  <header class="bench-header mb-4 flex items-center justify-between gap-3">
    <div class="flex min-w-0 items-center gap-2.5 sm:gap-3">
      <div class="brand-mark">
        <img src="/logo.svg" alt="" class="h-8 w-8" />
      </div>
      <div class="min-w-0">
        <div class="flex items-baseline gap-2">
          <h1 class="truncate text-xl font-bold tracking-tight sm:text-2xl">Serial Peer</h1>
          <span class="hidden font-mono text-[10px] uppercase tracking-widest opacity-45 sm:inline">v{{ version }}</span>
        </div>
        <p class="hidden text-[11px] font-medium uppercase tracking-[0.18em] opacity-45 md:block">
          {{ $t('header.tagline') }}
        </p>
      </div>
    </div>

    <div class="flex shrink-0 items-center gap-1">
      <button
        type="button"
        class="share-trigger btn btn-sm mr-1 h-10 min-h-10 gap-2 rounded-xl px-3 sm:btn-md sm:h-12 sm:min-h-12"
        :class="peerStore.isActive ? 'btn-primary' : 'btn-outline'"
        data-testid="share-session-button"
        :aria-label="$t(peerStore.isActive ? 'header.manageSession' : 'header.shareSession')"
        @click="$emit('openShare')"
      >
        <span class="relative grid place-items-center">
          <Icon :name="peerStore.isActive ? 'mdi:access-point' : 'mdi:access-point-plus'" class="h-5 w-5" />
          <span v-if="peerStore.isActive" class="session-ping" aria-hidden="true" />
        </span>
        <span class="hidden sm:inline">
          {{ $t(peerStore.isActive ? 'header.manageSession' : 'header.shareSession') }}
        </span>
        <span v-if="peerStore.isActive" class="badge badge-sm border-0 bg-base-100/20 font-mono">
          {{ peerStore.peerCount }}
        </span>
      </button>

      <a
        href="https://github.com/0x1abin/serialpeer"
        target="_blank"
        rel="noopener noreferrer"
        class="btn btn-ghost btn-circle hidden sm:inline-flex"
        :title="$t('header.viewOnGithub')"
      >
        <Icon name="mdi:github" class="w-5 h-5" />
      </a>
      <ThemeSelector />
      <LanguageSelector />
    </div>
  </header>
</template>

<script setup lang="ts">
defineEmits<{
  openShare: []
}>()

const version = import.meta.env.VITE_APP_VERSION
const peerStore = usePeerSessionStore()
</script>

<style scoped>
.bench-header {
  min-height: 4rem;
}

.brand-mark {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 2.75rem;
  height: 2.75rem;
  border: 1px solid oklch(var(--bc) / 0.12);
  border-radius: 0.9rem;
  background:
    linear-gradient(145deg, oklch(var(--b1) / 0.96), oklch(var(--b2) / 0.7)),
    repeating-linear-gradient(90deg, transparent 0 5px, oklch(var(--bc) / 0.04) 5px 6px);
  box-shadow: 0 1px 0 oklch(var(--bc) / 0.08), 0 10px 30px oklch(var(--bc) / 0.05);
}

.share-trigger {
  position: relative;
  overflow: hidden;
  border-color: oklch(var(--p) / 0.35);
  box-shadow: inset 0 1px 0 oklch(var(--b1) / 0.18);
}

.share-trigger::after {
  position: absolute;
  inset: 0;
  background: linear-gradient(105deg, transparent 30%, oklch(var(--b1) / 0.12), transparent 70%);
  content: '';
  transform: translateX(-120%);
  transition: transform 500ms ease;
}

.share-trigger:hover::after {
  transform: translateX(120%);
}

.session-ping {
  position: absolute;
  right: -0.15rem;
  top: -0.1rem;
  width: 0.4rem;
  height: 0.4rem;
  border: 1px solid currentColor;
  border-radius: 999px;
  background: oklch(var(--su));
  box-shadow: 0 0 0 2px oklch(var(--p));
}

@media (prefers-reduced-motion: reduce) {
  .share-trigger::after {
    display: none;
  }
}
</style>
