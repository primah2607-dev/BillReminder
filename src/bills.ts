export type ReturnPolicy = { kind: 'unknown' } | { kind: 'days'; days: number } | { kind: 'date'; date: string };
export type Warranty =
  | { kind: 'unknown' | 'none' }
  | { kind: 'duration'; length: number; unit: 'days' | 'months' | 'years' }
  | { kind: 'date'; date: string };

export interface BillDetails {
  shop: string;
  purchaseDate: string | null;
  amount: string | null;
  currency: string | null;
  returnPolicy: ReturnPolicy;
  warranty: Warranty;
}

export interface Bill extends BillDetails {
  id: string;
  savedAt: number;
  image: Blob;
}

function calendarDate(value: string): string | null {
  if (!value) return null;
  const date = new Date(value + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(date.getTime()) ||
      date.toISOString().slice(0, 10) !== value || value.startsWith('0000')) {
    throw new Error('Enter a valid date.');
  }
  return value;
}

function requiredDate(value: string, message: string): string {
  const date = calendarDate(value);
  if (date === null) throw new Error(message);
  return date;
}

function wholeNumber(value: string, minimum: number, message: string): number {
  const number = Number(value);
  if (!value || !Number.isSafeInteger(number) || number < minimum) throw new Error(message);
  return number;
}

export function readBillDetails(form: FormData): BillDetails {
  const text = (key: string) => String(form.get(key) ?? '').trim();
  const purchaseDate = calendarDate(text('purchaseDate'));
  const amount = text('amount').replace(/^\./, '0.');
  const currency = text('currency').toUpperCase();

  if (amount && !/^\d+(\.\d{1,2})?$/.test(amount)) {
    throw new Error('Enter an amount with up to two decimal places.');
  }
  if (currency && !/^[A-Z]{3}$/.test(currency)) {
    throw new Error('Enter a three-letter currency code.');
  }

  let returnPolicy: ReturnPolicy = { kind: 'unknown' };
  switch (text('returnType')) {
    case 'days':
      returnPolicy = {
        kind: 'days',
        days: wholeNumber(text('returnDays'), 0, 'Enter the return period in whole days.'),
      };
      break;
    case 'date':
      returnPolicy = { kind: 'date', date: requiredDate(text('returnDate'), 'Enter the last return date.') };
      break;
  }

  let warranty: Warranty = { kind: 'unknown' };
  switch (text('warrantyType')) {
    case 'none':
      warranty = { kind: 'none' };
      break;
    case 'duration': {
      const unit = text('warrantyUnit');
      if (unit !== 'days' && unit !== 'months' && unit !== 'years') {
        throw new Error('Choose a warranty unit.');
      }
      warranty = {
        kind: 'duration',
        length: wholeNumber(text('warrantyLength'), 1, 'Enter the warranty length.'),
        unit,
      };
      break;
    }
    case 'date':
      warranty = { kind: 'date', date: requiredDate(text('warrantyDate'), 'Enter the warranty end date.') };
      break;
  }

  return { shop: text('shop'), purchaseDate, amount: amount || null, currency: currency || null, returnPolicy, warranty };
}
