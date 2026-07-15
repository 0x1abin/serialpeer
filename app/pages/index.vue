<script setup lang="ts">
const peerDialogOpen = ref(false)
const toolsDrawerOpen = ref(false)
const sidebarCollapsed = ref(false)
const isDesktop = ref(import.meta.client ? window.matchMedia('(min-width: 1024px)').matches : true)

let desktopQuery: MediaQueryList | undefined

function syncDesktopViewport(event: MediaQueryListEvent | MediaQueryList) {
  isDesktop.value = event.matches
  if (event.matches) toolsDrawerOpen.value = false
}

onMounted(() => {
  desktopQuery = window.matchMedia('(min-width: 1024px)')
  syncDesktopViewport(desktopQuery)
  desktopQuery.addEventListener('change', syncDesktopViewport)
})

onUnmounted(() => desktopQuery?.removeEventListener('change', syncDesktopViewport))
</script>

<template>
  <UDashboardGroup storage="local" storage-key="serialpeer-workbench" unit="rem">
    <UDashboardSidebar
      v-if="isDesktop"
      v-model:collapsed="sidebarCollapsed"
      id="serial-tools"
      resizable
      collapsible
      :min-size="16"
      :default-size="18"
      :max-size="22"
      :collapsed-size="3.5"
      :ui="{
        root: 'min-w-14 border-e border-default bg-muted/92',
        header: 'h-14 border-b border-default px-2.5',
        body: 'gap-0 overflow-hidden p-0 sm:p-0',
        footer: 'border-t border-default p-1.5'
      }"
    >
      <template #header="{ collapsed }">
        <div class="flex min-w-0 items-center gap-2">
          <span class="grid size-8 shrink-0 place-items-center rounded-md border border-default bg-elevated text-primary">
            <UIcon name="i-lucide-panels-top-left" class="size-4" />
          </span>
          <div v-if="!collapsed" class="min-w-0">
            <p class="bench-eyebrow">Control rack</p>
            <p class="mt-1 truncate text-sm font-semibold text-highlighted">{{ $t('workbench.tools') }}</p>
          </div>
        </div>
      </template>

      <template #default="{ collapsed, collapse }">
        <WorkbenchTools v-if="!collapsed" @open-share="peerDialogOpen = true" />
        <div v-else class="flex flex-1 flex-col items-center gap-2 py-3">
          <UTooltip v-for="item in [
            { icon: 'i-lucide-cable', key: 'workbench.device' },
            { icon: 'i-lucide-square-terminal', key: 'workbench.commands' },
            { icon: 'i-lucide-files', key: 'workbench.logs' }
          ]" :key="item.key" :text="$t(item.key)" :content="{ side: 'right' }">
            <UButton color="neutral" variant="ghost" :icon="item.icon" :aria-label="$t(item.key)" @click="collapse(false)" />
          </UTooltip>
        </div>
      </template>

      <template #footer="{ collapsed }">
        <UDashboardSidebarCollapse
          color="neutral"
          variant="ghost"
          :label="collapsed ? undefined : $t('workbench.collapseSidebar')"
          :block="!collapsed"
        />
      </template>
    </UDashboardSidebar>

    <UDashboardPanel id="serial-workspace" class="bench-grid" :ui="{ body: 'min-h-0 gap-0 overflow-hidden p-0 sm:p-0' }">
      <template #header>
        <AppHeader
          :show-sidebar-control="isDesktop"
          @open-share="peerDialogOpen = true"
          @open-tools="toolsDrawerOpen = true"
        />
      </template>

      <template #body>
        <div class="flex h-full min-h-0 flex-col gap-2 p-2 sm:p-2.5 lg:p-3">
          <PeerNotice />
          <PeerSessionBar @open-share="peerDialogOpen = true" />

          <section class="instrument-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg">
            <SerialMonitor />
            <SerialSender />
          </section>
        </div>
      </template>
    </UDashboardPanel>

    <PeerShareDialog v-model:open="peerDialogOpen" />

    <UDrawer
      v-if="!isDesktop"
      v-model:open="toolsDrawerOpen"
      :title="$t('workbench.tools')"
      :description="$t('workbench.toolsDescription')"
      :ui="{ content: 'max-h-[88dvh] rounded-t-lg', body: 'flex min-h-0 overflow-hidden p-0 sm:p-0' }"
    >
      <template #body>
        <WorkbenchTools mobile @open-share="peerDialogOpen = true" />
      </template>
    </UDrawer>
  </UDashboardGroup>
</template>
