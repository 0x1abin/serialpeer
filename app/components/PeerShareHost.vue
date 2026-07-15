<script setup lang="ts">
import QrcodeVue from 'qrcode.vue'
import type { PeerParticipant } from '~/types/peer'

defineProps<{
  busy: boolean
  nativeShareAvailable: boolean
}>()

const emit = defineEmits<{
  end: []
}>()

const peerStore = usePeerSessionStore()
const { t } = useI18n()
const toast = useToast()
const removeTarget = ref<PeerParticipant | null>(null)
const endConfirmationOpen = ref(false)
const copyState = ref<'idle' | 'copied'>('idle')

function shortPeerId(peerId: string) {
  if (peerId.length <= 18) return peerId
  return `${peerId.slice(0, 9)}…${peerId.slice(-6)}`
}

function participantInitial(name: string) {
  return (name || '?').trim().charAt(0).toLocaleUpperCase()
}

function shareLinkInput() {
  return document.querySelector<HTMLInputElement>('[data-testid="share-link"]')
}

function selectShareLink(event: FocusEvent) {
  (event.currentTarget as HTMLInputElement).select()
}

async function copyShareLink() {
  if (!peerStore.shareUrl) return
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(peerStore.shareUrl)
    } else {
      shareLinkInput()?.select()
      if (!shareLinkInput() || !document.execCommand('copy')) throw new Error('Clipboard unavailable')
    }
    copyState.value = 'copied'
    toast.add({ title: t('peerShare.host.copyAnnouncement'), icon: 'i-lucide-copy-check', color: 'success' })
    window.setTimeout(() => { copyState.value = 'idle' }, 2400)
  } catch {
    shareLinkInput()?.focus()
    shareLinkInput()?.select()
    toast.add({ title: t('peerShare.host.copyError'), icon: 'i-lucide-triangle-alert', color: 'error' })
  }
}

async function shareInvite() {
  try {
    await navigator.share({
      title: t('peerShare.host.shareTitle'),
      text: t('peerShare.host.shareText'),
      url: peerStore.shareUrl,
    })
  } catch (error) {
    if ((error as Error)?.name !== 'AbortError') await copyShareLink()
  }
}

function requestRemove(participant: PeerParticipant) {
  removeTarget.value = participant
}

function confirmRemove() {
  if (!removeTarget.value) return
  peerStore.kickPeer(removeTarget.value.peerId)
  removeTarget.value = null
}

function updateRemoveOpen(open: boolean) {
  if (!open) removeTarget.value = null
}

function updateEndOpen(open: boolean) {
  endConfirmationOpen.value = open
}

function requestEnd() {
  endConfirmationOpen.value = true
}

function confirmEnd() {
  endConfirmationOpen.value = false
  emit('end')
}
</script>

<template>
  <div class="space-y-5">
    <section class="invite-panel grid gap-4 sm:grid-cols-[auto_minmax(0,1fr)]">
      <div class="qr-frame" data-testid="session-qr-code">
        <QrcodeVue
          v-if="peerStore.shareUrl"
          :value="peerStore.shareUrl"
          :size="128"
          level="M"
          render-as="svg"
          background="transparent"
          foreground="#172230"
        />
        <UIcon v-else name="i-lucide-qr-code" class="size-16 text-dimmed" />
      </div>

      <div class="min-w-0">
        <div class="flex items-center gap-2">
          <span class="status-lamp status-lamp--online" aria-hidden="true" />
          <p class="text-sm font-semibold text-highlighted">{{ $t('peerShare.host.onAir') }}</p>
        </div>
        <p class="mt-1 text-xs leading-relaxed text-muted">{{ $t('peerShare.host.inviteHint') }}</p>

        <div class="mt-3 rounded-md border border-default bg-elevated p-3">
          <span class="bench-eyebrow">{{ $t('peerShare.host.sessionId') }}</span>
          <strong class="mt-1 block truncate font-mono text-base tracking-wide text-highlighted" data-testid="session-id">
            {{ peerStore.sessionId }}
          </strong>
        </div>

        <UInput
          :model-value="peerStore.shareUrl"
          readonly
          size="sm"
          class="mt-2 w-full font-mono text-xs"
          data-testid="share-link"
          :aria-label="$t('peerShare.host.shareLink')"
          @focus="selectShareLink"
        />

        <div class="mt-3 grid gap-2" :class="nativeShareAvailable ? 'grid-cols-2' : 'grid-cols-1'">
          <UButton
            block
            size="sm"
            :icon="copyState === 'copied' ? 'i-lucide-check' : 'i-lucide-copy'"
            :label="$t(copyState === 'copied' ? 'peerShare.host.copied' : 'peerShare.host.copyLink')"
            data-testid="copy-share-link"
            @click="copyShareLink"
          />
          <UButton
            v-if="nativeShareAvailable"
            block
            size="sm"
            color="neutral"
            variant="outline"
            icon="i-lucide-share-2"
            :label="$t('peerShare.host.share')"
            data-testid="native-share-button"
            @click="shareInvite"
          />
        </div>
      </div>
    </section>

    <section>
      <div class="mb-3 flex items-end justify-between gap-3">
        <div>
          <p class="bench-eyebrow">{{ $t('peerShare.host.participantsEyebrow') }}</p>
          <h3 class="mt-1 font-semibold text-highlighted">{{ $t('peerShare.host.participants', { count: peerStore.peerCount }) }}</h3>
        </div>
        <span class="font-mono text-xs text-dimmed">{{ $t('peerShare.host.capacity', { count: peerStore.peerCount }) }}</span>
      </div>

      <div v-if="peerStore.participants.length === 0" class="empty-participants">
        <UIcon name="i-lucide-radar" class="size-8 animate-pulse text-primary" />
        <div>
          <p class="text-sm font-semibold text-highlighted">{{ $t('peerShare.host.waiting') }}</p>
          <p class="mt-0.5 text-xs text-muted">{{ $t('peerShare.host.waitingHint') }}</p>
        </div>
      </div>

      <div v-else class="divide-y divide-default border-y border-default">
        <article
          v-for="participant in peerStore.participants"
          :key="participant.peerId"
          class="participant-row"
          data-testid="participant-row"
        >
          <div class="participant-avatar" aria-hidden="true">
            {{ participantInitial(participant.displayName) }}
            <span />
          </div>
          <div class="min-w-0 grow">
            <div class="flex min-w-0 items-center gap-2">
              <strong class="truncate text-sm text-highlighted">{{ participant.displayName || $t('peerShare.host.anonymous') }}</strong>
              <UBadge v-if="participant.controlRequested" size="sm" variant="subtle" :label="$t('peerShare.host.requesting')" />
            </div>
            <p class="mt-0.5 truncate font-mono text-xs tracking-normal text-muted">
              {{ shortPeerId(participant.peerId) }} · {{ $t(participant.canWrite ? 'peerShare.permission.control' : 'peerShare.permission.readOnly') }}
            </p>
          </div>
          <div class="participant-actions flex shrink-0 items-center justify-end gap-1">
            <UButton
              color="neutral"
              :variant="participant.canWrite ? 'soft' : participant.controlRequested ? 'solid' : 'ghost'"
              :icon="participant.canWrite ? 'i-lucide-lock-keyhole' : 'i-lucide-mouse-pointer-click'"
              :label="$t(participant.canWrite ? 'peerShare.host.revoke' : 'peerShare.host.grant')"
              data-testid="grant-control-button"
              size="sm"
              :title="$t(participant.canWrite ? 'peerShare.host.revokeControl' : 'peerShare.host.grantControl')"
              @click="peerStore.setWritePermission(participant.peerId, !participant.canWrite)"
            />
            <UButton
              v-if="participant.controlRequested && !participant.canWrite"
              color="neutral"
              variant="ghost"
              icon="i-lucide-circle-x"
              size="sm"
              data-testid="deny-control-button"
              :aria-label="$t('peerShare.host.denyControl')"
              :title="$t('peerShare.host.denyControl')"
              @click="peerStore.setWritePermission(participant.peerId, false)"
            />
            <UButton
              color="error"
              variant="ghost"
              icon="i-lucide-user-round-x"
              size="sm"
              data-testid="kick-participant-button"
              :aria-label="$t('peerShare.host.removeGuest')"
              :title="$t('peerShare.host.removeGuest')"
              @click="requestRemove(participant)"
            />
          </div>
        </article>
      </div>
    </section>

    <div class="flex flex-col-reverse gap-3 border-t border-default pt-4 sm:flex-row sm:items-center sm:justify-between">
      <p class="flex items-start gap-2 text-xs leading-relaxed text-muted sm:max-w-md">
        <UIcon name="i-lucide-shield-check" class="mt-0.5 size-4 shrink-0" />
        {{ $t('peerShare.host.securityNote') }}
      </p>
      <UButton
        color="error"
        variant="soft"
        icon="i-lucide-circle-stop"
        :label="$t('peerShare.host.endSession')"
        data-testid="end-session-button"
        :disabled="busy"
        @click="requestEnd"
      />
    </div>

    <ConfirmDialog
      :open="Boolean(removeTarget)"
      :title="$t('peerShare.host.removeTitle')"
      :description="$t('peerShare.host.removeDescription', { name: removeTarget?.displayName || $t('peerShare.host.anonymous') })"
      :confirm-label="$t('peerShare.host.removeGuest')"
      @update:open="updateRemoveOpen"
      @confirm="confirmRemove"
    />

    <ConfirmDialog
      :open="endConfirmationOpen"
      :title="$t('peerShare.host.endTitle')"
      :description="$t('peerShare.host.endDescription')"
      :confirm-label="$t('peerShare.host.endSession')"
      :loading="busy"
      @update:open="updateEndOpen"
      @confirm="confirmEnd"
    />
  </div>
</template>

<style scoped>
.invite-panel {
  padding: 0.875rem;
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius);
  background:
    linear-gradient(135deg, color-mix(in srgb, var(--ui-primary) 7%, transparent), transparent 52%),
    color-mix(in srgb, var(--ui-bg-muted) 72%, transparent);
}

.qr-frame {
  display: grid;
  width: 10rem;
  height: 10rem;
  place-items: center;
  justify-self: center;
  border: 1px solid var(--ui-border);
  border-radius: 0.5rem;
  background: #f8fafc;
  box-shadow: 0 4px 14px color-mix(in srgb, black 7%, transparent);
}

.empty-participants {
  display: flex;
  min-height: 5.5rem;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  padding: 1rem;
  border: 1px dashed var(--ui-border-accented);
  border-radius: var(--ui-radius);
  background: color-mix(in srgb, var(--ui-bg-muted) 48%, transparent);
}

.participant-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  min-width: 0;
  align-items: center;
  gap: 0.7rem;
  padding: 0.65rem 0;
}

.participant-avatar {
  position: relative;
  display: grid;
  width: 2.35rem;
  height: 2.35rem;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid var(--ui-border);
  border-radius: 0.375rem;
  background: var(--ui-bg-elevated);
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 700;
}

.participant-avatar span {
  position: absolute;
  right: -0.12rem;
  bottom: -0.12rem;
  width: 0.5rem;
  height: 0.5rem;
  border: 2px solid var(--ui-bg-muted);
  border-radius: 999px;
  background: var(--ui-success);
}

@media (max-width: 480px) {
  .participant-row {
    grid-template-columns: auto minmax(0, 1fr);
  }

  .participant-actions {
    grid-column: 1 / -1;
  }
}
</style>
