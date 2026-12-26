export type ShopPolicy =
  | { kind: 'days'; days: number }
  | { kind: 'months'; months: number }
  | { kind: 'delivery'; days: number };
export type ReturnPolicy =
  | Exclude<ShopPolicy, { kind: 'delivery' }>
  | { kind: 'delivery'; days: number; deliveryDate: string | null }
  | { kind: 'unknown' }
  | { kind: 'date'; date: string };

export function shopKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function shopPolicy(policy: ReturnPolicy): ShopPolicy | undefined {
  if (policy.kind === 'unknown' || policy.kind === 'date') return;
  if (policy.kind === 'delivery') return { kind: 'delivery', days: policy.days };
  return policy;
}

export function describePeriod(policy: ShopPolicy): string {
  const count = policy.kind === 'months' ? policy.months : policy.days;
  const unit = policy.kind === 'months' ? 'month' : 'day';
  const start = policy.kind === 'delivery' ? 'delivery' : 'purchase';
  return count + ' ' + unit + (count === 1 ? '' : 's') + ' from ' + start;
}

export function today(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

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
  exportedDates?: Partial<Record<'return' | 'warranty', string>>;
}

export function calendarDate(value: string): string | null {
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
    case 'months':
      returnPolicy = {
        kind: 'months',
        months: wholeNumber(text('returnMonths'), 1, 'Enter the return period in whole months.'),
      };
      break;
    case 'delivery': {
      const deliveryDate = calendarDate(text('deliveryDate'));
      if (deliveryDate && deliveryDate > today()) throw new Error('Delivery cannot be in the future.');
      if (deliveryDate && purchaseDate && deliveryDate < purchaseDate) {
        throw new Error('Delivery cannot be before purchase.');
      }
      returnPolicy = {
        kind: 'delivery',
        days: wholeNumber(text('returnDays'), 0, 'Enter the return period in whole days.'),
        deliveryDate,
      };
      break;
    }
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
