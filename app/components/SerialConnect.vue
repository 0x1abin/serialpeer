<script setup lang="ts">
const store = useSerialStore()
const { t } = useI18n()

const baudRates = [4800, 9600, 19200, 38400, 57600, 115200, 230400, 460800]
const defaultBaudRate = 115200
const selectedBaudRate = ref<number | 'custom'>(defaultBaudRate)
const customBaudRate = ref(defaultBaudRate)
const savedSettings = loadJSON<Record<string, unknown>>('serialSettings', {})

const baudItems = computed(() => [
  ...baudRates.map(rate => ({ label: String(rate), value: rate })),
  { label: t('serialConnect.customBaudRate'), value: 'custom' }
])
const dataBitsItems = [
  { label: '7', value: 7 },
  { label: '8', value: 8 }
]
const stopBitsItems = [
  { label: '1', value: 1 },
  { label: '2', value: 2 }
]
const parityItems = computed(() => [
  { label: t('serialConnect.parityOptions.none'), value: 'none' },
  { label: t('serialConnect.parityOptions.even'), value: 'even' },
  { label: t('serialConnect.parityOptions.odd'), value: 'odd' }
])

const isBusy = computed(() => ['connecting', 'disconnecting'].includes(store.connectionStatus))
const statusColor = computed(() => store.isConnected ? 'success' : isBusy.value ? 'warning' : 'neutral')

onMounted(() => {
  const savedBaudRate = typeof savedSettings.baudRate === 'number' ? savedSettings.baudRate : defaultBaudRate
  const isCustom = !baudRates.includes(savedBaudRate)
  selectedBaudRate.value = isCustom ? 'custom' : savedBaudRate
  customBaudRate.value = isCustom ? savedBaudRate : defaultBaudRate
  store.config.baudRate = savedBaudRate
  if (savedSettings.dataBits === 7 || savedSettings.dataBits === 8) store.config.dataBits = savedSettings.dataBits
  if (savedSettings.stopBits === 1 || savedSettings.stopBits === 2) store.config.stopBits = savedSettings.stopBits
  if (savedSettings.parity === 'none' || savedSettings.parity === 'even' || savedSettings.parity === 'odd') {
    store.config.parity = savedSettings.parity
  }
})

watch(
  () => store.config,
  settings => localStorage.setItem('serialSettings', JSON.stringify(settings)),
  { deep: true }
)

watch(selectedBaudRate, (value) => {
  store.config.baudRate = value === 'custom' ? customBaudRate.value : value
})

watch(customBaudRate, (value) => {
  if (selectedBaudRate.value === 'custom' && Number.isInteger(value) && value > 0) store.config.baudRate = value
})

function setBaudRate(value: string | number) {
  selectedBaudRate.value = value === 'custom' ? 'custom' : Number(value)
}

function setDataBits(value: string | number) {
  const parsed = Number(value)
  if (parsed === 7 || parsed === 8) store.config.dataBits = parsed
}

function setStopBits(value: string | number) {
  const parsed = Number(value)
  if (parsed === 1 || parsed === 2) store.config.stopBits = parsed
}

function setParity(value: string | number) {
  if (value === 'none' || value === 'even' || value === 'odd') store.config.parity = value
}

async function handleConnection() {
  if (isBusy.value) return
  if (store.isConnected) await store.disconnect()
  else await store.connect()
}
</script>

<template>
  <UCard class="instrument-panel overflow-hidden" :ui="{ header: 'px-3 py-2.5 sm:px-3 sm:py-2.5', body: 'space-y-2.5 p-3 sm:p-3' }">
    <template #header>
      <div class="flex items-center justify-between gap-3">
        <div>
          <p class="bench-eyebrow">USB / Serial</p>
          <h3 class="mt-1 text-sm font-semibold text-highlighted">{{ $t('serialConnect.title') }}</h3>
        </div>
        <UBadge :color="statusColor" variant="subtle" size="sm" class="font-mono uppercase">
          {{ $t(`serialConnect.status.${store.connectionStatus}`) }}
        </UBadge>
      </div>
    </template>

    <UFormField :label="$t('serialConnect.baudRate')" name="baudRate">
      <USelect
        class="w-full"
        :model-value="selectedBaudRate"
        :items="baudItems"
        value-key="value"
        :disabled="store.isConnected || isBusy"
        @update:model-value="setBaudRate"
      />
    </UFormField>

    <UFormField
      v-if="selectedBaudRate === 'custom'"
      :label="$t('serialConnect.customBaudRate')"
      name="customBaudRate"
      :error="customBaudRate > 0 && Number.isInteger(customBaudRate) ? undefined : $t('serialConnect.errors.invalidBaudRate')"
    >
      <UInputNumber v-model="customBaudRate" class="w-full" :min="1" :step="1" :disabled="store.isConnected || isBusy" />
    </UFormField>

    <div class="grid grid-cols-2 gap-2.5">
      <UFormField :label="$t('serialConnect.dataBits')" name="dataBits">
        <USelect
          class="w-full"
          :model-value="store.config.dataBits"
          :items="dataBitsItems"
          value-key="value"
          :disabled="store.isConnected || isBusy"
          @update:model-value="setDataBits"
        />
      </UFormField>
      <UFormField :label="$t('serialConnect.stopBits')" name="stopBits">
        <USelect
          class="w-full"
          :model-value="store.config.stopBits"
          :items="stopBitsItems"
          value-key="value"
          :disabled="store.isConnected || isBusy"
          @update:model-value="setStopBits"
        />
      </UFormField>
    </div>

    <UFormField :label="$t('serialConnect.parity')" name="parity">
      <USelect
        class="w-full"
        :model-value="store.config.parity"
        :items="parityItems"
        value-key="value"
        :disabled="store.isConnected || isBusy"
        @update:model-value="setParity"
      />
    </UFormField>

    <UButton
      data-testid="serial-connect"
      block
      :color="store.isConnected ? 'error' : 'primary'"
      :variant="store.isConnected ? 'soft' : 'solid'"
      :icon="store.isConnected ? 'i-lucide-unplug' : 'i-lucide-plug-zap'"
      :label="$t(store.isConnected ? 'serialConnect.disconnect' : 'serialConnect.connect')"
      :loading="isBusy"
      :disabled="selectedBaudRate === 'custom' && (!Number.isInteger(customBaudRate) || customBaudRate <= 0)"
      @click="handleConnection"
    />

    <UAlert
      v-if="store.error"
      role="alert"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      :description="$t(store.error)"
    />
  </UCard>
</template>
