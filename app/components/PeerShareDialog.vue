<script setup lang="ts">
const props = defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
}>()

const peerStore = usePeerSessionStore()
const serialStore = useSerialStore()
const route = useRoute()
const { t, te } = useI18n()
const idleMode = ref<'host' | 'join'>('host')
const joinSessionId = ref('')
const displayName = ref('')
const rememberName = ref(true)
const prefilledFromLink = ref(false)
const busy = ref(false)
const nativeShareAvailable = ref(false)
const isDesktop = ref(false)
let mediaQuery: MediaQueryList | null = null

const overlayOpen = computed({
  get: () => props.open,
  set: value => emit('update:open', value),
})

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
  overlayOpen.value = true
}

function updateOpen(value: boolean) {
  if (busy.value && !value) return
  overlayOpen.value = value
}

function updateDesktop(event: MediaQueryListEvent | MediaQueryList) {
  isDesktop.value = event.matches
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
      overlayOpen.value = false
    }
  } finally {
    busy.value = false
  }
}

async function endSession() {
  if (busy.value) return
  busy.value = true
  try {
    await peerStore.stopSharing()
    overlayOpen.value = false
  } finally {
    busy.value = false
  }
}

async function leaveSession() {
  if (busy.value) return
  busy.value = true
  try {
    await peerStore.leaveSession()
    overlayOpen.value = false
  } finally {
    busy.value = false
  }
}

watch(() => route.query.session, applyInvitation)

watch(() => props.open, (open) => {
  if (!open || peerStore.isActive || !prefilledFromLink.value) return
  if (!new URL(window.location.href).searchParams.has('session')) {
    prefilledFromLink.value = false
    joinSessionId.value = ''
    idleMode.value = 'host'
  }
})

onMounted(() => {
  displayName.value = localStorage.getItem('peerDisplayName') || ''
  rememberName.value = Boolean(displayName.value) || rememberName.value
  nativeShareAvailable.value = typeof navigator.share === 'function'
  mediaQuery = window.matchMedia('(min-width: 768px)')
  updateDesktop(mediaQuery)
  mediaQuery.addEventListener('change', updateDesktop)
  applyInvitation(route.query.session)
})

onUnmounted(() => mediaQuery?.removeEventListener('change', updateDesktop))
</script>

<template>
  <UModal
    v-if="isDesktop"
    :open="overlayOpen"
    :title="dialogTitle"
    :description="dialogSubtitle"
    :dismissible="!busy"
    scrollable
    :ui="{ content: 'sm:max-w-3xl', body: 'p-4 sm:p-4' }"
    @update:open="updateOpen"
  >
    <template #body>
      <div data-testid="share-dialog" class="space-y-5">
        <UAlert v-if="peerStore.error" role="alert" color="error" variant="subtle" icon="i-lucide-triangle-alert" :description="errorMessage" />
        <PeerShareIdle
          v-if="!peerStore.isActive"
          v-model:idle-mode="idleMode"
          v-model:join-session-id="joinSessionId"
          v-model:display-name="displayName"
          v-model:remember-name="rememberName"
          :busy="busy"
          :prefilled-from-link="prefilledFromLink"
          @create="createSession"
          @join="joinSession"
        />
        <PeerShareHost
          v-else-if="peerStore.role === 'host'"
          :busy="busy"
          :native-share-available="nativeShareAvailable"
          @end="endSession"
        />
        <PeerShareGuest v-else :busy="busy" @leave="leaveSession" />
      </div>
    </template>
  </UModal>

  <UDrawer
    v-else
    :open="overlayOpen"
    :title="dialogTitle"
    :description="dialogSubtitle"
    :dismissible="!busy"
    :ui="{ content: 'max-h-[92dvh]', body: 'bench-scrollbar overflow-y-auto p-4' }"
    @update:open="updateOpen"
  >
    <template #body>
      <div data-testid="share-dialog" class="space-y-5">
        <UAlert v-if="peerStore.error" role="alert" color="error" variant="subtle" icon="i-lucide-triangle-alert" :description="errorMessage" />
        <PeerShareIdle
          v-if="!peerStore.isActive"
          v-model:idle-mode="idleMode"
          v-model:join-session-id="joinSessionId"
          v-model:display-name="displayName"
          v-model:remember-name="rememberName"
          :busy="busy"
          :prefilled-from-link="prefilledFromLink"
          @create="createSession"
          @join="joinSession"
        />
        <PeerShareHost
          v-else-if="peerStore.role === 'host'"
          :busy="busy"
          :native-share-available="nativeShareAvailable"
          @end="endSession"
        />
        <PeerShareGuest v-else :busy="busy" @leave="leaveSession" />
      </div>
    </template>
  </UDrawer>
</template>
