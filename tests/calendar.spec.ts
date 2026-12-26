import { expect, test, type Page } from '@playwright/test';
import ICAL from 'ical.js';

test.use({ timezoneId: 'America/Los_Angeles' });

async function review(page: Page) {
  await page.clock.setFixedTime(new Date('2027-03-24T01:00:00Z'));
  await page.goto('/');
  await page.getByRole('button', { name: 'Add bill' }).click();
  const image = await page.evaluate(() => document.createElement('canvas').toDataURL().split(',')[1]);
  await page.getByLabel('Choose a screenshot or photo').setInputFiles({
    name: 'fictional.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64'),
  });
  await page.getByRole('button', { name: 'Enter details manually' }).click();
  await page.locator('#shop').fill('Paper Comet Goods');
  await page.locator('#purchase-date').fill('2027-03-15');
}

async function saveAndOpen(page: Page) {
  await page.getByRole('button', { name: 'Save bill' }).click();
  await page.getByRole('button', { name: 'View bill from Paper Comet Goods' }).click();
}

test('shows local dates, suppresses pending return alerts and recalculates from actual delivery', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => true });
    Object.defineProperty(navigator, 'share', { value: async () => {} });
  });
  await review(page);
  await page.locator('#return-type').selectOption('delivery');
  await page.locator('#return-days').fill('7');
  await page.locator('#warranty-type').selectOption('duration');
  await page.locator('#warranty-length').fill('1');
  await page.locator('#warranty-unit').selectOption('years');
  await expect(page.locator('#return-preview')).toHaveText('Waiting for delivery');
  await expect(page.locator('#warranty-preview')).toHaveText('Warranty ends · Mar 15, 2028');
  await saveAndOpen(page);
  await expect(page.getByRole('button', { name: 'Add return to calendar' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add warranty to calendar' })).toBeVisible();
  await page.getByRole('button', { name: 'Mark as delivered' }).click();
  await expect(page.locator('#delivery-date')).toHaveValue('2027-03-23');
  await expect(page.locator('#return-preview')).toHaveText('Last return date · Mar 30, 2027');
  await saveAndOpen(page);
  await expect(page.getByText('3 days before · Mar 27, 2027')).toBeVisible();
  await expect(page.getByText('1 day before · Mar 29, 2027')).toBeVisible();
  await page.getByRole('button', { name: 'Add return to calendar' }).click();
  await expect(page.getByText('Event shared.')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'View bill from Paper Comet Goods' }).click();
  await page.getByRole('button', { name: 'Edit bill' }).click();
  await page.locator('#delivery-date').fill('2027-03-22');
  await expect(page.locator('#return-preview')).toHaveText('Last return date · Mar 29, 2027');
  await expect(page.locator('#calendar-warning')).toContainText('Update the old event.');
  await saveAndOpen(page);
  await expect(page.locator('#deadlines .calendar-warning')).toContainText('return deadline changed');
});

test('sends the selected event in one browser call and checks the actual calendar bytes', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: (data: ShareData) => data.files?.[0]?.type === 'text/calendar' });
    Object.defineProperty(navigator, 'share', { value: async (data: ShareData) => {
      const file = data.files![0];
      const calls = JSON.parse(sessionStorage.getItem('calendarCalls') ?? '[]');
      calls.push(await file.text());
      sessionStorage.setItem('calendarCalls', JSON.stringify(calls));
    } });
  });
  await review(page);
  await page.locator('#return-type').selectOption('months');
  await page.locator('#return-months').fill('1');
  await page.locator('#warranty-type').selectOption('date');
  await page.locator('#warranty-date').fill('2028-03-15');
  await expect(page.locator('#return-preview')).toHaveText('Last return date · Apr 15, 2027');
  await saveAndOpen(page);
  await page.getByRole('button', { name: 'Add warranty to calendar' }).click();
  await expect(page.getByText('Event shared.')).toBeVisible();
  const calls = await page.evaluate(() => JSON.parse(sessionStorage.getItem('calendarCalls')!));
  expect(calls).toHaveLength(1);
  const event = new ICAL.Component(ICAL.parse(calls[0])).getFirstSubcomponent('vevent')!;
  expect(event.getFirstPropertyValue('summary')).toBe('Warranty deadline');
  expect(event.getFirstPropertyValue('dtstart')?.toString()).toBe('2028-03-15');
  expect(event.getAllSubcomponents('valarm').map(alarm => alarm.getFirstPropertyValue('trigger')?.toString()))
    .toEqual(['-P3D', '-P1D']);
  expect(calls[0]).not.toContain('Paper Comet Goods');
});

test('shows elapsed alerts, handles cancellation and hides actions for expired deadlines', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => true });
    Object.defineProperty(navigator, 'share', { value: async () => { throw new DOMException('Canceled', 'AbortError'); } });
  });
  await review(page);
  await page.locator('#return-type').selectOption('date');
  await page.locator('#return-date').fill('2027-03-25');
  await page.locator('#warranty-type').selectOption('date');
  await page.locator('#warranty-date').fill('2027-03-22');
  await saveAndOpen(page);
  await expect(page.getByText('3 days before · Alert time passed')).toBeVisible();
  await expect(page.getByText('1 day before · Mar 24, 2027')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add warranty to calendar' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Add return to calendar' }).click();
  await expect(page.getByText('Sharing canceled.')).toBeVisible();
  await page.getByRole('button', { name: 'Edit bill' }).click();
  await page.locator('#return-date').fill('2027-03-23');
  await expect(page.locator('#calendar-warning')).toBeEmpty();
  await saveAndOpen(page);
  await expect(page.locator('#deadlines')).toContainText('Due today');
});

test('explains unsupported calendar sharing without downloading a file', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => false });
  });
  const downloads: string[] = [];
  page.on('download', file => downloads.push(file.suggestedFilename()));
  await review(page);
  await page.locator('#return-type').selectOption('days');
  await page.locator('#return-days').fill('15');
  await saveAndOpen(page);
  await expect(page.locator('#deadlines')).toContainText('This browser can’t share calendar events.');
  await expect(page.getByRole('button', { name: 'Add return to calendar' })).toHaveCount(0);
  expect(downloads).toEqual([]);
});

test('reports a blocked share even when the browser advertises support', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => true });
    Object.defineProperty(navigator, 'share', { value: async () => {
      throw new DOMException('Permission denied', 'NotAllowedError');
    } });
  });
  await review(page);
  await page.locator('#return-type').selectOption('days');
  await page.locator('#return-days').fill('15');
  await saveAndOpen(page);
  await page.getByRole('button', { name: 'Add return to calendar' }).click();
  await expect(page.locator('#deadlines')).toContainText('The browser blocked calendar sharing.');
  await expect(page.getByRole('button', { name: 'Add return to calendar' })).toBeEnabled();
});

test('uses a separate Google calendar after one-time setup and keeps bill data out of its link', async ({ page }) => {
  const testId = 'fictional-bill-2027@group.calendar.google.com';
  await review(page);
  await page.locator('#return-type').selectOption('days');
  await page.locator('#return-days').fill('15');
  await page.locator('#warranty-type').selectOption('date');
  await page.locator('#warranty-date').fill('2027-12-31');
  await saveAndOpen(page);
  await page.getByText('Google Calendar setup', { exact: true }).click();
  await page.getByLabel('Calendar ID').fill('invalid');
  await page.getByRole('button', { name: 'Use this calendar' }).click();
  await expect(page.locator('.calendar-setup .error')).toContainText('separate Google calendar');
  await page.getByLabel('Calendar ID').fill(testId);
  await page.getByRole('button', { name: 'Use this calendar' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'View bill from Paper Comet Goods' }).click();

  const link = page.getByRole('link', { name: 'Add return to Google Calendar' });
  const url = new URL((await link.getAttribute('href'))!);
  expect(url.origin).toBe('https://calendar.google.com');
  expect(url.pathname).toBe('/calendar/u/0/r/eventedit');
  expect(Object.fromEntries(url.searchParams)).toEqual({
    action: 'TEMPLATE', text: 'Return deadline', dates: '20270330/20270331', src: testId,
  });
  const warranty = new URL((await page.getByRole('link', { name: 'Add warranty to Google Calendar' }).getAttribute('href'))!);
  expect(warranty.searchParams.get('text')).toBe('Warranty deadline');
  expect(warranty.searchParams.get('dates')).toBe('20271231/20280101');
  await page.getByText('Google Calendar setup', { exact: true }).click();
  await page.getByRole('button', { name: 'Forget calendar' }).click();
  await expect(link).toHaveCount(0);
  await page.reload();
  await page.getByRole('button', { name: 'View bill from Paper Comet Goods' }).click();
  await expect(link).toHaveCount(0);
});
