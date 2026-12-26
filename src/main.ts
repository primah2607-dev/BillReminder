import './style.css';
import { readBillDetails, type Bill } from './bills';
import { checkBillImage } from './images';
import { listBills, saveBill } from './storage';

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

let selectedImage: File | null = null;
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
  setGroup('return-days-field', returnType.value === 'days');
  setGroup('return-date-field', returnType.value === 'date');
  setGroup('warranty-duration-field', warrantyType.value === 'duration');
  setGroup('warranty-date-field', warrantyType.value === 'date');
}

function clearDraft(): void {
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
  const rows = [
    ['Purchase date', bill.purchaseDate ? displayDate(bill.purchaseDate) : 'Unknown'],
    ['Amount', displayAmount(bill)],
    ['Return policy', returnPolicy.kind === 'date' ? displayDate(returnPolicy.date)
      : returnPolicy.kind === 'days' ? returnPolicy.days + ' days from purchase' : 'Unknown'],
    ['Warranty', warranty.kind === 'date' ? displayDate(warranty.date)
      : warranty.kind === 'duration' ? warranty.length + ' ' + (unit || warranty.unit) + ' from purchase'
      : warranty.kind === 'none' ? 'No warranty' : 'Unknown'],
  ];
  const details = byId('bill-details');
  details.replaceChildren();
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

async function refreshLibrary(message = ''): Promise<void> {
  try {
    const bills = await listBills();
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
      item.append(heading, summary, button);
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
returnType.addEventListener('change', updatePolicyFields);
warrantyType.addEventListener('change', updatePolicyFields);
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
  imageCheck += 1;
  saveButton.disabled = true;
  saveButton.textContent = 'Saving bill…';
  try {
    await saveBill({ ...details, image: selectedImage, id: draftId, savedAt: Date.now() });
    clearDraft();
    showScreen('library');
    await refreshLibrary('Bill saved.');
  } catch {
    saveError.textContent = 'The bill could not be saved. Your draft is still here. Try again.';
  } finally {
    saving = false;
    saveButton.disabled = false;
    saveButton.textContent = 'Save bill';
  }
});

void refreshLibrary();
