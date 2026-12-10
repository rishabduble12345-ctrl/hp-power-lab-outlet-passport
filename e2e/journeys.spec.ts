import { test, expect, type Page } from '@playwright/test';
import { STRONG_WORDS } from '../src/lib/claims';

const demo = async (page: Page, role: string) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: /Try the demo/ }).click();
  await page.getByTestId(`demo-${role}`).click();
  await page.waitForURL((u) => u.pathname !== '/');
};

test('1. scan QR and read proof', async ({ page }) => {
  await page.goto('/scan');
  await page.getByTestId('sim-scan').click();
  await page.waitForURL(/\/o\/[A-Z]+-\d+/);
  await expect(page.getByText('What has been checked')).toBeVisible();
  await expect(page.getByText(/checked \d+ \w{3}, /).first()).toBeVisible();
  await expect(page.getByText(/Today.s prices/)).toBeVisible();
  const body = await page.locator('body').innerText();
  expect(body).not.toMatch(new RegExp(STRONG_WORDS.slice(1).join('|'), 'i'));
  await expect(page.getByTestId('upload-bill')).toBeVisible();
});

test('2. sign up with OTP, upload a bill, earn and redeem', async ({ page }) => {
  const phone = '98' + String(Date.now()).slice(-8);
  await page.goto('/login');
  await page.getByTestId('phone').fill(phone);
  await page.getByTestId('agree').check(); await page.getByTestId('adult').check();
  await page.getByTestId('send-code').click();
  await page.getByTestId('demo-otp').click();
  await page.getByTestId('verify').click();
  await page.waitForURL('**/passport');
  await expect(page.getByTestId('balance')).toHaveText('50');
  await page.goto('/bill?outlet=KOL-01');
  await page.getByTestId('sample-1').click();
  await expect(page.getByTestId('read-billNo')).toBeVisible({ timeout: 20000 });
  await expect(page.getByTestId('confirm-bill')).toBeVisible({ timeout: 20000 });
  await page.getByTestId('confirm-bill').click();
  await expect(page.getByTestId('bill-accepted')).toBeVisible({ timeout: 20000 });
  await expect(page.getByText(/Bill saved\. Pump \d was last/)).toBeVisible();
  // duplicate sample is rejected with a plain reason
  await page.goto('/bill?outlet=KOL-01');
  await page.getByTestId('sample-4').click();
  await page.getByTestId('confirm-bill').click({ timeout: 20000 });
  await expect(page.getByTestId('bill-rejected')).toBeVisible({ timeout: 20000 });
  await expect(page.getByText(/already saved/).first()).toBeVisible();
  // earn more (confirm amenities is covered elsewhere) then redeem with demo customer's points
  await page.goto('/passport');
  await expect(page.getByTestId('balance')).toHaveText('70');
  await page.goto('/rewards');
  await expect(page.getByTestId('redeem-v_14')).toHaveText('Redeem');
  await page.getByTestId('redeem-v_14').click();
  await expect(page.getByTestId('voucher-code')).toContainText('SAMPLE-');
});

test('3. dealer daily close in under 60 seconds', async ({ page }) => {
  await demo(page, 'dealer');
  await page.goto('/dealer/close');
  await page.getByTestId('plus5-1').click(); await page.getByTestId('plus1-2').click();
  for (const t of ['P1', 'D1']) await page.getByTestId(`water-${t}`).click();
  const t0 = Date.now();
  await page.getByTestId('submit-close').click();
  await expect(page.getByTestId('close-done')).toBeVisible();
  await expect(page.getByText(/Closed in \d+ s/)).toBeVisible();
  expect(Date.now() - t0).toBeLessThan(60_000);
});

test('4. officer works an alert to closure', async ({ page }) => {
  await demo(page, 'officer');
  await page.goto('/watchtower');
  await expect(page.getByTestId('alert').first()).toBeVisible();
  await expect(page.getByText('Internal').first()).toBeVisible();
  await page.getByTestId('accept-alert').first().click();
  await page.getByTestId('assign-visit').first().click();
  await page.goto('/watchtower/visits');
  const visit = page.getByTestId('visit').first();
  await expect(visit).toBeVisible();
  for (const input of await visit.locator('[data-testid^="finding-"]').all()) await input.fill('4');
  await visit.getByTestId('record-outcome').click();
  await visit.getByTestId('close-visit').click();
  await expect(page.getByText('Visit closed').first()).toBeVisible();
});
