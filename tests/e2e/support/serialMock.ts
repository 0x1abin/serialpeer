import type { Page } from '@playwright/test'

declare global {
  interface Window {
    __serialMock: {
      inject(text: string): void
      writtenText(): string
      resetWrites(): void
    }
  }
}

/**
 * Install a small Web Serial implementation before Nuxt evaluates feature
 * support. The host page still exercises SerialPeer's normal connect, read and
 * write paths; tests only use `__serialMock` to act like the attached device.
 */
export async function installSerialMock(page: Page) {
  await page.addInitScript(() => {
    const encoder = new TextEncoder()
    const decoder = new TextDecoder()
    let readController: ReadableStreamDefaultController<Uint8Array> | null = null
    let writes: Uint8Array[] = []

    const port = {
      readable: new ReadableStream<Uint8Array>({
        start(controller) {
          readController = controller
        },
      }),
      writable: new WritableStream<Uint8Array>({
        write(chunk) {
          writes.push(Uint8Array.from(chunk))
        },
      }),
      async open() {},
      async close() {
        try {
          readController?.close()
        } catch {
          // The application may already have cancelled the readable stream.
        }
      },
      getInfo() {
        return { usbVendorId: 0x1209, usbProductId: 0x0001 }
      },
    }

    Object.defineProperty(navigator, 'serial', {
      configurable: true,
      value: {
        async requestPort() {
          return port
        },
        async getPorts() {
          return [port]
        },
        addEventListener() {},
        removeEventListener() {},
      },
    })

    Object.defineProperty(window, '__serialMock', {
      configurable: true,
      value: {
        inject(text: string) {
          readController?.enqueue(encoder.encode(text))
        },
        writtenText() {
          return writes.map(chunk => decoder.decode(chunk)).join('')
        },
        resetWrites() {
          writes = []
        },
      },
    })
  })
}
