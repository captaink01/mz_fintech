import { test, expect } from '@playwright/test';
import { env } from 'node:process';
test('demo account, re-login, transfer, receipt and history', async ({ page }, info) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  async function snapshot(name) {
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      .toBe(true);
    if (env.SCREENSHOTS)
      await page.screenshot({
        path: env.SCREENSHOTS + '/' + info.project.name + '-' + name + '.png',
        animations: 'disabled',
        fullPage: true,
      });
  }
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/login/);
  await snapshot('login');
  await page.getByText('Create a demo account').click();
  const email = await page.getByLabel('Demo email').inputValue();
  await page.getByLabel('Password', { exact: true }).fill('Demo-only-4235');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByRole('button', { name: 'Verify demo BVN' }).click();
  await expect(page.getByText(/Verified with a generated/)).toBeVisible();
  await page.getByText('Log out').click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('Demo-only-4235');
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('₦15,000.00', { exact: true })).toBeVisible();
  await page.getByText('Send money').click();
  await page.getByLabel('Recipient account number').fill('9999999999');
  await page.getByRole('button', { name: 'Verify' }).click();
  await expect(page.getByText('Amina Demo')).toBeVisible();
  await page.getByLabel('Amount').fill('1250.25');
  await page.getByLabel('Narration (optional)').fill('Dinner');
  await snapshot('transfer');
  await page.getByRole('button', { name: /Review/ }).click();
  await page.getByText('Confirm transfer').click();
  await expect(page.getByText('Transfer successful')).toBeVisible();
  await expect(page.getByText('₦13,749.75')).toBeVisible();
  await snapshot('receipt');
  await page.getByText('View history').click();
  await page.getByLabel('Filter by status').selectOption('SUCCESS');
  await page.getByRole('button', { name: /Amina Demo/ }).click();
  await expect(page.getByText('Dinner')).toBeVisible();
  await snapshot('history');
  await page.getByRole('link', { name: 'Home' }).click();
  await page.reload();
  await expect(page.getByText('Available balance')).toBeVisible();
  await expect(page.getByText('₦13,749.75')).toBeVisible();
  await expect(page.getByText('To Amina Demo')).toBeVisible();
  await snapshot('dashboard');
  expect(errors).toEqual([]);
});

test('guided tour works without a session or API', async ({ page }) => {
  const requests = [];
  page.on('request', (req) => {
    if (req.url().includes('/api/')) requests.push(req.url());
  });
  await page.goto('/tour');
  for (const action of ['Verify recipient', 'Read receipt', 'Trace payment']) {
    const button = page.getByRole('button', { name: action });
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await page.locator('main img[width="375"]').evaluate((img) => img.decode());
  }
  expect(requests).toEqual([]);
});
