import { expect, test } from '@playwright/test'

test.describe('portfolio', () => {
  test('homepage loads and shows the key content', async ({ page }) => {
    const response = await page.goto('/')
    expect(response?.status()).toBe(200)

    await expect(page).toHaveTitle(/DURRAB/)
    await expect(page.getByRole('heading', { level: 1, name: 'Muhammad Durrab Rehan' })).toBeVisible()
    await expect(page.getByRole('link', { name: "Let's talk" })).toBeVisible()
    await expect(page.locator('#contact')).toBeVisible()
  })

  test('journal index lists entries and opens an article', async ({ page }) => {
    const response = await page.goto('/blog')
    expect(response?.status()).toBe(200)

    await expect(page.getByRole('heading', { level: 1 })).toContainText('Notes on craft')

    const entries = page.getByRole('link').filter({ has: page.getByRole('heading', { level: 2 }) })
    await expect(entries.first()).toBeVisible()
    const entryTitle = (await entries.first().getByRole('heading', { level: 2 }).innerText()).trim()
    await entries.first().click()

    await expect(page).toHaveURL(/\/blog\/[a-z0-9-]+$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(entryTitle)
  })

  test('article page renders its own title and content', async ({ page }) => {
    const response = await page.goto('/blog/building-scalable-apis')
    expect(response?.status()).toBe(200)

    await expect(page).toHaveTitle('Building APIs that actually scale — DURRAB. Journal')
    await expect(page.getByRole('heading', { level: 1, name: 'Building APIs that actually scale' })).toBeVisible()
    await expect(page.locator('.article-body p').first()).toBeVisible()
  })

  test('unknown blog slug keeps the 404 response, URL and noindex metadata', async ({ page }) => {
    const response = await page.goto('/blog/this-article-does-not-exist')
    expect(response?.status()).toBe(404)

    await expect(page).toHaveURL(/\/blog\/this-article-does-not-exist$/)
    await expect(page.getByRole('heading', { level: 1, name: '404' })).toBeVisible()
    await expect(page.getByText('This page could not be found.')).toBeVisible()
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0)
    await expect(page.locator('script[data-site-jsonld]')).toHaveCount(0)
    await expect(page.locator('input[aria-label="Search journal entries"]')).toHaveCount(0)
  })

  test('mobile navigation opens, closes with Escape and restores focus', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')

    const toggle = page.getByRole('button', { name: 'Open menu' })
    await toggle.click()

    const menu = page.getByRole('navigation', { name: 'Mobile navigation' })
    await expect(menu).toBeVisible()
    await expect(page.getByRole('button', { name: 'Close menu' })).toHaveAttribute('aria-expanded', 'true')

    await page.keyboard.press('Escape')

    await expect(menu).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Open menu' })).toBeFocused()
  })

  test('mobile navigation moves focus to the destination section', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')

    await page.getByRole('button', { name: 'Open menu' }).click()
    await page
      .getByRole('navigation', { name: 'Mobile navigation' })
      .getByRole('link', { name: 'About' })
      .click()

    await expect(page).toHaveURL(/#about$/)
    await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toHaveCount(0)
    await expect(page.locator('#about')).toBeFocused()
  })
})
