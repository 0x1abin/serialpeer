import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { WebLinksAddon } from '@xterm/addon-web-links'
import type { ITerminalOptions, ITheme } from '@xterm/xterm'

interface TerminalConfig extends ITerminalOptions {
  scrollback?: number
  fontSize?: number
  fontFamily?: string
}

const defaultConfig: TerminalConfig = {
  fontSize: 14,
  fontFamily: '"IBM Plex Mono", "SFMono-Regular", Consolas, monospace',
  cursorBlink: true,
  scrollback: 100000,
  convertEol: true,
  fastScrollSensitivity: 10,
  minimumContrastRatio: 4.5,
}

function readTerminalTheme(): ITheme {
  const styles = getComputedStyle(document.documentElement)
  const color = (name: string) => styles.getPropertyValue(name).trim()

  return {
    background: color('--console-bg'),
    foreground: color('--console-text'),
    cursor: color('--console-cursor'),
    cursorAccent: color('--console-cursor-accent'),
    selectionBackground: color('--console-selection'),
    selectionForeground: color('--console-selection-foreground'),
    selectionInactiveBackground: color('--console-selection-inactive'),
    black: color('--console-ansi-black'),
    red: color('--console-ansi-red'),
    green: color('--console-ansi-green'),
    yellow: color('--console-ansi-yellow'),
    blue: color('--console-ansi-blue'),
    magenta: color('--console-ansi-magenta'),
    cyan: color('--console-ansi-cyan'),
    white: color('--console-ansi-white'),
    brightBlack: color('--console-ansi-bright-black'),
    brightRed: color('--console-ansi-bright-red'),
    brightGreen: color('--console-ansi-bright-green'),
    brightYellow: color('--console-ansi-bright-yellow'),
    brightBlue: color('--console-ansi-bright-blue'),
    brightMagenta: color('--console-ansi-bright-magenta'),
    brightCyan: color('--console-ansi-bright-cyan'),
    brightWhite: color('--console-ansi-bright-white'),
  }
}

export function useTerminal(config: Partial<TerminalConfig> = {}) {
  const colorMode = useColorMode()
  const terminal = ref<Terminal | null>(null)
  const fitAddon = ref<FitAddon | null>(null)
  const { theme: configuredTheme, ...configuredOptions } = config

  const resolveTheme = (): ITheme => ({
    ...readTerminalTheme(),
    ...configuredTheme,
  })

  const initTerminal = (container: HTMLElement) => {
    const terminalConfig = {
      ...defaultConfig,
      cursorBlink: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      ...configuredOptions,
      theme: resolveTheme(),
    }

    terminal.value = new Terminal(terminalConfig)
    fitAddon.value = new FitAddon()

    terminal.value.loadAddon(fitAddon.value)
    terminal.value.loadAddon(new WebLinksAddon())

    terminal.value.open(container)
    fitAddon.value.fit()
  }

  const write = (data: string) => {
    terminal.value?.write(data)
  }

  const clear = () => {
    terminal.value?.clear()
  }

  const handleResize = () => {
    fitAddon.value?.fit()
  }

  const dispose = () => {
    terminal.value?.dispose()
  }

  watch(
    () => colorMode.value,
    async () => {
      await nextTick()
      if (terminal.value) {
        terminal.value.options.theme = resolveTheme()
      }
    },
  )

  return {
    terminal,
    fitAddon,
    initTerminal,
    write,
    clear,
    handleResize,
    dispose,
  }
}
