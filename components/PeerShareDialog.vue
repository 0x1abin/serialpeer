<template>
  <dialog
    ref="dialogRef"
    class="modal modal-bottom sm:modal-middle"
    data-testid="share-dialog"
    :aria-labelledby="dialogTitleId"
    @click="handleBackdropClick"
    @cancel="handleCancel"
    @close="resetTransientState"
  >
    <div class="modal-box session-console max-h-[92dvh] max-w-3xl overflow-y-auto p-0">
      <div class="console-topline" aria-hidden="true">
        <span />
        <span />
      </div>

      <header class="flex items-start justify-between gap-4 border-b border-base-content/10 px-5 pb-4 pt-5 sm:px-7 sm:pt-6">
        <div class="min-w-0">
          <p class="console-kicker">P2P / WEBRTC</p>
          <h2 :id="dialogTitleId" class="mt-1 text-xl font-bold tracking-tight sm:text-2xl">
            {{ dialogTitle }}
          </h2>
          <p class="mt-1 max-w-xl text-sm leading-relaxed opacity-70">
            {{ dialogSubtitle }}
          </p>
        </div>
        <button
          type="button"
          class="btn btn-ghost btn-circle btn-sm shrink-0"
          :aria-label="$t('peerShare.close')"
          :disabled="busy"
          @click="close"
        >
          <Icon name="mdi:close" class="h-5 w-5" />
        </button>
      </header>

      <div class="px-5 py-5 sm:px-7 sm:py-6">
        <div v-if="peerStore.error" class="alert alert-error mb-5 items-start text-sm" role="alert">
          <Icon name="mdi:alert-circle-outline" class="mt-0.5 h-5 w-5 shrink-0" />
          <span class="min-w-0 break-words">{{ errorMessage }}</span>
        </div>

        <template v-if="!peerStore.isActive">
          <div class="session-tabs mb-5" role="group" :aria-label="$t('peerShare.modeLabel')">
            <button
              type="button"
              :aria-pressed="idleMode === 'host'"
              :class="{ 'session-tab--active': idleMode === 'host' }"
              @click="idleMode = 'host'"
            >
              <Icon name="mdi:broadcast" class="h-4 w-4" />
              {{ $t('peerShare.create.tab') }}
            </button>
            <button
              type="button"
              :aria-pressed="idleMode === 'join'"
              :class="{ 'session-tab--active': idleMode === 'join' }"
              @click="idleMode = 'join'"
            >
              <Icon name="mdi:link-variant" class="h-4 w-4" />
              {{ $t('peerShare.join.tab') }}
            </button>
          </div>

          <section v-if="idleMode === 'host'">
            <div class="connection-schematic" aria-hidden="true">
              <div class="schematic-node" :class="serialStore.isConnected ? 'schematic-node--ready' : ''">
                <Icon name="mdi:serial-port" class="h-6 w-6" />
                <small>{{ $t('peerShare.create.localDevice') }}</small>
              </div>
              <div class="schematic-wire" :class="serialStore.isConnected ? 'schematic-wire--ready' : ''">
                <span />
              </div>
              <div class="schematic-node schematic-node--network">
                <Icon name="mdi:access-point-network" class="h-6 w-6" />
                <small>{{ $t('peerShare.create.privateLink') }}</small>
              </div>
              <div class="schematic-wire schematic-wire--muted" />
              <div class="schematic-node">
                <Icon name="mdi:account-multiple-outline" class="h-6 w-6" />
                <small>{{ $t('peerShare.create.guests') }}</small>
              </div>
            </div>

            <div class="mt-5 flex items-start gap-3 rounded-xl border border-base-content/10 bg-base-200/55 p-3.5">
              <span class="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-base-100">
                <Icon
                  :name="serialStore.isConnected ? 'mdi:check-circle-outline' : 'mdi:usb-port'"
                  class="h-[1.125rem] w-[1.125rem]"
                  :class="serialStore.isConnected ? 'text-success' : 'text-warning'"
                />
              </span>
              <div>
                <p class="text-sm font-semibold">
                  {{ $t(serialStore.isConnected ? 'peerShare.create.deviceReady' : 'peerShare.create.deviceRequired') }}
                </p>
                <p class="mt-0.5 text-xs leading-relaxed opacity-70">
                  {{ $t(serialStore.isConnected ? 'peerShare.create.readyHint' : 'peerShare.create.connectHint') }}
                </p>
              </div>
            </div>

            <button
              type="button"
              class="btn btn-primary mt-5 w-full rounded-xl"
              data-testid="create-session-button"
              data-dialog-initial-focus
              :disabled="!serialStore.isConnected || busy"
              @click="createSession"
            >
              <span v-if="busy" class="loading loading-spinner loading-sm" />
              <Icon v-else name="mdi:broadcast" class="h-5 w-5" />
              {{ $t(busy ? 'peerShare.create.starting' : 'peerShare.create.action') }}
            </button>
          </section>

          <section v-else>
            <div v-if="prefilledFromLink" class="invite-notice mb-4">
              <Icon name="mdi:email-fast-outline" class="h-5 w-5 shrink-0 text-primary" />
              <div>
                <p class="text-sm font-semibold">{{ $t('peerShare.join.invitationFound') }}</p>
                <p class="mt-0.5 text-xs leading-relaxed opacity-70">{{ $t('peerShare.join.confirmHint') }}</p>
              </div>
            </div>

            <form class="space-y-4" @submit.prevent="joinSession">
              <label class="form-control w-full">
                <span class="label pb-1.5 pt-0">
                  <span class="label-text text-xs font-semibold">{{ $t('peerShare.join.sessionId') }}</span>
                </span>
                <div class="input input-bordered flex h-12 items-center gap-2 rounded-xl focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary">
                  <Icon name="mdi:key-link" class="h-[1.125rem] w-[1.125rem] shrink-0 opacity-45" />
                  <input
                    v-model.trim="joinSessionId"
                    type="text"
                    class="min-w-0 grow bg-transparent font-mono text-sm outline-none"
                    data-testid="join-session-id"
                    :data-dialog-initial-focus="idleMode === 'join' ? '' : undefined"
                    :placeholder="$t('peerShare.join.sessionPlaceholder')"
                    autocomplete="off"
                    spellcheck="false"
                    required
                  />
                </div>
              </label>

              <label class="form-control w-full">
                <span class="label pb-1.5 pt-0">
                  <span class="label-text text-xs font-semibold">{{ $t('peerShare.join.displayName') }}</span>
                </span>
                <div class="input input-bordered flex h-12 items-center gap-2 rounded-xl focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary">
                  <Icon name="mdi:account-outline" class="h-[1.125rem] w-[1.125rem] shrink-0 opacity-45" />
                  <input
                    v-model.trim="displayName"
                    type="text"
                    class="min-w-0 grow bg-transparent text-sm outline-none"
                    data-testid="display-name-input"
                    :placeholder="$t('peerShare.join.namePlaceholder')"
                    maxlength="40"
                    autocomplete="nickname"
                  />
                </div>
              </label>

              <label class="flex cursor-pointer items-center gap-2.5 text-xs opacity-65">
                <input v-model="rememberName" type="checkbox" class="checkbox checkbox-primary checkbox-sm" />
                <span>{{ $t('peerShare.join.rememberName') }}</span>
              </label>

              <button
                type="submit"
                class="btn btn-primary w-full rounded-xl"
                data-testid="join-session-button"
                :disabled="!joinSessionId || busy"
              >
                <span v-if="busy" class="loading loading-spinner loading-sm" />
                <Icon v-else name="mdi:arrow-right" class="h-5 w-5" />
                {{ $t(busy ? 'peerShare.join.joining' : 'peerShare.join.action') }}
              </button>
            </form>

            <p class="mt-4 flex items-start gap-2 text-xs leading-relaxed opacity-50">
              <Icon name="mdi:shield-lock-outline" class="mt-0.5 h-4 w-4 shrink-0" />
              {{ $t('peerShare.join.privacy') }}
            </p>
          </section>
        </template>

        <template v-else-if="peerStore.role === 'host'">
          <section class="invite-panel grid gap-5 sm:grid-cols-[auto_minmax(0,1fr)]">
            <div class="qr-frame" data-testid="session-qr-code">
              <QrcodeVue
                v-if="peerStore.shareUrl"
                :value="peerStore.shareUrl"
                :size="128"
                level="M"
                render-as="svg"
                background="transparent"
                foreground="#18232e"
              />
              <Icon v-else name="mdi:qrcode" class="h-16 w-16 opacity-15" />
              <span class="qr-corner qr-corner--tl" />
              <span class="qr-corner qr-corner--br" />
            </div>

            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="status-lamp status-lamp--live" aria-hidden="true" />
                <p class="text-sm font-semibold">{{ $t('peerShare.host.onAir') }}</p>
              </div>
              <p class="mt-1 text-xs leading-relaxed opacity-70">{{ $t('peerShare.host.inviteHint') }}</p>

              <div class="mt-3 rounded-xl border border-base-content/10 bg-base-100/70 p-3">
                <span class="block text-[10px] font-bold uppercase tracking-[0.14em] opacity-40">
                  {{ $t('peerShare.host.sessionId') }}
                </span>
                <strong class="mt-1 block truncate font-mono text-base tracking-wide" data-testid="session-id">
                  {{ peerStore.sessionId }}
                </strong>
              </div>

              <label class="mt-2 block">
                <span class="sr-only">{{ $t('peerShare.host.shareLink') }}</span>
                <input
                  :value="peerStore.shareUrl"
                  readonly
                  class="input input-bordered h-9 min-h-9 w-full rounded-lg font-mono text-[10px] opacity-65"
                  data-testid="share-link"
                  :aria-label="$t('peerShare.host.shareLink')"
                  @focus="selectShareLink"
                />
              </label>

              <div class="mt-3 grid gap-2" :class="nativeShareAvailable ? 'grid-cols-2' : 'grid-cols-1'">
                <button type="button" class="btn btn-primary btn-sm rounded-lg" data-testid="copy-share-link" @click="copyShareLink">
                  <Icon :name="copyState === 'copied' ? 'mdi:check' : 'mdi:content-copy'" class="h-4 w-4" />
                  {{ $t(copyState === 'copied' ? 'peerShare.host.copied' : 'peerShare.host.copyLink') }}
                </button>
                <button
                  v-if="nativeShareAvailable"
                  type="button"
                  class="btn btn-ghost btn-sm rounded-lg border border-base-content/10"
                  data-testid="native-share-button"
                  @click="shareInvite"
                >
                  <Icon name="mdi:share-variant-outline" class="h-4 w-4" />
                  {{ $t('peerShare.host.share') }}
                </button>
              </div>
            </div>
          </section>

          <section class="mt-6">
            <div class="mb-3 flex items-end justify-between gap-3">
              <div>
                <p class="console-kicker">{{ $t('peerShare.host.participantsEyebrow') }}</p>
                <h3 class="mt-1 font-bold">
                  {{ $t('peerShare.host.participants', { count: peerStore.peerCount }) }}
                </h3>
              </div>
              <span class="text-xs opacity-45">{{ $t('peerShare.host.capacity', { count: peerStore.peerCount }) }}</span>
            </div>

            <div v-if="peerStore.participants.length === 0" class="empty-participants">
              <span class="waiting-rings" aria-hidden="true"><i /><i /></span>
              <div>
                <p class="text-sm font-semibold">{{ $t('peerShare.host.waiting') }}</p>
                <p class="mt-0.5 text-xs opacity-50">{{ $t('peerShare.host.waitingHint') }}</p>
              </div>
            </div>

            <div v-else class="space-y-2">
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
                    <strong class="truncate text-sm">{{ participant.displayName || $t('peerShare.host.anonymous') }}</strong>
                    <span v-if="participant.controlRequested" class="request-chip">
                      {{ $t('peerShare.host.requesting') }}
                    </span>
                  </div>
                  <p class="mt-0.5 truncate font-mono text-[10px] uppercase tracking-wide opacity-40">
                    {{ shortPeerId(participant.peerId) }} · {{ $t(participant.canWrite ? 'peerShare.permission.control' : 'peerShare.permission.readOnly') }}
                  </p>
                </div>
                <div class="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    class="btn btn-ghost btn-sm h-9 min-h-9 rounded-lg px-2.5"
                    :class="participant.canWrite ? 'text-warning' : participant.controlRequested ? 'btn-primary' : ''"
                    data-testid="grant-control-button"
                    :title="$t(participant.canWrite ? 'peerShare.host.revokeControl' : 'peerShare.host.grantControl')"
                    @click="peerStore.setWritePermission(participant.peerId, !participant.canWrite)"
                  >
                    <Icon :name="participant.canWrite ? 'mdi:lock-outline' : 'mdi:cursor-default-click-outline'" class="h-4 w-4" />
                    <span class="hidden md:inline">
                      {{ $t(participant.canWrite ? 'peerShare.host.revoke' : 'peerShare.host.grant') }}
                    </span>
                  </button>
                  <button
                    v-if="participant.controlRequested && !participant.canWrite"
                    type="button"
                    class="btn btn-ghost btn-square btn-sm h-9 min-h-9"
                    :title="$t('peerShare.host.denyControl')"
                    data-testid="deny-control-button"
                    @click="peerStore.setWritePermission(participant.peerId, false)"
                  >
                    <Icon name="mdi:close-circle-outline" class="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    class="btn btn-ghost btn-square btn-sm h-9 min-h-9 text-error"
                    :class="{ 'btn-error text-error-content': confirmKickPeerId === participant.peerId }"
                    :title="$t(confirmKickPeerId === participant.peerId ? 'peerShare.host.confirmRemove' : 'peerShare.host.removeGuest')"
                    data-testid="kick-participant-button"
                    @click="requestKick(participant.peerId)"
                  >
                    <Icon :name="confirmKickPeerId === participant.peerId ? 'mdi:alert-outline' : 'mdi:account-remove-outline'" class="h-4 w-4" />
                  </button>
                </div>
              </article>
            </div>
          </section>

          <div class="mt-6 flex flex-col-reverse gap-2 border-t border-base-content/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p class="flex items-start gap-2 text-xs leading-relaxed opacity-45 sm:max-w-md">
              <Icon name="mdi:shield-check-outline" class="mt-0.5 h-4 w-4 shrink-0" />
              {{ $t('peerShare.host.securityNote') }}
            </p>
            <button
              type="button"
              class="btn btn-error btn-sm shrink-0 rounded-lg"
              :class="{ 'btn-outline': !confirmEnd }"
              data-testid="end-session-button"
              :disabled="busy"
              @click="confirmEnd ? endSession() : armEndConfirmation()"
            >
              <Icon :name="confirmEnd ? 'mdi:alert-outline' : 'mdi:stop-circle-outline'" class="h-4 w-4" />
              {{ $t(confirmEnd ? 'peerShare.host.confirmEnd' : 'peerShare.host.endSession') }}
            </button>
          </div>
        </template>

        <template v-else>
          <section class="guest-console">
            <div class="guest-orbit" :class="{ 'guest-orbit--live': peerStore.status === 'connected' }" aria-hidden="true">
              <span><Icon name="mdi:laptop" class="h-7 w-7" /></span>
              <i />
              <span><Icon name="mdi:serial-port" class="h-7 w-7" /></span>
            </div>

            <div class="text-center">
              <div class="inline-flex items-center gap-2">
                <span class="status-lamp" :class="guestStatusLampClass" />
                <h3 class="text-lg font-bold">{{ guestStatusLabel }}</h3>
              </div>
              <p class="mx-auto mt-1 max-w-md text-sm leading-relaxed opacity-70">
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
                <strong :class="peerStore.canWrite ? 'text-success' : ''">
                  {{ $t(peerStore.canWrite ? 'peerShare.permission.control' : 'peerShare.permission.readOnly') }}
                </strong>
              </div>
            </div>

            <div v-if="peerStore.canWrite" class="control-granted">
              <Icon name="mdi:check-decagram-outline" class="h-5 w-5 shrink-0" />
              <div>
                <p class="text-sm font-semibold">{{ $t('peerShare.guest.controlGranted') }}</p>
                <p class="mt-0.5 text-xs opacity-70">{{ $t('peerShare.guest.controlGrantedHint') }}</p>
              </div>
            </div>
            <button
              v-else
              type="button"
              class="btn btn-primary w-full rounded-xl"
              data-testid="request-control-button"
              :disabled="peerStore.controlRequestPending || peerStore.status !== 'connected'"
              @click="peerStore.requestControl()"
            >
              <Icon :name="peerStore.controlRequestPending ? 'mdi:clock-outline' : 'mdi:hand-back-right-outline'" class="h-5 w-5" />
              {{ $t(peerStore.controlRequestPending ? 'peerShare.guest.requestSent' : 'peerShare.guest.requestControl') }}
            </button>

            <button
              type="button"
              class="btn btn-ghost btn-sm mx-auto mt-1 text-error"
              data-testid="leave-session-button"
              @click="leaveSession"
            >
              <Icon name="mdi:exit-to-app" class="h-4 w-4" />
              {{ $t('peerShare.guest.leave') }}
            </button>
          </section>
        </template>

        <p class="sr-only" aria-live="polite">{{ liveMessage }}</p>
      </div>
    </div>
    <form method="dialog" class="modal-backdrop">
      <button :aria-label="$t('peerShare.close')" :disabled="busy">close</button>
    </form>
  </dialog>
</template>

<script setup lang="ts">
import QrcodeVue from 'qrcode.vue'

const peerStore = usePeerSessionStore()
const serialStore = useSerialStore()
const route = useRoute()
const { t, te } = useI18n()

const dialogRef = ref<HTMLDialogElement | null>(null)
const dialogTitleId = 'peer-share-dialog-title'
const idleMode = ref<'host' | 'join'>('host')
const joinSessionId = ref('')
const displayName = ref('')
const rememberName = ref(true)
const prefilledFromLink = ref(false)
const busy = ref(false)
const confirmEnd = ref(false)
const confirmKickPeerId = ref('')
const copyState = ref<'idle' | 'copied' | 'error'>('idle')
const nativeShareAvailable = ref(false)
let destructiveConfirmationTimer: ReturnType<typeof setTimeout> | null = null

const errorMessage = computed(() => {
  const error = peerStore.error
  if (!error) return ''
  return te(error) ? t(error) : error
})

const dialogTitle = computed(() => {
  if (peerStore.role === 'host') return t('peerShare.host.title')
  if (peerStore.role === 'guest') return t('peerShare.guest.title')
  return t('peerShare.title')
})

const dialogSubtitle = computed(() => {
  if (peerStore.role === 'host') return t('peerShare.host.subtitle')
  if (peerStore.role === 'guest') return t('peerShare.guest.subtitle')
  return t('peerShare.subtitle')
})

const guestStatusLabel = computed(() => {
  const key = `peerShare.status.${peerStore.status}`
  return te(key) ? t(key) : peerStore.status
})

const guestStatusLampClass = computed(() => ({
  'status-lamp--live': peerStore.status === 'connected',
  'status-lamp--working': ['joining', 'reconnecting'].includes(peerStore.status),
  'status-lamp--error': peerStore.status === 'error',
}))

const liveMessage = computed(() => {
  if (copyState.value === 'copied') return t('peerShare.host.copyAnnouncement')
  if (copyState.value === 'error') return t('peerShare.host.copyError')
  if (peerStore.controlRequestPending) return t('peerShare.guest.requestAnnouncement')
  return ''
})

function sessionQueryValue(value: unknown) {
  const raw = Array.isArray(value) ? value[0] : value
  return typeof raw === 'string' ? raw.trim() : ''
}

function applyInvitation(value: unknown) {
  const session = sessionQueryValue(value)
  if (!session || peerStore.isActive) return
  joinSessionId.value = session
  idleMode.value = 'join'
  prefilledFromLink.value = true
  nextTick(open)
}

function open() {
  if (!peerStore.isActive && prefilledFromLink.value
    && !new URL(window.location.href).searchParams.has('session')) {
    prefilledFromLink.value = false
    joinSessionId.value = ''
    idleMode.value = 'host'
  }
  if (!dialogRef.value?.open) dialogRef.value?.showModal()
  nextTick(() => {
    const initial = dialogRef.value?.querySelector<HTMLElement>('[data-dialog-initial-focus]')
    initial?.focus()
  })
}

function close() {
  dialogRef.value?.close()
}

function handleBackdropClick(event: MouseEvent) {
  if (event.target === dialogRef.value && !busy.value) close()
}

function handleCancel(event: Event) {
  if (busy.value) event.preventDefault()
}

function resetTransientState() {
  busy.value = false
  copyState.value = 'idle'
  resetDestructiveConfirmation()
}

function resetDestructiveConfirmation() {
  if (destructiveConfirmationTimer) clearTimeout(destructiveConfirmationTimer)
  destructiveConfirmationTimer = null
  confirmEnd.value = false
  confirmKickPeerId.value = ''
}

function armDestructiveConfirmation(kind: 'end' | string) {
  resetDestructiveConfirmation()
  if (kind === 'end') confirmEnd.value = true
  else confirmKickPeerId.value = kind
  destructiveConfirmationTimer = setTimeout(resetDestructiveConfirmation, 4_000)
}

function armEndConfirmation() {
  armDestructiveConfirmation('end')
}

function requestKick(peerId: string) {
  if (confirmKickPeerId.value !== peerId) {
    armDestructiveConfirmation(peerId)
    return
  }
  resetDestructiveConfirmation()
  peerStore.kickPeer(peerId)
}

async function createSession() {
  if (!serialStore.isConnected || busy.value) return
  busy.value = true
  try {
    await peerStore.startSharing()
  } finally {
    busy.value = false
  }
}

async function joinSession() {
  const session = joinSessionId.value.trim()
  if (!session || busy.value) return
  busy.value = true
  try {
    const joined = await peerStore.joinSession(session, displayName.value.trim() || undefined)
    if (joined) {
      if (rememberName.value && displayName.value.trim()) {
        localStorage.setItem('peerDisplayName', displayName.value.trim())
      } else if (!rememberName.value) {
        localStorage.removeItem('peerDisplayName')
      }
      close()
    }
  } finally {
    busy.value = false
  }
}

async function copyShareLink() {
  if (!peerStore.shareUrl) return
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(peerStore.shareUrl)
    } else {
      const input = dialogRef.value?.querySelector<HTMLInputElement>('[data-testid="share-link"]')
      input?.select()
      if (!input || !document.execCommand('copy')) throw new Error('Clipboard unavailable')
    }
    copyState.value = 'copied'
  } catch {
    copyState.value = 'error'
    const input = dialogRef.value?.querySelector<HTMLInputElement>('[data-testid="share-link"]')
    input?.focus()
    input?.select()
  }
  window.setTimeout(() => { copyState.value = 'idle' }, 2400)
}

async function shareInvite() {
  if (nativeShareAvailable.value) {
    try {
      await navigator.share({
        title: t('peerShare.host.shareTitle'),
        text: t('peerShare.host.shareText'),
        url: peerStore.shareUrl,
      })
      return
    } catch (error) {
      if ((error as Error)?.name === 'AbortError') return
    }
  }
  await copyShareLink()
}

async function endSession() {
  if (busy.value) return
  resetDestructiveConfirmation()
  busy.value = true
  try {
    await peerStore.stopSharing()
    close()
  } finally {
    busy.value = false
  }
}

async function leaveSession() {
  await peerStore.leaveSession()
  close()
}

function shortPeerId(peerId: string) {
  if (peerId.length <= 18) return peerId
  return `${peerId.slice(0, 9)}…${peerId.slice(-6)}`
}

function participantInitial(name: string) {
  return (name || '?').trim().charAt(0).toLocaleUpperCase()
}

function selectShareLink(event: FocusEvent) {
  (event.currentTarget as HTMLInputElement)?.select()
}

watch(
  () => route.query.session,
  value => applyInvitation(value),
)

onMounted(() => {
  displayName.value = localStorage.getItem('peerDisplayName') || ''
  rememberName.value = Boolean(displayName.value) || rememberName.value
  nativeShareAvailable.value = typeof navigator.share === 'function'
  // Template refs do not exist when an immediate setup watcher runs. Apply the
  // initial invitation after mount so the confirmation dialog reliably opens.
  applyInvitation(route.query.session)
})

onUnmounted(resetDestructiveConfirmation)

defineExpose({ open, close })
</script>

<style scoped>
.session-console {
  position: relative;
  border: 1px solid oklch(var(--bc) / 0.12);
  border-bottom-width: 0;
  border-radius: 1.25rem 1.25rem 0 0;
  background:
    radial-gradient(circle at 100% 0%, oklch(var(--p) / 0.1), transparent 35%),
    linear-gradient(oklch(var(--b1) / 0.98), oklch(var(--b1) / 0.98));
  box-shadow: 0 28px 80px oklch(var(--bc) / 0.22), inset 0 1px 0 oklch(var(--b1));
}

.console-topline {
  position: absolute;
  top: 0;
  left: 1.5rem;
  right: 1.5rem;
  display: flex;
  height: 2px;
  gap: 0.35rem;
}

.console-topline span:first-child {
  width: 5.5rem;
  background: oklch(var(--p));
}

.console-topline span:last-child {
  width: 1.5rem;
  background: oklch(var(--s) / 0.7);
}

.console-kicker {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.58rem;
  font-weight: 700;
  letter-spacing: 0.18em;
  opacity: 0.42;
  text-transform: uppercase;
}

.session-tabs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.25rem;
  padding: 0.25rem;
  border: 1px solid oklch(var(--bc) / 0.09);
  border-radius: 0.85rem;
  background: oklch(var(--b2) / 0.75);
}

.session-tabs button {
  display: flex;
  min-height: 2.7rem;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  border: 1px solid transparent;
  border-radius: 0.65rem;
  font-size: 0.8rem;
  font-weight: 650;
  opacity: 0.52;
  transition: 180ms ease;
}

.session-tabs button:hover {
  opacity: 0.85;
}

.session-tabs .session-tab--active {
  border-color: oklch(var(--bc) / 0.1);
  background: oklch(var(--b1));
  box-shadow: 0 3px 12px oklch(var(--bc) / 0.06);
  color: oklch(var(--p));
  opacity: 1;
}

.connection-schematic {
  display: flex;
  min-height: 8.5rem;
  align-items: center;
  justify-content: center;
  padding: 1.2rem 0.7rem;
  overflow: hidden;
  border: 1px solid oklch(var(--bc) / 0.08);
  border-radius: 1rem;
  background:
    linear-gradient(oklch(var(--bc) / 0.035) 1px, transparent 1px),
    linear-gradient(90deg, oklch(var(--bc) / 0.035) 1px, transparent 1px),
    oklch(var(--b2) / 0.52);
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
  border: 1px solid oklch(var(--bc) / 0.14);
  border-radius: 1rem;
  background: oklch(var(--b1));
  color: oklch(var(--bc) / 0.45);
  box-shadow: 0 8px 24px oklch(var(--bc) / 0.06);
}

.schematic-node small {
  max-width: 4rem;
  overflow: hidden;
  font-size: 0.53rem;
  font-weight: 700;
  line-height: 1;
  opacity: 0.7;
  text-align: center;
  text-overflow: ellipsis;
  text-transform: uppercase;
  white-space: nowrap;
}

.schematic-node--ready {
  border-color: oklch(var(--su) / 0.4);
  color: oklch(var(--su));
  box-shadow: 0 8px 24px oklch(var(--su) / 0.08), inset 0 0 0 3px oklch(var(--su) / 0.06);
}

.schematic-node--network {
  border-color: oklch(var(--p) / 0.35);
  color: oklch(var(--p));
}

.schematic-wire {
  position: relative;
  width: clamp(1.2rem, 8vw, 5.5rem);
  height: 1px;
  flex: 0 1 auto;
  background: repeating-linear-gradient(90deg, oklch(var(--bc) / 0.18) 0 5px, transparent 5px 9px);
}

.schematic-wire span {
  position: absolute;
  top: -2px;
  left: 0;
  width: 5px;
  height: 5px;
  border-radius: 999px;
  background: oklch(var(--su));
  opacity: 0;
}

.schematic-wire--ready span {
  animation: packet-travel 2.4s ease-in-out infinite;
}

.schematic-wire--muted {
  opacity: 0.45;
}

.invite-notice {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 0.85rem;
  border: 1px solid oklch(var(--p) / 0.2);
  border-radius: 0.85rem;
  background: oklch(var(--p) / 0.06);
}

.invite-panel {
  padding: 1rem;
  border: 1px solid oklch(var(--bc) / 0.08);
  border-radius: 1rem;
  background:
    linear-gradient(135deg, oklch(var(--p) / 0.07), transparent 48%),
    oklch(var(--b2) / 0.5);
}

.qr-frame {
  position: relative;
  display: grid;
  width: 10rem;
  height: 10rem;
  place-items: center;
  justify-self: center;
  border: 1px solid oklch(var(--bc) / 0.1);
  border-radius: 0.9rem;
  background: #f8fafb;
  box-shadow: 0 8px 25px oklch(var(--bc) / 0.08);
}

.qr-corner {
  position: absolute;
  width: 1rem;
  height: 1rem;
  border-color: oklch(var(--p));
  opacity: 0.75;
}

.qr-corner--tl {
  top: 0.55rem;
  left: 0.55rem;
  border-left: 2px solid;
  border-top: 2px solid;
}

.qr-corner--br {
  right: 0.55rem;
  bottom: 0.55rem;
  border-right: 2px solid;
  border-bottom: 2px solid;
}

.status-lamp {
  display: inline-block;
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 999px;
  background: oklch(var(--bc) / 0.25);
}

.status-lamp--live {
  background: oklch(var(--su));
  box-shadow: 0 0 0 3px oklch(var(--su) / 0.12), 0 0 12px oklch(var(--su) / 0.6);
}

.status-lamp--working {
  background: oklch(var(--wa));
  animation: lamp-breathe 1.3s ease-in-out infinite;
}

.status-lamp--error {
  background: oklch(var(--er));
  box-shadow: 0 0 0 3px oklch(var(--er) / 0.1);
}

.empty-participants {
  display: flex;
  min-height: 5.5rem;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  padding: 1rem;
  border: 1px dashed oklch(var(--bc) / 0.14);
  border-radius: 0.9rem;
  background: oklch(var(--b2) / 0.32);
}

.waiting-rings {
  position: relative;
  display: grid;
  width: 2.6rem;
  height: 2.6rem;
  place-items: center;
  border: 1px solid oklch(var(--p) / 0.3);
  border-radius: 999px;
}

.waiting-rings::before,
.waiting-rings i {
  position: absolute;
  border: 1px solid oklch(var(--p) / 0.35);
  border-radius: 999px;
  content: '';
  animation: radar-ring 2s ease-out infinite;
}

.waiting-rings::before { width: 0.35rem; height: 0.35rem; background: oklch(var(--p)); }
.waiting-rings i:first-child { animation-delay: 0.65s; }
.waiting-rings i:last-child { animation-delay: 1.3s; }

.participant-row {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.7rem;
  padding: 0.65rem;
  border: 1px solid oklch(var(--bc) / 0.09);
  border-radius: 0.85rem;
  background: oklch(var(--b2) / 0.5);
  transition: border-color 160ms ease, transform 160ms ease;
}

.participant-row:hover {
  border-color: oklch(var(--p) / 0.25);
  transform: translateY(-1px);
}

.participant-avatar {
  position: relative;
  display: grid;
  width: 2.35rem;
  height: 2.35rem;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid oklch(var(--bc) / 0.1);
  border-radius: 0.7rem;
  background: oklch(var(--b1));
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.75rem;
  font-weight: 800;
}

.participant-avatar span {
  position: absolute;
  right: -0.12rem;
  bottom: -0.12rem;
  width: 0.48rem;
  height: 0.48rem;
  border: 2px solid oklch(var(--b2));
  border-radius: 999px;
  background: oklch(var(--su));
}

.request-chip {
  flex: 0 0 auto;
  padding: 0.12rem 0.4rem;
  border: 1px solid oklch(var(--p) / 0.25);
  border-radius: 999px;
  background: oklch(var(--p) / 0.08);
  color: oklch(var(--p));
  font-size: 0.58rem;
  font-weight: 700;
}

.guest-console {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.guest-orbit {
  display: flex;
  min-height: 7.5rem;
  align-items: center;
  justify-content: center;
}

.guest-orbit > span {
  z-index: 1;
  display: grid;
  width: 4.8rem;
  height: 4.8rem;
  place-items: center;
  border: 1px solid oklch(var(--bc) / 0.13);
  border-radius: 1.2rem;
  background: oklch(var(--b2));
  color: oklch(var(--bc) / 0.5);
  box-shadow: 0 10px 30px oklch(var(--bc) / 0.07);
}

.guest-orbit > i {
  position: relative;
  width: clamp(4rem, 22vw, 9rem);
  height: 1px;
  background: repeating-linear-gradient(90deg, oklch(var(--bc) / 0.2) 0 6px, transparent 6px 10px);
}

.guest-orbit > i::after {
  position: absolute;
  top: -2px;
  left: 0;
  width: 5px;
  height: 5px;
  border-radius: 999px;
  background: oklch(var(--p));
  content: '';
  opacity: 0;
}

.guest-orbit--live > span {
  border-color: oklch(var(--p) / 0.3);
  color: oklch(var(--p));
}

.guest-orbit--live > i::after {
  animation: packet-travel 2.2s ease-in-out infinite;
}

.guest-readouts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1px;
  overflow: hidden;
  border: 1px solid oklch(var(--bc) / 0.09);
  border-radius: 0.85rem;
  background: oklch(var(--bc) / 0.08);
}

.guest-readouts > div {
  min-width: 0;
  padding: 0.75rem;
  background: oklch(var(--b2) / 0.66);
  text-align: center;
}

.guest-readouts span,
.guest-readouts strong {
  display: block;
}

.guest-readouts span {
  font-size: 0.62rem;
  opacity: 0.44;
}

.guest-readouts strong {
  margin-top: 0.25rem;
  font-size: 0.7rem;
}

.control-granted {
  display: flex;
  align-items: flex-start;
  gap: 0.7rem;
  padding: 0.85rem;
  border: 1px solid oklch(var(--su) / 0.25);
  border-radius: 0.85rem;
  background: oklch(var(--su) / 0.07);
  color: oklch(var(--su));
}

@keyframes packet-travel {
  0%, 16% { left: 0; opacity: 0; }
  25% { opacity: 1; }
  75% { opacity: 1; }
  84%, 100% { left: calc(100% - 5px); opacity: 0; }
}

@keyframes lamp-breathe {
  50% { box-shadow: 0 0 0 5px oklch(var(--wa) / 0.1); opacity: 0.65; }
}

@keyframes radar-ring {
  0% { width: 0.3rem; height: 0.3rem; opacity: 0.8; }
  100% { width: 2.6rem; height: 2.6rem; opacity: 0; }
}

@media (min-width: 640px) {
  .session-console {
    border-bottom-width: 1px;
    border-radius: 1.25rem;
  }
}

@media (max-width: 480px) {
  .schematic-node {
    width: 3.8rem;
    height: 3.8rem;
  }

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

@media (prefers-reduced-motion: reduce) {
  .schematic-wire--ready span,
  .guest-orbit--live > i::after,
  .status-lamp--working,
  .waiting-rings::before,
  .waiting-rings i {
    animation: none;
  }
}
</style>
