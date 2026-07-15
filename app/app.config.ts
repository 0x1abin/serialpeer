export default defineAppConfig({
  ui: {
    colors: {
      primary: 'blue',
      secondary: 'cyan',
      neutral: 'slate'
    },
    icons: {
      loading: 'i-lucide-loader-circle',
      menu: 'i-lucide-menu',
      close: 'i-lucide-x',
      check: 'i-lucide-check',
      error: 'i-lucide-circle-x',
      success: 'i-lucide-circle-check',
      warning: 'i-lucide-triangle-alert'
    },
    button: {
      slots: {
        base: 'font-semibold leading-5 tracking-normal'
      }
    },
    card: {
      slots: {
        root: 'shadow-none',
        header: 'px-3 py-2.5 sm:px-3 sm:py-2.5',
        body: 'p-3 sm:p-3',
        footer: 'px-3 py-2.5 sm:px-3 sm:py-2.5'
      }
    },
    modal: {
      slots: {
        content: 'ring-1 ring-default shadow-xl',
        header: 'px-4 py-3 sm:px-4 sm:py-3',
        body: 'p-4 sm:p-4',
        footer: 'px-4 py-3 sm:px-4 sm:py-3'
      }
    },
    drawer: {
      slots: {
        content: 'ring-1 ring-default'
      }
    }
  }
})
