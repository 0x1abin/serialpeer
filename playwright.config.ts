import { defineConfig, devices } from '@playwright/test'

const host = '127.0.0.1'
const appPort = 3000
const peerPort = 9000
const baseURL = `http://${host}:${appPort}`

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  reporter: process.env.CI ? [['line'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  webServer: [
    {
      command: `npx --no-install peerjs --host ${host} --port ${peerPort} --path /peerjs --key peerjs`,
      url: `http://${host}:${peerPort}/peerjs/peerjs/id`,
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
    {
      command: `npm run dev -- --host ${host} --port ${appPort}`,
      url: baseURL,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        ...process.env,
        NUXT_PUBLIC_PEER_HOST: host,
        NUXT_PUBLIC_PEER_PORT: String(peerPort),
        NUXT_PUBLIC_PEER_PATH: '/peerjs',
        NUXT_PUBLIC_PEER_SECURE: 'false',
        PWA_DEV_DISABLED: 'true',
      },
    },
  ],
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        locale: 'en-US',
        launchOptions: {
          // Two isolated browser contexts run on the same machine in this
          // suite. Exposing host candidates makes their local P2P path
          // deterministic instead of depending on mDNS/NAT hairpin support.
          args: ['--disable-features=WebRtcHideLocalIpsWithMdns'],
        },
      },
    },
  ],
})
