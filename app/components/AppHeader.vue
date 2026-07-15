<script setup lang="ts">
import { en, zh_cn } from '@nuxt/ui/locale'

defineProps<{
  showSidebarControl: boolean
}>()

defineEmits<{
  openShare: []
  openTools: []
}>()

const version = import.meta.env.VITE_APP_VERSION
const peerStore = usePeerSessionStore()
const { locale, setLocale } = useI18n()
const appLocales = [en, zh_cn]

const uiLocaleCode = computed(() => locale.value === 'zh' ? 'zh-CN' : 'en')

function updateLocale(value: string) {
  void setLocale(value === 'zh-CN' ? 'zh' : 'en')
}
</script>

<template>
  <header class="flex h-14 shrink-0 items-center gap-2.5 border-b border-default bg-default/94 px-2.5 backdrop-blur-md sm:px-3.5 lg:px-4">
    <UDashboardSidebarCollapse
      v-if="showSidebarControl"
      color="neutral"
      variant="ghost"
      :aria-label="$t('workbench.toggleSidebar')"
    />

    <div class="flex min-w-0 items-center gap-2 sm:gap-2.5">
      <div class="brand-mark">
        <img src="/logo.svg" alt="" class="size-7" />
      </div>
      <div class="min-w-0">
        <div class="flex items-baseline gap-2">
          <h1 class="truncate text-lg font-bold tracking-[-0.025em] text-highlighted">Serial Peer</h1>
          <span class="hidden font-mono text-[10px] uppercase tracking-[0.14em] text-dimmed sm:inline">v{{ version }}</span>
        </div>
        <p class="bench-eyebrow mt-1 hidden md:block">{{ $t('header.tagline') }}</p>
      </div>
    </div>

    <div class="ml-auto flex shrink-0 items-center gap-1.5">
      <UButton
        class="lg:hidden"
        color="neutral"
        variant="ghost"
        icon="i-lucide-sliders-horizontal"
        data-testid="open-tools-button"
        :aria-label="$t('workbench.openTools')"
        @click="$emit('openTools')"
      />

      <UButton
        color="primary"
        :variant="peerStore.isActive ? 'solid' : 'outline'"
        :icon="peerStore.isActive ? 'i-lucide-radio-tower' : 'i-lucide-radio'"
        data-testid="share-session-button"
        :aria-label="$t(peerStore.isActive ? 'header.manageSession' : 'header.shareSession')"
        @click="$emit('openShare')"
      >
        <span class="hidden sm:inline">
          {{ $t(peerStore.isActive ? 'header.manageSession' : 'header.shareSession') }}
        </span>
        <UBadge
          v-if="peerStore.isActive"
          color="neutral"
          variant="subtle"
          size="sm"
          class="font-mono"
        >
          {{ peerStore.peerCount }}
        </UBadge>
      </UButton>

      <UTooltip :text="$t('header.viewOnGithub')">
        <UButton
          class="hidden sm:inline-flex"
          to="https://github.com/0x1abin/serialpeer"
          target="_blank"
          color="neutral"
          variant="ghost"
          icon="i-lucide-github"
          :aria-label="$t('header.viewOnGithub')"
        />
      </UTooltip>

      <UPopover>
        <UTooltip :text="$t('workbench.appearance')">
          <UButton
            color="neutral"
            variant="ghost"
            icon="i-lucide-settings-2"
            data-testid="appearance-button"
            :aria-label="$t('workbench.appearance')"
          />
        </UTooltip>

        <template #content>
          <div class="w-60 space-y-3 p-3">
            <div>
              <p class="bench-label mb-2">{{ $t('workbench.colorMode') }}</p>
              <UColorModeSelect class="w-full" data-testid="color-mode-select" />
            </div>
            <div>
              <p class="bench-label mb-2">{{ $t('workbench.language') }}</p>
              <ULocaleSelect
                class="w-full"
                :model-value="uiLocaleCode"
                :locales="appLocales"
                @update:model-value="updateLocale"
              />
            </div>
          </div>
        </template>
      </UPopover>
    </div>
  </header>
</template>

<style scoped>
.brand-mark {
  display: grid;
  width: 2.25rem;
  height: 2.25rem;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid var(--ui-border);
  border-radius: 0.4rem;
  background: linear-gradient(145deg, var(--ui-bg-elevated), var(--ui-bg-muted));
  box-shadow: var(--brand-shadow);
}
</style>
