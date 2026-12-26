import { expect, test, type Page } from '@playwright/test';

const shop = 'Fern Kite Outfitters';

async function fictionalBill(page: Page, mimeType: 'image/png' | 'image/jpeg' | 'image/webp' = 'image/png') {
  const encoded = await page.evaluate(({ shop, mimeType }) => {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 200;
    const context = canvas.getContext('2d')!;
    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = 'black';
    context.font = '18px sans-serif';
    context.fillText(shop, 20, 45);
    context.fillText('15 Mar 2027', 20, 85);
    context.fillText('INR 1290.00', 20, 125);
    return canvas.toDataURL(mimeType).split(',')[1];
  }, { shop, mimeType });
  return {
    name: 'fictional-bill.' + mimeType.split('/')[1],
    mimeType,
    buffer: Buffer.from(encoded, 'base64'),
  };
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('No bills yet.')).toBeVisible();
  await page.getByRole('button', { name: 'Add bill' }).click();
});

test('reviews a bill and keeps its details and replacement image across a reload', async ({ page }) => {
  const posts: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' || !request.url().startsWith('http://127.0.0.1:4173/')) {
      posts.push(request.url());
    }
  });
  await page.getByLabel('Choose a screenshot or photo').setInputFiles(await fictionalBill(page));
  await expect(page.getByRole('heading', { name: 'Review bill' })).toBeFocused();
  const controls = page.locator('button:visible, input:visible, select:visible');
  const heights = await controls.evaluateAll((elements) =>
    elements.map((element) => element.getBoundingClientRect().height));
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(48);
  await page.getByLabel('Shop', { exact: true }).fill(shop);
  await page.getByLabel('Purchase date').fill('2027-03-15');
  await page.getByLabel('Amount', { exact: true }).fill('1290.00');
  await page.getByLabel('Currency code').fill('INR');

  const replacement = await fictionalBill(page, 'image/jpeg');
  const preview = page.getByAltText('Preview of the bill you selected');
  const originalUrl = await preview.getAttribute('src');
  await page.getByLabel('Replace photo').setInputFiles(replacement);
  await expect(preview).not.toHaveAttribute('src', originalUrl!);
  await expect(page.getByLabel('Shop', { exact: true })).toHaveValue(shop);
  await page.getByRole('button', { name: 'View full photo' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('button', { name: 'View full photo' })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  await page.getByLabel('How is the return policy stated?').selectOption('days');
  await page.getByLabel('Return period in days').fill('14');
  await page.getByLabel('How is the warranty stated?').selectOption('duration');
  await page.getByLabel('Warranty length').fill('1');
  await page.getByLabel('Warranty unit').selectOption('years');
  await page.getByRole('button', { name: 'Save bill' }).click();
  await expect(page.getByText('Bill saved.')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'View bill from ' + shop }).click();
  await expect(page.getByRole('heading', { name: shop })).toBeVisible();
  await expect(page.getByText('INR 1290.00', { exact: true })).toBeVisible();
  await expect(page.getByText('14 days from purchase')).toBeVisible();
  await expect(page.getByText('1 year from purchase')).toBeVisible();
  const saved = page.getByAltText('Saved bill photo');
  await expect(saved).toBeVisible();
  const bytes = await saved.evaluate(async (image: HTMLImageElement) => {
    const response = await fetch(image.src);
    return Array.from(new Uint8Array(await response.arrayBuffer()));
  });
  expect(Buffer.from(bytes)).toEqual(replacement.buffer);
  expect(posts.filter((url) => !url.startsWith('blob:'))).toEqual([]);
});

test('rejects unsupported and damaged files, and discards an unsaved review', async ({ page }) => {
  const input = page.getByLabel('Choose a screenshot or photo');
  await input.setInputFiles({ name: 'example.txt', mimeType: 'text/plain', buffer: Buffer.from('sample') });
  await expect(page.getByRole('alert')).toHaveText('Choose a JPEG, PNG or WebP image.');
  await input.setInputFiles({ name: 'example.png', mimeType: 'image/png', buffer: Buffer.from('sample') });
  await expect(page.getByRole('alert')).toContainText('This image could not be opened.');
  await input.setInputFiles(await fictionalBill(page, 'image/webp'));
  await page.getByLabel('Shop', { exact: true }).fill(shop);
  const preview = page.getByAltText('Preview of the bill you selected');
  const originalUrl = await preview.getAttribute('src');
  await page.getByLabel('Replace photo').setInputFiles({
    name: 'broken.jpeg', mimeType: 'image/jpeg', buffer: Buffer.from('broken'),
  });
  await expect(page.getByRole('alert')).toContainText('This image could not be opened.');
  await expect(preview).toHaveAttribute('src', originalUrl!);
  await page.getByRole('button', { name: 'Back to bills' }).click();
  await page.reload();
  await expect(page.getByText('No bills yet.')).toBeVisible();
});

test('leaves the draft available and retries an interrupted save', async ({ page }) => {
  await page.getByLabel('Choose a screenshot or photo').setInputFiles(await fictionalBill(page));
  await page.getByLabel('Shop', { exact: true }).fill(shop);
  await page.getByLabel('How is the return policy stated?').selectOption('days');
  await page.getByRole('button', { name: 'Save bill' }).click();
  await expect(page.getByLabel('Return period in days')).toBeFocused();
  await page.getByLabel('How is the return policy stated?').selectOption('unknown');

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
  await expect(page.getByRole('alert')).toContainText('Your draft is still here.');
  await expect(page.getByLabel('Shop', { exact: true })).toHaveValue(shop);
  await expect(page.getByAltText('Preview of the bill you selected')).toBeVisible();
  await page.getByRole('button', { name: 'Save bill' }).click();
  await expect(page.getByRole('button', { name: 'View bill from ' + shop })).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole('button', { name: 'View bill from ' + shop })).toHaveCount(1);
});

test('saves only the active policy fields and keeps unknown purchase details', async ({ page }) => {
  await page.getByLabel('Choose a screenshot or photo').setInputFiles(await fictionalBill(page));
  const policy = page.getByLabel('How is the return policy stated?');
  await policy.selectOption('days');
  await page.getByLabel('Return period in days').fill('14');
  await policy.selectOption('date');
  await page.getByLabel('Last return date').fill('2027-03-29');
  await page.getByLabel('How is the warranty stated?').selectOption('none');
  await page.getByRole('button', { name: 'Save bill' }).click();
  await page.getByRole('button', { name: 'View bill from Unknown shop' }).click();
  await expect(page.locator('#bill-details')).toBeVisible();
  await expect(page.locator('#bill-details dd')).toHaveText(['Unknown', 'Unknown', 'Mar 29, 2027', 'No warranty']);
});
