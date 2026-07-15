<script setup lang="ts">
const props = withDefaults(defineProps<{
  mobile?: boolean
}>(), {
  mobile: false
})

defineEmits<{
  openShare: []
}>()

const peerStore = usePeerSessionStore()
const activeSection = ref<'device' | 'commands' | 'logs'>('device')

const sections = computed(() => [
  { id: 'device' as const, icon: 'i-lucide-cable', text: 'workbench.device' },
  { id: 'commands' as const, icon: 'i-lucide-square-terminal', text: 'workbench.commands' },
  { id: 'logs' as const, icon: 'i-lucide-files', text: 'workbench.logs' }
])

function selectSection(section: 'device' | 'commands' | 'logs') {
  activeSection.value = section
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-1 flex-col">
    <nav v-if="mobile" class="grid grid-cols-3 border-y border-default" role="tablist" :aria-label="$t('workbench.tools')">
      <button
        v-for="section in sections"
        :id="`workbench-tab-${section.id}`"
        :key="section.id"
        type="button"
        role="tab"
        class="-mb-px flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 border-b-2 px-1 py-1.5 text-xs font-semibold leading-4 transition-colors"
        :class="activeSection === section.id ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-highlighted'"
        :aria-selected="activeSection === section.id"
        :aria-controls="`workbench-panel-${section.id}`"
        @click="selectSection(section.id)"
      >
        <UIcon :name="section.icon" class="size-4 shrink-0" aria-hidden="true" />
        <span class="whitespace-nowrap">{{ $t(section.text) }}</span>
      </button>
    </nav>

    <div class="bench-scrollbar min-h-0 flex-1 overflow-y-auto px-2.5 pb-3 pt-2.5">
      <div
        v-show="!mobile || activeSection === 'device'"
        class="space-y-2.5"
        :role="mobile ? 'tabpanel' : undefined"
        :id="mobile ? 'workbench-panel-device' : undefined"
        :aria-labelledby="mobile ? 'workbench-tab-device' : undefined"
      >
        <div v-if="!mobile" class="flex items-center justify-between px-1 pt-1">
          <div>
            <p class="bench-eyebrow">Endpoint</p>
            <h2 class="mt-1 text-sm font-semibold text-highlighted">{{ $t('workbench.device') }}</h2>
          </div>
          <UIcon name="i-lucide-cable" class="size-4 text-muted" />
        </div>
        <SerialConnect v-if="peerStore.role !== 'guest'" />
        <RemoteDeviceCard v-else @open-share="$emit('openShare')" />
      </div>

      <div
        v-show="!mobile || activeSection === 'commands'"
        class="space-y-2.5"
        :class="{ 'mt-3': !mobile }"
        :role="mobile ? 'tabpanel' : undefined"
        :id="mobile ? 'workbench-panel-commands' : undefined"
        :aria-labelledby="mobile ? 'workbench-tab-commands' : undefined"
      >
        <div v-if="!mobile" class="flex items-center justify-between px-1 pt-1">
          <div>
            <p class="bench-eyebrow">Automation</p>
            <h2 class="mt-1 text-sm font-semibold text-highlighted">{{ $t('workbench.commands') }}</h2>
          </div>
          <UIcon name="i-lucide-square-terminal" class="size-4 text-muted" />
        </div>
        <QuickCommands />
        <TimedCommands />
      </div>

      <div
        v-show="!mobile || activeSection === 'logs'"
        :class="{ 'mt-3': !mobile }"
        :role="mobile ? 'tabpanel' : undefined"
        :id="mobile ? 'workbench-panel-logs' : undefined"
        :aria-labelledby="mobile ? 'workbench-tab-logs' : undefined"
      >
        <div v-if="!mobile" class="mb-2.5 flex items-center justify-between px-1 pt-1">
          <div>
            <p class="bench-eyebrow">Capture</p>
            <h2 class="mt-1 text-sm font-semibold text-highlighted">{{ $t('workbench.logs') }}</h2>
          </div>
          <UIcon name="i-lucide-files" class="size-4 text-muted" />
        </div>
        <LogRecords />
      </div>
    </div>
  </div>
</template>
