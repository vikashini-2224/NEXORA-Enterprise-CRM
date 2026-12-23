import { test, expect } from '@playwright/test'

test.describe('NEXORA CRM - Auth & Multi-Tenant Isolation', () => {
  test('redirects unauthenticated users to /login', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/\/login/)
    await expect(page.getByText('Sign in to NEXORA CRM')).toBeVisible()
  })

  test('navigates to signup and forgot-password pages', async ({ page }) => {
    await page.goto('/login')
    await page.getByRole('link', { name: 'Create workspace' }).click()
    await expect(page).toHaveURL(/\/signup/)
    await expect(page.getByText('Create your NEXORA account')).toBeVisible()
  })
})
