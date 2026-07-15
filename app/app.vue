<script setup lang="ts">
import { en, zh_cn } from '@nuxt/ui/locale'

const { locale } = useI18n()
const colorMode = useColorMode()
const uiLocale = computed(() => locale.value === 'zh' ? zh_cn : en)
const themeColor = computed(() => colorMode.value === 'dark' ? '#08111b' : '#f5f7fa')

useHead(() => ({
  htmlAttrs: {
    lang: locale.value === 'zh' ? 'zh-CN' : 'en-US',
    dir: 'ltr',
  },
  meta: [
    { name: 'theme-color', content: themeColor.value },
  ],
}))
</script>

<template>
  <UApp :locale="uiLocale">
    <NuxtPwaManifest />
    <NuxtLoadingIndicator color="var(--ui-primary)" />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>
