import './style.css';
import { describePeriod, readBillDetails, shopKey, shopPolicy, today, type Bill, type ShopPolicy } from './bills';
import { checkBillImage } from './images';
import { listBills, listPolicies, saveBill } from './storage';
import { createReader } from './reader';
import { deadlines, deadlineLabel } from './deadlines';
import { renderDeadlines, changedEvents } from './reminders';

function byId<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

const screens = ['library', 'upload', 'review', 'details'] as const;
type Screen = typeof screens[number];

const billList = byId<HTMLUListElement>('bill-list');
const libraryStatus = byId('library-status');
const form = byId<HTMLFormElement>('bill-form');
const imagePicker = byId<HTMLInputElement>('bill-image');
const replacementPicker = byId<HTMLInputElement>('replacement-image');
const reviewImage = byId<HTMLImageElement>('review-image');
const savedImage = byId<HTMLImageElement>('saved-image');
const fullImage = byId<HTMLImageElement>('full-image');
const viewer = byId<HTMLDialogElement>('photo-viewer');
const saveButton = byId<HTMLButtonElement>('save-bill');
const saveError = byId('save-error');
const returnType = byId<HTMLSelectElement>('return-type');
const warrantyType = byId<HTMLSelectElement>('warranty-type');

const shop = byId<HTMLInputElement>('shop');
const deliveryDate = byId<HTMLInputElement>('delivery-date');
const suggestion = byId<HTMLButtonElement>('suggestion');
const reader = createReader(form, updatePolicyFields);
let policies = new Map<string, ShopPolicy>();
let suggestedShop = '';
let editing: Bill | null = null;
let confirmingDelivery = false;
let selectedImage: Blob | null = null;
let reviewUrl: string | null = null;
let savedUrl: string | null = null;
let draftId: string | null = null;
let imageCheck = 0;
let saving = false;

function showScreen(screen: Screen): void {
  for (const name of screens) byId(name).hidden = name !== screen;
  byId(screen + '-heading').focus();
}

function setGroup(id: string, visible: boolean): void {
  const group = byId(id);
  group.hidden = !visible;
  for (const field of group.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select')) {
    field.disabled = !visible;
    field.required = visible;
  }
}

function updatePolicyFields(): void {
  setGroup('return-days-field', returnType.value === 'days' || returnType.value === 'delivery');
  setGroup('return-months-field', returnType.value === 'months');
  setGroup('delivery-field', returnType.value === 'delivery');
  deliveryDate.required = confirmingDelivery && returnType.value === 'delivery';
  deliveryDate.max = today();
  deliveryDate.min = byId<HTMLInputElement>('purchase-date').value;
  const policy = policies.get(shopKey(shop.value));
  suggestion.hidden = !policy || returnType.value !== 'unknown';
  suggestion.textContent = policy ? 'Use saved policy · ' + describePeriod(policy) : '';
  byId('policy-help').hidden = returnType.value !== 'unknown';
  setGroup('return-date-field', returnType.value === 'date');
  setGroup('warranty-duration-field', warrantyType.value === 'duration');
  setGroup('warranty-date-field', warrantyType.value === 'date');
  updatePreview();
}

function updatePreview(): void {
  const returnPreview = byId('return-preview');
  const warrantyPreview = byId('warranty-preview');
  const warning = byId('calendar-warning');
  warning.textContent = '';
  try {
    const details = readBillDetails(new FormData(form));
    const dates = deadlines(details);
    returnPreview.textContent = dates.return ? 'Last return date · ' + displayDate(dates.return)
      : details.returnPolicy.kind === 'delivery' ? 'Waiting for delivery' : 'Return date unknown';
    warrantyPreview.textContent = dates.warranty ? 'Warranty ends · ' + displayDate(dates.warranty)
      : details.warranty.kind === 'none' ? '' : 'Warranty date unknown';
    if (editing) warning.textContent = changedEvents(editing, dates);
  } catch {
    returnPreview.textContent = '';
    warrantyPreview.textContent = '';
  }
}

function clearDraft(): void {
  reader.stop();
  suggestedShop = '';
  confirmingDelivery = false;
  editing = null;
  imageCheck += 1;
  selectedImage = null;
  draftId = null;
  if (reviewUrl) URL.revokeObjectURL(reviewUrl);
  reviewUrl = null;
  reviewImage.removeAttribute('src');
  form.reset();
  imagePicker.value = '';
  replacementPicker.value = '';
  saveButton.disabled = false;
  byId('upload-error').textContent = '';
  byId('replacement-error').textContent = '';
  saveError.textContent = '';
  updatePolicyFields();
}

function displayDate(date: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(new Date(date + 'T00:00:00Z'));
}

function displayAmount(bill: Bill): string {
  if (bill.amount === null) return 'Unknown';
  return bill.currency ? bill.currency + ' ' + bill.amount : bill.amount;
}

function showBill(bill: Bill): void {
  byId('details-heading').textContent = bill.shop || 'Unknown shop';
  const returnPolicy = bill.returnPolicy;
  const warranty = bill.warranty;
  const unit = warranty.kind === 'duration' && warranty.length === 1 ? warranty.unit.slice(0, -1) : '';
  const period = shopPolicy(returnPolicy);
  const rows = [
    ['Purchase date', bill.purchaseDate ? displayDate(bill.purchaseDate) : 'Unknown'],
    ['Amount', displayAmount(bill)],
    ['Return policy', returnPolicy.kind === 'date' ? displayDate(returnPolicy.date)
      : period ? describePeriod(period) : 'Unknown'],
    ['Warranty', warranty.kind === 'date' ? displayDate(warranty.date)
      : warranty.kind === 'duration' ? warranty.length + ' ' + (unit || warranty.unit) + ' from purchase'
      : warranty.kind === 'none' ? 'No warranty' : 'Unknown'],
  ];
  if (returnPolicy.kind === 'delivery') {
    rows.push(['Delivery', returnPolicy.deliveryDate ? displayDate(returnPolicy.deliveryDate) : 'Waiting for delivery']);
  }
  byId('edit-bill').onclick = () => editBill(bill, false);
  const mark = byId<HTMLButtonElement>('mark-delivered');
  mark.hidden = returnPolicy.kind !== 'delivery' || !!returnPolicy.deliveryDate;
  mark.onclick = () => editBill(bill, true);
  const details = byId('bill-details');
  details.replaceChildren();
  renderDeadlines(byId('deadlines'), bill, displayDate);
  for (const [label, value] of rows) {
    const term = document.createElement('dt');
    term.textContent = label;
    const description = document.createElement('dd');
    description.textContent = value;
    details.append(term, description);
  }
  if (savedUrl) URL.revokeObjectURL(savedUrl);
  savedUrl = URL.createObjectURL(bill.image);
  savedImage.src = savedUrl;
  showScreen('details');
}

function editBill(bill: Bill, markDelivered: boolean): void {
  clearDraft();
  editing = bill;
  confirmingDelivery = markDelivered;
  draftId = bill.id;
  selectedImage = bill.image;
  reviewUrl = URL.createObjectURL(bill.image);
  reviewImage.src = reviewUrl;
  shop.value = bill.shop;
  byId<HTMLInputElement>('purchase-date').value = bill.purchaseDate ?? '';
  byId<HTMLInputElement>('amount').value = bill.amount ?? '';
  byId<HTMLInputElement>('currency').value = bill.currency ?? '';
  const policy = bill.returnPolicy;
  returnType.value = policy.kind;
  if (policy.kind === 'days' || policy.kind === 'delivery') {
    byId<HTMLInputElement>('return-days').value = String(policy.days);
  }
  if (policy.kind === 'months') byId<HTMLInputElement>('return-months').value = String(policy.months);
  if (policy.kind === 'date') byId<HTMLInputElement>('return-date').value = policy.date;
  if (policy.kind === 'delivery') deliveryDate.value = markDelivered ? today() : policy.deliveryDate ?? '';
  const warranty = bill.warranty;
  warrantyType.value = warranty.kind;
  if (warranty.kind === 'duration') {
    byId<HTMLInputElement>('warranty-length').value = String(warranty.length);
    byId<HTMLSelectElement>('warranty-unit').value = warranty.unit;
  }
  if (warranty.kind === 'date') byId<HTMLInputElement>('warranty-date').value = warranty.date;
  updatePolicyFields();
  showScreen('review');
  if (markDelivered) deliveryDate.focus();
}

async function refreshLibrary(message = ''): Promise<void> {
  try {
    const bills = await listBills();
    policies = await listPolicies();
    bills.sort((left, right) => right.savedAt - left.savedAt);
    billList.replaceChildren();
    libraryStatus.textContent = message || (bills.length === 0 ? 'No bills yet.' : '');
    for (const bill of bills) {
      const item = document.createElement('li');
      const heading = document.createElement('h2');
      heading.textContent = bill.shop || 'Unknown shop';
      const summary = document.createElement('p');
      const purchase = bill.purchaseDate ? 'Purchased ' + displayDate(bill.purchaseDate) : 'Purchase date unknown';
      summary.textContent = bill.amount === null ? purchase : purchase + ' · ' + displayAmount(bill);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'secondary';
      button.textContent = 'View bill';
      button.setAttribute('aria-label', 'View bill from ' + heading.textContent);
      button.addEventListener('click', () => showBill(bill));
      item.append(heading, summary);
      const dates = deadlines(bill);
      for (const kind of ['return', 'warranty'] as const) {
        const date = dates[kind];
        if (!date) continue;
        const row = document.createElement('p');
        row.textContent = (kind === 'return' ? 'Return' : 'Warranty') + ' · ' + displayDate(date)
          + ' · ' + deadlineLabel(date, today());
        item.append(row);
      }
      if (bill.returnPolicy.kind === 'delivery' && !bill.returnPolicy.deliveryDate) {
        const status = document.createElement('p');
        status.textContent = 'Waiting for delivery';
        item.append(status);
      }
      item.append(button);
      billList.append(item);
    }
  } catch {
    libraryStatus.textContent = 'Saved bills could not be read. Reload this page to try again.';
  }
}

async function chooseImage(picker: HTMLInputElement, replacing: boolean): Promise<void> {
  const file = picker.files?.[0];
  picker.value = '';
  if (!file || saving) return;
  const error = byId(replacing ? 'replacement-error' : 'upload-error');
  error.textContent = '';
  const check = ++imageCheck;
  if (replacing) saveButton.disabled = true;
  try {
    await checkBillImage(file);
    if (check !== imageCheck || saving) return;
    if (reviewUrl) URL.revokeObjectURL(reviewUrl);
    reviewUrl = URL.createObjectURL(file);
    reviewImage.src = reviewUrl;
    selectedImage = file;
    if (!replacing) {
      draftId = crypto.randomUUID();
      showScreen('review');
    }
    reader.start(file);
  } catch (cause) {
    if (check === imageCheck) {
      error.textContent = cause instanceof Error ? cause.message : 'The image could not be opened.';
    }
  } finally {
    if (check === imageCheck && replacing) saveButton.disabled = false;
  }
}

function openViewer(url: string | null): void {
  if (!url) return;
  fullImage.src = url;
  viewer.showModal();
}

byId('add-bill').addEventListener('click', () => {
  clearDraft();
  showScreen('upload');
});
for (const back of document.querySelectorAll('[data-back]')) {
  back.addEventListener('click', () => {
    if (saving) return;
    clearDraft();
    if (savedUrl) URL.revokeObjectURL(savedUrl);
    savedUrl = null;
    savedImage.removeAttribute('src');
    showScreen('library');
  });
}
imagePicker.addEventListener('change', () => void chooseImage(imagePicker, false));
replacementPicker.addEventListener('change', () => void chooseImage(replacementPicker, true));
shop.addEventListener('input', () => {
  if (suggestedShop && suggestedShop !== shopKey(shop.value)) {
    suggestedShop = '';
    returnType.value = 'unknown';
    byId<HTMLInputElement>('return-days').value = '';
    byId<HTMLInputElement>('return-months').value = '';
  }
  updatePolicyFields();
});
byId('purchase-date').addEventListener('input', () => {
  deliveryDate.min = byId<HTMLInputElement>('purchase-date').value;
});
suggestion.addEventListener('click', () => {
  const key = shopKey(shop.value);
  const policy = policies.get(key);
  if (!policy || returnType.value !== 'unknown') return;
  suggestedShop = key;
  returnType.value = policy.kind;
  if (policy.kind === 'months') byId<HTMLInputElement>('return-months').value = String(policy.months);
  else byId<HTMLInputElement>('return-days').value = String(policy.days);
  updatePolicyFields();
  returnType.focus();
});
returnType.addEventListener('change', () => {
  suggestedShop = '';
  updatePolicyFields();
});
warrantyType.addEventListener('change', updatePolicyFields);
form.addEventListener('input', updatePreview);
byId('view-preview').addEventListener('click', () => openViewer(reviewUrl));
byId('view-saved').addEventListener('click', () => openViewer(savedUrl));
viewer.addEventListener('close', () => fullImage.removeAttribute('src'));

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (saving || saveButton.disabled || !selectedImage || !draftId) return;
  saveError.textContent = '';
  let details;
  try {
    details = readBillDetails(new FormData(form));
  } catch (error) {
    saveError.textContent = error instanceof Error ? error.message : 'Check the bill details.';
    return;
  }

  saving = true;
  reader.stop();
  imageCheck += 1;
  saveButton.disabled = true;
  saveButton.textContent = 'Saving bill…';
  try {
    const oldPeriod = editing && shopPolicy(editing.returnPolicy);
    const newPeriod = shopPolicy(details.returnPolicy);
    const remember = !editing || shopKey(editing.shop) !== shopKey(details.shop)
      || !oldPeriod || !newPeriod || describePeriod(oldPeriod) !== describePeriod(newPeriod);
    const warning = editing ? changedEvents(editing, deadlines(details)) : '';
    await saveBill({
      ...details,
      image: selectedImage,
      id: draftId,
      savedAt: editing?.savedAt ?? Date.now(),
      exportedDates: editing?.exportedDates,
    }, remember);
    clearDraft();
    showScreen('library');
    await refreshLibrary(warning ? 'Bill saved. ' + warning : 'Bill saved.');
  } catch {
    saveError.textContent = 'The bill could not be saved. Your draft is still here. Try again.';
  } finally {
    saving = false;
    saveButton.disabled = false;
    saveButton.textContent = 'Save bill';
  }
});

void refreshLibrary();
