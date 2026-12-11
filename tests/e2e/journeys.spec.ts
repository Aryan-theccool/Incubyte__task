import { test, expect, type Page } from '@playwright/test';

async function demoLogin(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in', exact: false }).first().click();
  await page.getByRole('button', { name: 'Explore with the demo account' }).click();
  await expect(page.getByRole('button', { name: 'Book a spot' }).first()).toBeVisible();
}

test('registration, booking two tickets, persistence on reload and cancellation', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in', exact: false }).first().click();
  await page.getByRole('button', { name: 'Create an account', exact: true }).click();
  await page.getByLabel('Your name').fill('Browser Tester');
  await page.getByLabel('Email address').fill(`browser-${Date.now()}@example.com`);
  await page.getByLabel('Password', { exact: true }).fill('BrowserTestPassword!');
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await page.getByRole('button', { name: 'Book a spot' }).first().click();
  await page.getByRole('button', { name: 'Add one ticket' }).click();
  await page.getByRole('button', { name: 'Confirm my tickets' }).click();
  await expect(
    page.getByRole('heading', { name: 'You’re going. Make a night of it.' }),
  ).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/booking-confirmation.png' });
  await page.getByRole('button', { name: 'Go to my bookings' }).click();
  await expect(page.getByText('2 tickets', { exact: false }).first()).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/my-bookings.png', fullPage: true });
  await page.reload();
  await page.getByRole('button', { name: 'My bookings', exact: true }).click();
  await expect(page.getByText('You’re on the list')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel booking', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Cancel booking', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Your calendar has room for a story.' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Cancelled', exact: true }).click();
  await expect(page.getByText('Cancelled', { exact: true }).last()).toBeVisible();
  expect(errors).toEqual([]);
});

test('category, text, price filters and sold-out state', async ({ page }) => {
  await demoLogin(page);
  await page.getByRole('button', { name: 'Sports', exact: true }).click();
  await expect(page.locator('.event-card')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Courtside: the city finals' })).toBeVisible();
  await page.getByRole('button', { name: 'All events', exact: true }).click();
  await page.getByLabel('Search events or venues').fill('sundown');
  await expect(page.locator('.event-card')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Sold out', exact: true })).toBeDisabled();
  await page.getByLabel('Search events or venues').fill('');
  await page.getByLabel('Search events or venues').fill('arijit');
  const suggestion = page.getByRole('option', { name: /Arijit Singh/ });
  await expect(suggestion).toBeVisible();
  await suggestion.click();
  await expect(page.locator('.event-card')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: /Arijit Singh/ })).toBeVisible();
  await page.getByLabel('Search events or venues').fill('');
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await page.getByLabel('Max price (₹)').fill('0');
  await expect(page.locator('.event-card')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Build something that matters' })).toBeVisible();
  await page.getByRole('button', { name: 'Reset all', exact: true }).click();
  await expect(page.locator('.event-card')).toHaveCount(9);
});

test('admin creates, edits, adds seats and deletes an event', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in', exact: false }).first().click();
  await page.getByLabel('Email address').fill('admin@encore.test');
  await page.getByLabel('Password', { exact: true }).fill('E2eAdminPassword!');
  await page.getByRole('dialog').getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: 'Event studio' }).click();
  await page.getByRole('button', { name: 'Create an event' }).click();
  const name = `A browser-tested evening ${Date.now()}`;
  await page.getByLabel('Event name').fill(name);
  await page.getByLabel('Event code').fill(`E2E-${Date.now()}`);
  await page.getByLabel('Venue & city').fill('Test Hall, Indore');
  await page
    .getByLabel('Date & time')
    .fill(new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 16));
  await page.getByLabel('Ticket price (₹)').fill('350.50');
  await page.getByLabel('Seats available').fill('10');
  await page.getByRole('button', { name: 'Publish event' }).click();
  let row = page.getByRole('row').filter({ hasText: name });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: `Edit ${name}` }).click();
  await page.getByLabel('Event name').fill(`${name} edited`);
  await page.getByRole('button', { name: 'Save changes' }).click();
  row = page.getByRole('row').filter({ hasText: `${name} edited` });
  await row.getByRole('button', { name: `Add seats to ${name} edited` }).click();
  await page.getByLabel('Seats to add').fill('5');
  await page.getByRole('dialog').getByRole('button', { name: 'Add seats', exact: true }).click();
  await expect(row.getByText('15', { exact: true })).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/admin-studio.png', fullPage: true });
  await row.getByRole('button', { name: `Delete ${name} edited` }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete event', exact: true }).click();
  await expect(row).toHaveCount(0);
});

test('mobile navigation, dialog keyboard dismissal and no horizontal overflow', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await demoLogin(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Book a spot' }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('button', { name: 'My bookings', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your plans look good.' })).toBeVisible();
});
