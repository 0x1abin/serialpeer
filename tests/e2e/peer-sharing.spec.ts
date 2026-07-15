import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { installSerialMock } from './support/serialMock'

async function openPage(context: BrowserContext, withSerial = false) {
  const page = await context.newPage()
  if (withSerial) await installSerialMock(page)
  await page.goto('/')
  return page
}

async function connectHostSerial(page: Page) {
  await page.getByRole('button', { name: 'Connect', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Disconnect', exact: true })).toBeVisible()
}

test('shares a serial session, grants control, and ends it cleanly', async ({ browser }) => {
  const hostContext = await browser.newContext({ locale: 'en-US' })
  const guestContext = await browser.newContext({ locale: 'en-US' })

  try {
    const host = await openPage(hostContext, true)
    await connectHostSerial(host)

    await host.getByTestId('share-session-button').click()
    await host.getByTestId('create-session-button').click()

    const shareLinkInput = host.getByTestId('share-link')
    await expect(shareLinkInput).toHaveValue(/\?session=/)
    const shareLink = await shareLinkInput.inputValue()
    const sessionIdElement = host.getByTestId('session-id')
    await expect(sessionIdElement).not.toHaveText('')
    const sessionId = await sessionIdElement.textContent()
    expect(shareLink).toContain('?session=')
    expect(sessionId?.trim()).toBeTruthy()

    // Opening an invitation only prefills the session. Joining remains an
    // explicit user action so an untrusted link cannot connect automatically.
    const guest = await openPage(guestContext)
    await guest.goto(shareLink)
    await expect(guest.getByTestId('join-session-button')).toBeVisible()
    await expect(guest.getByTestId('join-session-id')).toHaveValue(sessionId!.trim())
    await guest.getByTestId('display-name-input').fill('Guest E2E')
    await expect(guest.getByTestId('session-status')).toHaveCount(0)

    await guest.getByTestId('join-session-button').click()
    await expect(guest.getByTestId('session-status')).toHaveAttribute('data-status', 'connected')

    // Guests start read-only. Data produced by the attached device is still
    // streamed through the normal terminal path.
    const guestSender = guest.getByTestId('serial-message')
    await expect(guestSender).toBeDisabled()
    await host.evaluate(() => window.__serialMock.inject('device:ready\r\n'))
    await expect(guest.locator('.xterm-rows')).toContainText('device:ready')

    await guest.getByTestId('session-status').getByTestId('request-control-button').click()
    await host.getByTestId('grant-control-button').first().click()
    await expect(guestSender).toBeEnabled()

    await guestSender.fill('AT+PING')
    await guest.getByTestId('serial-send').click()
    await expect.poll(() => host.evaluate(() => window.__serialMock.writtenText()))
      .toContain('AT+PING')

    await host.getByTestId('end-session-button').click()
    const endConfirmation = host.getByRole('dialog', { name: 'End the sharing session?' })
    await expect(endConfirmation).toBeVisible()
    await endConfirmation.getByTestId('confirm-destructive-action').click()
    await expect(guest.getByTestId('session-status')).toHaveCount(0)
    await expect(guest.getByTestId('peer-notice')).toContainText('host ended')
    await expect(guestSender).toBeDisabled()
  } finally {
    await guestContext.close()
    await hostContext.close()
  }
})

test('keeps the sixth guest out of a five-person session', async ({ browser }) => {
  const hostContext = await browser.newContext({ locale: 'en-US' })
  const guestContexts: BrowserContext[] = []

  try {
    const host = await openPage(hostContext, true)
    await connectHostSerial(host)
    await host.getByTestId('share-session-button').click()
    await host.getByTestId('create-session-button').click()
    const shareLinkInput = host.getByTestId('share-link')
    await expect(shareLinkInput).toHaveValue(/\?session=/)
    const shareLink = await shareLinkInput.inputValue()

    for (let index = 0; index < 5; index += 1) {
      const context = await browser.newContext({ locale: 'en-US' })
      guestContexts.push(context)
      const guest = await context.newPage()
      await guest.goto(shareLink)
      await guest.getByTestId('display-name-input').fill(`Guest ${index + 1}`)
      await guest.getByTestId('join-session-button').click()
      await expect(guest.getByTestId('session-status')).toHaveAttribute('data-status', 'connected')
    }

    const rejectedContext = await browser.newContext({ locale: 'en-US' })
    guestContexts.push(rejectedContext)
    const rejectedGuest = await rejectedContext.newPage()
    await rejectedGuest.goto(shareLink)
    await rejectedGuest.getByTestId('display-name-input').fill('Guest 6')
    await rejectedGuest.getByTestId('join-session-button').click()

    await expect(rejectedGuest.getByTestId('share-dialog')).toBeVisible()
    await expect(rejectedGuest.getByRole('alert')).toContainText('five-guest limit')
    await expect(rejectedGuest.getByTestId('session-status')).toHaveCount(0)
    await expect(host.getByTestId('participant-row')).toHaveCount(5)
  } finally {
    await Promise.all(guestContexts.map(context => context.close()))
    await hostContext.close()
  }
})
