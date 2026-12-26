import { expect, test, type Page } from '@playwright/test';
import { createServer } from 'vite';

const shop = 'Fern Kite Outfitters';

async function billPhoto(page: Page, lines: string[]) {
  const image = await page.evaluate(lines => {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 440;
    const context = canvas.getContext('2d')!;
    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = 'black';
    context.font = '48px Arial';
    lines.forEach((line, index) => context.fillText(line, 60, 90 + index * 86));
    return canvas.toDataURL().split(',')[1];
  }, lines);
  return { name: 'fictional.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64') };
}

async function addBill(page: Page, lines: string[] = []) {
  await page.getByRole('button', { name: 'Add bill' }).click();
  await page.getByLabel('Choose a screenshot or photo').setInputFiles(await billPhoto(page, lines));
  await expect(page.getByRole('heading', { name: 'Review bill' })).toBeVisible();
}

async function save(page: Page) {
  await page.getByRole('button', { name: 'Save bill' }).click();
  await expect(page.getByText('Bill saved.')).toBeVisible();
}

async function manualBill(page: Page, name = shop) {
  await addBill(page);
  await page.getByRole('button', { name: 'Enter details manually' }).click();
  await page.getByLabel('Shop', { exact: true }).fill(name);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('No bills yet.')).toBeVisible();
});

test('reads a PNG using the relative OCR asset URLs served by Vite in development', async ({ page }) => {
  test.setTimeout(60000);
  const server = await createServer({
    logLevel: 'error',
    server: { host: '127.0.0.1', port: 0, hmr: false },
  });
  try {
    await server.listen();
    await page.goto(server.resolvedUrls!.local[0]);
    await addBill(page, [shop, 'Tax Invoice DATE: 22-12-2026', 'Total 600.00 30.00 630.00', 'TOTAL INVOICE VALUE: 630.00']);
    await expect(page.locator('#reading-status')).toHaveText('Check the details against your bill.', { timeout: 25000 });
    await expect(page.locator('#purchase-date')).toHaveValue('2026-12-22');
    await expect(page.locator('#amount')).toHaveValue('630.00');
    await expect(page.locator('#return-type')).toHaveValue('unknown');
  } finally {
    await server.close();
  }
});

test('reads a fictional image on-device and keeps the printed period ahead of a saved suggestion', async ({ page }) => {
  test.setTimeout(60000);
  await manualBill(page);
  await page.locator('#return-type').selectOption('months');
  await page.locator('#return-months').fill('1');
  await save(page);

  const outgoing: string[] = [];
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.protocol !== 'blob:' && (url.origin !== 'http://127.0.0.1:4173' || request.method() !== 'GET'
        || request.postData() || url.href.includes('Fern') || url.href.includes('1290'))) {
      outgoing.push(url.href);
    }
  });
  await addBill(page, [shop, 'Date: 15 Mar 2027', 'Total: INR 1290.00', 'Return within 14 days']);
  await expect(page.locator('#reading-status')).toHaveText('Check the details against your bill.', { timeout: 25000 });
  await expect(page.locator('#shop')).toHaveValue(shop);
  await expect(page.locator('#purchase-date')).toHaveValue('2027-03-15');
  await expect(page.locator('#amount')).toHaveValue('1290.00');
  await expect(page.locator('#currency')).toHaveValue('INR');
  await expect(page.locator('#return-days')).toHaveValue('14');
  await expect(page.locator('#suggestion')).toBeHidden();
  await save(page);
  expect(outgoing).toEqual([]);
});

test('keeps user changes when OCR fails and lets the user save manually', async ({ page }) => {
  await page.route('**/*traineddata*.gz*', route => route.abort());
  await addBill(page, [shop]);
  await page.locator('#shop').fill('Paper Comet Goods');
  await expect(page.locator('#reading-status')).toContainText('The bill reader couldn’t start or finish.');
  await expect(page.locator('#shop')).toHaveValue('Paper Comet Goods');
  await save(page);
});

test('preserves fields edited while the worker is loading and leaves ambiguous dates blank', async ({ page }) => {
  test.setTimeout(60000);
  const release = Promise.withResolvers<void>();
  await page.route('**/*traineddata*.gz*', async route => {
    await release.promise;
    await route.continue();
  });
  await addBill(page, [shop, 'Date: 03/04/2027', 'Total: INR 1290.00', 'Return within 14 days']);
  await page.locator('#shop').fill('Paper Comet Goods');
  await page.locator('#return-type').selectOption('months');
  await page.locator('#return-months').fill('1');
  release.resolve();
  await expect(page.locator('#reading-status')).toHaveText('Check the purchase date on your bill.', { timeout: 25000 });
  await expect(page.locator('#purchase-date')).toHaveValue('');
  await expect(page.locator('#amount')).toHaveValue('1290.00');
  await expect(page.locator('#shop')).toHaveValue('Paper Comet Goods');
  await expect(page.locator('#return-type')).toHaveValue('months');
  await expect(page.locator('#return-months')).toHaveValue('1');
});

test('keeps the review form usable for an unreadable photo', async ({ page }) => {
  await addBill(page);
  await expect(page.locator('#reading-status')).toContainText('couldn’t be read', { timeout: 25000 });
  await expect(page.locator('#return-type')).toHaveValue('unknown');
  await page.locator('#shop').fill(shop);
  await save(page);
});

test('requires confirmation of a remembered period and clears it when the shop changes', async ({ page }) => {
  await manualBill(page);
  await page.locator('#return-type').selectOption('months');
  await page.locator('#return-months').fill('1');
  await save(page);
  await page.reload();
  await manualBill(page, ' FERN   kite Outfitters ');
  const suggestion = page.locator('#suggestion');
  await expect(suggestion).toHaveText('Use saved policy · 1 month from purchase');
  await expect(page.locator('#return-type')).toHaveValue('unknown');
  await suggestion.click();
  await expect(page.locator('#return-months')).toHaveValue('1');
  await page.locator('#shop').fill('Paper Comet Goods');
  await expect(suggestion).toBeHidden();
  await expect(page.locator('#return-type')).toHaveValue('unknown');
  await save(page);
  await page.getByRole('button', { name: 'View bill from ' + shop }).click();
  await expect(page.getByText('1 month from purchase', { exact: true })).toBeVisible();
});

test('records actual delivery, corrects it, and remembers only the delivery rule', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-03-25T12:00:00Z'));
  await manualBill(page);
  await page.locator('#purchase-date').fill('2027-03-15');
  await page.locator('#return-type').selectOption('delivery');
  await page.locator('#return-days').fill('7');
  await save(page);
  await page.reload();
  await expect(page.getByText('Waiting for delivery')).toBeVisible();
  const view = page.getByRole('button', { name: 'View bill from ' + shop });
  await view.click();
  await page.getByRole('button', { name: 'Mark as delivered' }).click();
  const delivery = page.getByLabel('Actual delivery date');
  await expect(delivery).toBeFocused();
  await expect(delivery).toHaveValue('2027-03-25');
  await delivery.fill('2027-03-26');
  await page.getByRole('button', { name: 'Save bill' }).click();
  await expect(delivery).toBeFocused();
  await delivery.fill('2027-03-14');
  await page.getByRole('button', { name: 'Save bill' }).click();
  await expect(delivery).toBeFocused();
  await delivery.fill('2027-03-23');
  await save(page);
  await page.reload();
  await view.click();
  await expect(page.getByText('Mar 23, 2027')).toBeVisible();
  await page.getByRole('button', { name: 'Edit bill' }).click();
  await delivery.fill('2027-03-22');
  await save(page);
  await expect(view).toHaveCount(1);
  await view.click();
  await expect(page.getByText('Mar 22, 2027')).toBeVisible();
  await page.getByRole('button', { name: 'Back to bills' }).click();
  await manualBill(page);
  await page.getByRole('button', { name: 'Use saved policy · 7 days from delivery' }).click();
  await expect(delivery).toHaveValue('');
});

test('upgrades a Milestone 1 record and preserves the original during canceled and failed edits', async ({ page }) => {
  const image = await billPhoto(page, [shop]);
  await page.evaluate(async ({ bytes, shop }) => {
    const request = indexedDB.deleteDatabase('billreminder');
    await new Promise<void>(resolve => { request.onsuccess = () => resolve(); });
    const open = indexedDB.open('billreminder', 1);
    open.onupgradeneeded = () => {
      const store = open.result.createObjectStore('bills', { keyPath: 'id' });
      store.put({
        id: 'old-bill', savedAt: 1, shop, purchaseDate: '2027-03-15',
        amount: '1290.00', currency: 'INR', returnPolicy: { kind: 'days', days: 14 },
        warranty: { kind: 'duration', length: 1, unit: 'years' },
        image: new Blob([new Uint8Array(bytes)], { type: 'image/png' }),
      });
    };
    await new Promise<void>(resolve => { open.onsuccess = () => resolve(); });
    open.result.close();
  }, { bytes: Array.from(image.buffer), shop });
  await page.reload();
  const view = page.getByRole('button', { name: 'View bill from ' + shop });
  const edit = page.getByRole('button', { name: 'Edit bill' });
  await view.click();
  await edit.click();
  await expect(page.locator('#return-days')).toHaveValue('14');
  await expect(page.locator('#warranty-unit')).toHaveValue('years');
  await page.locator('#amount').fill('5');
  await page.getByRole('button', { name: 'Back to bills' }).click();
  await view.click();
  await edit.click();
  await expect(page.locator('#amount')).toHaveValue('1290.00');
  await page.locator('#amount').fill('1250');
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      const request = original.apply(this, args);
      IDBObjectStore.prototype.put = original;
      this.transaction.abort();
      return request;
    };
  });
  await page.getByRole('button', { name: 'Save bill' }).click();
  await expect(page.locator('#save-error')).toContainText('Your draft is still here.');
  await expect(page.locator('#amount')).toHaveValue('1250');
  await save(page);
  await page.reload();
  await expect(view).toHaveCount(1);
  await view.click();
  await expect(page.getByText('INR 1250', { exact: true })).toBeVisible();
  const bytes = await page.locator('#saved-image').evaluate(async (image: HTMLImageElement) =>
    Array.from(new Uint8Array(await (await fetch(image.src)).arrayBuffer())));
  expect(Buffer.from(bytes)).toEqual(image.buffer);
  const keys = await page.evaluate(async () => {
    const open = indexedDB.open('billreminder');
    await new Promise<void>(resolve => { open.onsuccess = () => resolve(); });
    const request = open.result.transaction('bills').objectStore('bills').getAllKeys();
    await new Promise<void>(resolve => { request.onsuccess = () => resolve(); });
    open.result.close();
    return request.result;
  });
  expect(keys).toEqual(['old-bill']);
});
