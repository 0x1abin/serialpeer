<script setup lang="ts">
const store = useSerialStore()
const peerStore = usePeerSessionStore()
const { t } = useI18n()
const toast = useToast()
const message = ref('')
const format = ref<'ASCII' | 'HEX'>('ASCII')
const autoNewline = ref(false)
const isSending = ref(false)
const formatItems = ['ASCII', 'HEX']

const disabledReason = computed(() => {
  if (store.canSend) return ''
  if (peerStore.role === 'guest') {
    if (!peerStore.remoteSerialConnected) return t('serialSender.remoteOffline')
    return t('serialSender.readOnly')
  }
  return t('serialSender.notConnected')
})

async function handleSend() {
  if (!store.canSend || !message.value || isSending.value) return
  let data = message.value
  if (autoNewline.value && format.value === 'ASCII') data += '\r\n'

  isSending.value = true
  try {
    await store.sendData(data, format.value)
    message.value = ''
  } catch {
    toast.add({
      title: t('serialSender.sendFailed'),
      description: t('serialSender.sendFailedHint'),
      color: 'error',
      icon: 'i-lucide-circle-alert'
    })
  } finally {
    isSending.value = false
  }
}

watch(format, (nextFormat) => {
  message.value = nextFormat === 'HEX'
    ? formatHexInput(message.value)
    : message.value.replace(/\s/g, '')
})

watch(message, (value) => {
  if (format.value !== 'HEX') return
  const formatted = formatHexInput(value)
  if (formatted !== value) message.value = formatted
})
</script>

<template>
  <section class="shrink-0 border-t border-default bg-muted/74 px-2.5 py-2.5 sm:px-3">
    <div class="flex items-center justify-between gap-3">
      <div>
        <p class="bench-eyebrow">Command dock / TX</p>
        <h2 class="mt-1 text-sm font-semibold text-highlighted">{{ $t('serialSender.title') }}</h2>
      </div>
      <p v-if="disabledReason" class="hidden max-w-sm text-right text-xs text-muted md:block">{{ disabledReason }}</p>
    </div>

    <div class="mt-2 grid gap-2 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
      <UTextarea
        v-model="message"
        data-testid="serial-message"
        autoresize
        :rows="1"
        :maxrows="3"
        variant="outline"
        class="w-full"
        :placeholder="$t('serialSender.placeholder')"
        :disabled="!store.canSend"
        @keydown.meta.enter.prevent="handleSend"
        @keydown.ctrl.enter.prevent="handleSend"
      />

      <div class="flex flex-wrap items-center gap-2">
        <USelect v-model="format" :items="formatItems" class="w-20" aria-label="Format" />
        <USwitch v-model="autoNewline" :label="$t('serialSender.autoNewline')" />
        <UButton
          data-testid="serial-send"
          class="ml-auto min-w-20 justify-center"
          icon="i-lucide-send"
          :label="$t('serialSender.send')"
          :loading="isSending"
          :disabled="!store.canSend || !message"
          @click="handleSend"
        />
      </div>
    </div>

    <p v-if="disabledReason" class="mt-2 text-xs text-muted md:hidden">{{ disabledReason }}</p>
  </section>
</template>
