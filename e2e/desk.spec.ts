import { expect, test, type Page } from '@playwright/test';

async function setup(page: Page) {
  await page.goto('/');
  await page.getByLabel('Gym name').fill('Iron Paradise');
  await page.getByLabel('Gym WhatsApp number').fill('98765 43210');
  await page.getByLabel('UPI ID (optional)').fill('ironparadise@okaxis');
  await page.getByLabel('Monthly price').fill('1500');
  await page.getByLabel('Quarterly price').fill('4000');
  await page.getByLabel('Half-yearly price').fill('7000');
  await page.getByLabel('Yearly price', { exact: true }).fill('12000');
  await page.getByRole('button', { name: 'Start using REPFORM Desk' }).click();
  await expect(page.getByRole('heading', { name: 'Iron Paradise' })).toBeVisible();
}

async function addMember(page: Page, name: string, phone: string, opts: { start?: string; paid?: string } = {}) {
  await page.goto('/members/new');
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Mobile (WhatsApp)').fill(phone);
  if (opts.start) await page.getByLabel('Start date').fill(opts.start);
  if (opts.paid != null) await page.getByLabel('Paid now (₹)').fill(opts.paid);
  await page.getByRole('button', { name: 'Add member' }).click();
  await expect(page.getByRole('dialog')).toContainText(`${name} added`);
  await page.getByRole('button', { name: 'Close' }).click();
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daysAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };

test('setup validates input', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start using REPFORM Desk' }).click();
  await expect(page.getByRole('alert')).toContainText('gym name');
  await page.getByLabel('Gym name').fill('X');
  await page.getByLabel('Gym WhatsApp number').fill('123');
  await page.getByRole('button', { name: 'Start using REPFORM Desk' }).click();
  await expect(page.getByRole('alert')).toContainText('10-digit');
});

test('member lifecycle: join with dues, collect, renew, check in, persist', async ({ page }) => {
  await setup(page);
  await addMember(page, 'Asha Verma', '9812345678', { paid: '1000' });
  await expect(page.getByText('₹500', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Collect', exact: true }).click();
  await expect(page.getByLabel('Amount received (₹)')).toHaveValue('500');
  await page.getByRole('button', { name: 'Save payment' }).click();
  const receipt = page.getByRole('link', { name: 'Send receipt' });
  await expect(receipt).toHaveAttribute('href', /wa\.me\/919812345678\?text=.*%E2%82%B9500/);
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByText('₹0', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Renew' }).click();
  await page.getByRole('button', { name: /Quarterly/ }).click();
  await page.getByRole('button', { name: /^Renew till/ }).click();
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByText(/^(119|120) days left$/)).toBeVisible();

  await page.goto('/checkin');
  await page.getByLabel('Find member to check in').fill('asha');
  await page.getByRole('button', { name: /Asha Verma/ }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Asha Verma' })).toContainText('Checked in');
  await page.getByLabel('Find member to check in').fill('9812');
  await page.getByRole('button', { name: /Asha Verma/ }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Asha Verma' })).toContainText('Already checked in today');

  await page.reload();
  await expect(page.getByText('Today (1)')).toBeVisible();
});

test('reminders: expiring and expired members with UPI pay link, then marked sent', async ({ page }) => {
  await setup(page);
  await addMember(page, 'Rohit Expiring', '9811111111', { start: daysAgo(27) });
  await addMember(page, 'Neha Lapsed', '9822222222', { start: daysAgo(40), paid: '0' });
  await page.goto('/reminders');
  await expect(page.getByText('Ends in 1–3 days (1)')).toBeVisible();
  await expect(page.getByText('Expired (last 30 days) (1)')).toBeVisible();
  const wa = page.getByRole('link', { name: 'WhatsApp' }).first();
  const href = await wa.getAttribute('href');
  expect(href).toContain('wa.me/91981111111');
  const text = decodeURIComponent(href!.split('text=')[1]);
  expect(text).toContain('Rohit');
  const pay = text.match(/https?:\/\/\S+\/pay\?\S+/)?.[0];
  expect(pay).toBeTruthy();
  await page.getByRole('button', { name: 'Mark Rohit Expiring done without sending' }).click();
  await expect(page.getByText('Ends in 1–3 days (1)')).toHaveCount(0);

  // The pay page works for anyone, with no gym data on their device.
  const member = await page.context().browser()!.newPage();
  await member.goto(pay!.replace(/^https?:\/\/[^/]+/, 'http://localhost:4173'));
  await expect(member.getByRole('heading', { name: 'Iron Paradise' })).toBeVisible();
  await expect(member.getByRole('link', { name: 'Pay with UPI app' })).toHaveAttribute('href', /^upi:\/\/pay\?pa=ironparadise%40okaxis/);
  await member.close();
});

test('enquiry converts to member; backup downloads; reports export', async ({ page }) => {
  await setup(page);
  await page.goto('/leads');
  await page.getByRole('button', { name: 'Add' }).click();
  await page.getByLabel('Name').fill('Karan Lead');
  await page.getByLabel('Mobile').fill('9833333333');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('button', { name: /Karan Lead/ }).click();
  await page.getByRole('link', { name: 'Convert to member' }).click();
  await expect(page.getByLabel('Full name')).toHaveValue('Karan Lead');
  await page.getByRole('button', { name: 'Add member' }).click();
  await expect(page.getByRole('dialog')).toContainText('Karan Lead added');

  await page.goto('/settings');
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download backup' }).click();
  expect((await dl).suggestedFilename()).toMatch(/^gym-backup-\d{4}-\d{2}-\d{2}\.json$/);
  await page.goto('/reports');
  const csv = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Payments' }).click();
  expect((await csv).suggestedFilename()).toMatch(/^payments-.*\.csv$/);
});

test('download page and no horizontal overflow', async ({ page }) => {
  await page.goto('/download');
  await expect(page.getByRole('heading', { name: /Stop losing renewals/ })).toBeVisible();
  await expect(page.getByAltText(/QR code linking to/)).toBeVisible();
  await setup(page);
  await addMember(page, 'A Very Long Member Name Indeed For Layout', '9844444444', { paid: '0' });
  for (const w of [320, 390, 1280]) {
    await page.setViewportSize({ width: w, height: 800 });
    for (const path of ['/', '/members', '/checkin', '/reminders', '/reports', '/settings', '/download']) {
      await page.goto(path);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(over, `${path} at ${w}px`).toBeLessThanOrEqual(1);
    }
  }
});
