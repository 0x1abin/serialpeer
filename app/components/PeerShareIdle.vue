<script setup lang="ts">
const props = defineProps<{
  busy: boolean
  idleMode: 'host' | 'join'
  joinSessionId: string
  displayName: string
  rememberName: boolean
  prefilledFromLink: boolean
}>()

const emit = defineEmits<{
  'update:idleMode': [value: 'host' | 'join']
  'update:joinSessionId': [value: string]
  'update:displayName': [value: string]
  'update:rememberName': [value: boolean]
  create: []
  join: []
}>()

const serialStore = useSerialStore()

function setMode(mode: 'host' | 'join') {
  emit('update:idleMode', mode)
}

function updateJoinSessionId(event: Event) {
  emit('update:joinSessionId', (event.target as HTMLInputElement).value.trim())
}

function updateDisplayName(event: Event) {
  emit('update:displayName', (event.target as HTMLInputElement).value)
}

function updateRememberName(value: boolean | 'indeterminate') {
  emit('update:rememberName', value === true)
}
</script>

<template>
  <div class="space-y-4">
    <div class="grid grid-cols-2 border-b border-default" role="tablist" :aria-label="$t('peerShare.modeLabel')">
      <button
        v-for="mode in [{ id: 'host' as const, icon: 'i-lucide-radio-tower', label: 'peerShare.create.tab' }, { id: 'join' as const, icon: 'i-lucide-link', label: 'peerShare.join.tab' }]"
        :key="mode.id"
        type="button"
        role="tab"
        class="-mb-px flex min-h-11 min-w-0 items-center justify-center gap-2 border-b-2 px-2 py-2 text-sm font-semibold leading-5 transition-colors"
        :class="idleMode === mode.id ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-highlighted'"
        :aria-selected="idleMode === mode.id"
        @click="setMode(mode.id)"
      >
        <UIcon :name="mode.icon" class="size-4 shrink-0" aria-hidden="true" />
        <span class="truncate">{{ $t(mode.label) }}</span>
      </button>
    </div>

    <section v-if="idleMode === 'host'" class="space-y-4">
      <div class="connection-schematic" aria-hidden="true">
        <div class="schematic-node" :class="{ 'schematic-node--ready': serialStore.isConnected }">
          <UIcon name="i-lucide-cable" class="size-6" />
          <small>{{ $t('peerShare.create.localDevice') }}</small>
        </div>
        <div class="schematic-wire" :class="{ 'schematic-wire--ready': serialStore.isConnected }"><span /></div>
        <div class="schematic-node schematic-node--network">
          <UIcon name="i-lucide-radio-tower" class="size-6" />
          <small>{{ $t('peerShare.create.privateLink') }}</small>
        </div>
        <div class="schematic-wire opacity-45" />
        <div class="schematic-node">
          <UIcon name="i-lucide-users" class="size-6" />
          <small>{{ $t('peerShare.create.guests') }}</small>
        </div>
      </div>

      <UAlert
        :color="serialStore.isConnected ? 'success' : 'warning'"
        variant="subtle"
        :icon="serialStore.isConnected ? 'i-lucide-circle-check' : 'i-lucide-unplug'"
        :title="$t(serialStore.isConnected ? 'peerShare.create.deviceReady' : 'peerShare.create.deviceRequired')"
        :description="$t(serialStore.isConnected ? 'peerShare.create.readyHint' : 'peerShare.create.connectHint')"
      />

      <UButton
        block
        size="lg"
        icon="i-lucide-radio-tower"
        data-testid="create-session-button"
        :label="$t(busy ? 'peerShare.create.starting' : 'peerShare.create.action')"
        :loading="busy"
        :disabled="!serialStore.isConnected || busy"
        @click="$emit('create')"
      />
    </section>

    <section v-else class="space-y-4">
      <UAlert
        v-if="prefilledFromLink"
        color="primary"
        variant="subtle"
        icon="i-lucide-mail-check"
        :title="$t('peerShare.join.invitationFound')"
        :description="$t('peerShare.join.confirmHint')"
      />

      <form class="space-y-4" @submit.prevent="$emit('join')">
        <UFormField :label="$t('peerShare.join.sessionId')" required>
          <UInput
            :model-value="joinSessionId"
            icon="i-lucide-key-round"
            size="lg"
            class="w-full font-mono"
            data-testid="join-session-id"
            :placeholder="$t('peerShare.join.sessionPlaceholder')"
            autocomplete="off"
            spellcheck="false"
            autofocus
            required
            @input="updateJoinSessionId"
          />
        </UFormField>

        <UFormField :label="$t('peerShare.join.displayName')">
          <UInput
            :model-value="displayName"
            icon="i-lucide-user-round"
            size="lg"
            class="w-full"
            data-testid="display-name-input"
            :placeholder="$t('peerShare.join.namePlaceholder')"
            maxlength="40"
            autocomplete="nickname"
            @input="updateDisplayName"
          />
        </UFormField>

        <UCheckbox
          :model-value="rememberName"
          :label="$t('peerShare.join.rememberName')"
          @update:model-value="updateRememberName"
        />

        <UButton
          type="submit"
          block
          size="lg"
          icon="i-lucide-log-in"
          data-testid="join-session-button"
          :label="$t(busy ? 'peerShare.join.joining' : 'peerShare.join.action')"
          :loading="busy"
          :disabled="!props.joinSessionId.trim() || busy"
        />
      </form>

      <p class="flex items-start gap-2 text-xs leading-relaxed text-muted">
        <UIcon name="i-lucide-shield-check" class="mt-0.5 size-4 shrink-0" />
        {{ $t('peerShare.join.privacy') }}
      </p>
    </section>
  </div>
</template>

<style scoped>
.connection-schematic {
  display: flex;
  min-height: 8.5rem;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius);
  background:
    linear-gradient(var(--bench-grid) 1px, transparent 1px),
    linear-gradient(90deg, var(--bench-grid) 1px, transparent 1px),
    color-mix(in srgb, var(--ui-bg-muted) 72%, transparent);
  background-size: 16px 16px;
}

.schematic-node {
  z-index: 1;
  display: grid;
  width: 4.5rem;
  height: 4.5rem;
  flex: 0 0 auto;
  place-items: center;
  align-content: center;
  gap: 0.3rem;
  border: 1px solid var(--ui-border-accented);
  border-radius: 0.375rem;
  background: var(--ui-bg-elevated);
  color: var(--ui-text-dimmed);
  box-shadow: 0 3px 10px color-mix(in srgb, black 5%, transparent);
}

.schematic-node small {
  max-width: 4rem;
  overflow: hidden;
  font-family: var(--font-sans);
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 1.2;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.schematic-node--ready {
  border-color: color-mix(in srgb, var(--ui-success) 46%, transparent);
  color: var(--ui-success);
  box-shadow: inset 0 0 0 3px color-mix(in srgb, var(--ui-success) 7%, transparent);
}

.schematic-node--network {
  border-color: color-mix(in srgb, var(--ui-primary) 40%, transparent);
  color: var(--ui-primary);
}

.schematic-wire {
  position: relative;
  width: clamp(1.2rem, 8vw, 5.5rem);
  height: 1px;
  flex: 0 1 auto;
  background: repeating-linear-gradient(90deg, var(--ui-border-accented) 0 5px, transparent 5px 9px);
}

.schematic-wire span {
  position: absolute;
  top: -2px;
  left: 0;
  width: 5px;
  height: 5px;
  border-radius: 999px;
  background: var(--ui-success);
  opacity: 0;
}

.schematic-wire--ready span {
  animation: packet-travel 2.4s ease-in-out infinite;
}

@keyframes packet-travel {
  0%, 16% { left: 0; opacity: 0; }
  25%, 75% { opacity: 1; }
  84%, 100% { left: calc(100% - 5px); opacity: 0; }
}

@media (max-width: 480px) {
  .schematic-node {
    width: 3.75rem;
    height: 3.75rem;
  }
}

</style>
