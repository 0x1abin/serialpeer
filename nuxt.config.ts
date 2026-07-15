import { defineNuxtConfig } from 'nuxt/config'
import pkg from './package.json'

export default defineNuxtConfig({
  ssr: false,
  modules: [
    '@nuxt/ui',
    '@pinia/nuxt',
    '@vite-pwa/nuxt',
    '@nuxtjs/i18n'
  ],

  css: ['~/assets/css/main.css'],

  ui: {
    theme: {
      transitions: true,
      defaultVariants: {
        color: 'primary',
        size: 'md'
      }
    }
  },

  colorMode: {
    classSuffix: '',
    fallback: 'light',
    preference: 'system',
    storageKey: 'nuxt-color-mode'
  },

  icon: {
    clientBundle: {
      scan: true
    }
  },

  app: {
    head: {
      title: 'SerialPeer',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'description', content: 'SerialPeer - Modern Web Serial Debug Tool with P2P Sharing' },
        { name: 'theme-color', content: '#f5f7fa' }
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/logo.svg' }
      ]
    }
  },

  compatibilityDate: '2024-12-30',

  build: {
    transpile: ['idb']
  },

  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      name: 'SerialPeer',
      short_name: 'SerialPeer',
      description: 'SerialPeer - Modern Web Serial Debug Tool with P2P Sharing',
      theme_color: '#f5f7fa',
      background_color: '#f5f7fa',
      icons: [
        {
          src: '/pwa-192x192.png',
          sizes: '192x192',
          type: 'image/png'
        },
        {
          src: '/pwa-512x512.png',
          sizes: '512x512',
          type: 'image/png'
        },
        {
          src: '/pwa-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any maskable'
        }
      ]
    },
    workbox: {
      globPatterns: ['**/*.{js,css,html,png,svg,ico}']
    },
    client: {
      installPrompt: true,
      periodicSyncForUpdates: 3600
    },
    devOptions: {
      enabled: process.env.PWA_DEV_DISABLED !== 'true',
      suppressWarnings: true,
      navigateFallback: '/',
      type: 'module'
    }
  },

  vite: {
    optimizeDeps: {
      include: ['workbox-window']
    },
    define: {
      'import.meta.env.VITE_APP_VERSION': JSON.stringify(pkg.version)
    }
  },

  i18n: {
    langDir: 'locales',
    strategy: 'no_prefix',
    locales: [
      {
        code: 'en',
        file: 'en.json',
        name: 'English',
        language: 'en-US'
      },
      {
        code: 'zh',
        file: 'zh.json',
        name: '中文',
        language: 'zh-CN'
      },
    ],
    defaultLocale: 'en',
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: 'i18n_redirected',
      redirectOn: 'root',
      fallbackLocale: 'en'
    }
  },

  runtimeConfig: {
    public: {
      peer: {
        // Leave host empty to use the public PeerJS Cloud signalling service.
        // Every value can be overridden with NUXT_PUBLIC_PEER_* variables.
        host: '',
        port: 443,
        path: '/',
        secure: true,
        iceServersJson: ''
      }
    }
  },

  typescript: {
    tsConfig: {
      compilerOptions: {
        types: ['w3c-web-serial']
      }
    },
    nodeTsConfig: {
      compilerOptions: {
        types: ['@vite-pwa/nuxt']
      }
    }
  }
})
