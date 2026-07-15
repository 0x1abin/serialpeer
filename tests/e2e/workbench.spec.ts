import { expect, test } from '@playwright/test'
import { installSerialMock } from './support/serialMock'

test('keeps the console visible in the desktop workbench', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'Serial Peer' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Serial Monitor' })).toBeVisible()
  await expect(page.getByTestId('serial-message')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Connection Settings' })).toBeVisible()
  expect(await page.locator('html').evaluate(element => getComputedStyle(element).fontSize)).toBe('16px')

  const connectBackground = await page.getByTestId('serial-connect').evaluate(element => getComputedStyle(element).backgroundColor)
  expect(connectBackground).not.toBe('transparent')
  expect(connectBackground).not.toBe('rgba(0, 0, 0, 0)')

  await page.getByTestId('share-session-button').click()
  await expect(page.getByRole('dialog', { name: 'Share a serial session' })).toBeVisible()
  await expect(page.getByTestId('share-dialog')).toBeVisible()
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Collapse sidebar' }).click()
  await expect(page.getByRole('button', { name: 'Device' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Serial Monitor' })).toBeVisible()
})

test('keeps terminal output while light, dark, and maximized themes change', async ({ page }) => {
  const consoleErrors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })

  await page.addInitScript(() => localStorage.setItem('nuxt-color-mode', 'light'))
  await installSerialMock(page)
  await page.goto('/')

  const html = page.locator('html')
  const terminalSurface = page.getByTestId('terminal-surface')
  const terminalViewport = page.locator('.xterm-viewport')
  const monitorPanel = page.getByTestId('serial-monitor-panel')
  const terminalRows = page.locator('.xterm-rows')

  await expect(html).toHaveClass(/light/)
  await expect(terminalSurface).toBeVisible()
  expect(await terminalSurface.evaluate(element => getComputedStyle(element).backgroundColor)).toBe('rgb(248, 250, 252)')
  expect(await terminalViewport.evaluate(element => getComputedStyle(element).backgroundColor)).toBe('rgb(248, 250, 252)')
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#f5f7fa')

  await page.getByTestId('serial-connect').click()
  await expect(page.getByTestId('serial-connect')).toContainText('Disconnect')
  await page.evaluate(() => window.__serialMock.inject('theme-buffer-marker\r\n'))
  await expect(terminalRows).toContainText('theme-buffer-marker')

  await page.getByTestId('serial-monitor-maximize').click()
  await expect(monitorPanel).toHaveAttribute('data-maximized', 'true')
  expect(await monitorPanel.evaluate(element => getComputedStyle(element).backgroundColor)).toBe('rgb(255, 255, 255)')
  expect(await page.getByTestId('serial-monitor-backdrop').evaluate(element => getComputedStyle(element).backgroundColor)).toBe('rgba(15, 23, 42, 0.3)')
  expect(await monitorPanel.getByRole('heading', { name: 'Serial Monitor' }).evaluate(element => getComputedStyle(element).color)).toBe('rgb(17, 28, 40)')
  await page.keyboard.press('Escape')
  await expect(monitorPanel).toHaveAttribute('data-maximized', 'false')

  await page.getByTestId('appearance-button').click()
  await page.getByTestId('color-mode-select').click()
  await page.getByRole('option', { name: 'Dark' }).click()

  await expect(html).toHaveClass(/dark/)
  expect(await terminalSurface.evaluate(element => getComputedStyle(element).backgroundColor)).toBe('rgb(7, 16, 24)')
  expect(await terminalViewport.evaluate(element => getComputedStyle(element).backgroundColor)).toBe('rgb(7, 16, 24)')
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#08111b')
  await expect(terminalRows).toContainText('theme-buffer-marker')
  await page.getByTestId('appearance-button').click()
  await expect(page.getByTestId('color-mode-select')).toBeHidden()

  await page.getByTestId('serial-monitor-maximize').click()
  await expect(monitorPanel).toHaveAttribute('data-maximized', 'true')
  expect(await monitorPanel.evaluate(element => getComputedStyle(element).backgroundColor)).toBe('rgb(17, 31, 44)')
  expect(await page.getByTestId('serial-monitor-backdrop').evaluate(element => getComputedStyle(element).backgroundColor)).toBe('rgba(2, 6, 23, 0.72)')
  expect(await monitorPanel.getByRole('heading', { name: 'Serial Monitor' }).evaluate(element => getComputedStyle(element).color)).toBe('rgb(242, 247, 251)')
  await page.keyboard.press('Escape')

  await expect(monitorPanel).toHaveAttribute('data-maximized', 'false')
  await expect(terminalRows).toContainText('theme-buffer-marker')
  expect(consoleErrors).toEqual([])
})

test('resolves the system theme for the application and terminal together', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('nuxt-color-mode', 'system'))
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')

  const html = page.locator('html')
  const terminalViewport = page.locator('.xterm-viewport')

  await expect(html).toHaveClass(/light/)
  expect(await terminalViewport.evaluate(element => getComputedStyle(element).backgroundColor)).toBe('rgb(248, 250, 252)')

  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(html).toHaveClass(/dark/)
  await expect.poll(() => terminalViewport.evaluate(element => getComputedStyle(element).backgroundColor)).toBe('rgb(7, 16, 24)')
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#08111b')
})

test('keeps compact bench tools readable at the 320px minimum width', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/')

  await expect(page.getByRole('region', { name: 'Serial Monitor' })).toBeVisible()
  await expect(page.getByTestId('serial-message')).toBeVisible()
  await page.getByTestId('open-tools-button').click()

  const drawer = page.getByRole('dialog', { name: 'Bench tools' })
  await expect(drawer).toBeVisible()
  await expect(drawer.getByRole('heading', { name: 'Connection Settings' })).toBeVisible()

  const commandsTab = drawer.getByRole('tab', { name: 'Commands' })
  await expect(commandsTab).toBeVisible()
  expect(await commandsTab.evaluate((element) => {
    const label = element.querySelector('span')
    if (!label) return false
    const tabBounds = element.getBoundingClientRect()
    const labelBounds = label.getBoundingClientRect()
    return labelBounds.left >= tabBounds.left && labelBounds.right <= tabBounds.right
  })).toBe(true)

  await commandsTab.click()
  await expect(drawer.getByRole('heading', { name: 'Quick Commands' })).toBeVisible()
  await expect(drawer.getByRole('heading', { name: 'Timed Commands' })).toBeVisible()

  await drawer.getByRole('tab', { name: 'Logs' }).click()
  await expect(drawer.getByRole('heading', { name: 'Log Records' })).toBeVisible()

  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('uses readable CJK typography and visible primary actions', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'zh-CN', viewport: { width: 390, height: 844 } })
  const page = await context.newPage()

  try {
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('lang', /zh/i)
    expect(await page.locator('html').evaluate(element => getComputedStyle(element).fontSize)).toBe('16px')
    await page.getByTestId('open-tools-button').click()

    const connectButton = page.getByTestId('serial-connect')
    await expect(connectButton).toBeVisible()
    const styles = await connectButton.evaluate((element) => {
      const style = getComputedStyle(element)
      return { backgroundColor: style.backgroundColor, letterSpacing: style.letterSpacing }
    })
    expect(styles.backgroundColor).not.toBe('transparent')
    expect(styles.backgroundColor).not.toBe('rgba(0, 0, 0, 0)')
    expect(styles.letterSpacing).toBe('normal')
  } finally {
    await context.close()
  }
})

test('keeps an active disconnected session usable on a short mobile screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await installSerialMock(page)
  await page.goto('/')

  await page.getByTestId('open-tools-button').click()
  const toolsDrawer = page.getByRole('dialog', { name: 'Bench tools' })
  await expect(toolsDrawer).toBeVisible()
  await page.getByTestId('serial-connect').click()
  await expect(page.getByTestId('serial-connect')).toContainText('Disconnect')
  await page.keyboard.press('Escape')
  await expect(toolsDrawer).toBeHidden()

  await page.getByTestId('share-session-button').click()
  await page.getByTestId('create-session-button').click()
  await expect(page.getByTestId('session-status')).toHaveAttribute('data-status', 'waiting')
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('share-dialog')).toBeHidden()

  await page.getByTestId('open-tools-button').click()
  await expect(toolsDrawer).toBeVisible()
  await page.getByTestId('serial-connect').click()
  await expect(page.getByTestId('serial-connect')).toContainText('Connect')
  await page.keyboard.press('Escape')
  await expect(toolsDrawer).toBeHidden()

  await expect(page.getByTestId('session-status')).toBeVisible()
  await expect(page.getByTestId('serial-message')).toBeVisible()
  await expect(page.getByText('Connect a serial device before sending.').last()).toBeVisible()

  const inputBounds = await page.getByTestId('serial-message').boundingBox()
  expect(inputBounds).not.toBeNull()
  expect(inputBounds!.y + inputBounds!.height).toBeLessThanOrEqual(568)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})
