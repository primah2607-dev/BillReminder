import type { BillDetails } from './bills';

export type DeadlineKind = 'return' | 'warranty';
export type Deadlines = Record<DeadlineKind, string | null>;

export function addCalendar(date: string, count: number, unit: 'days' | 'months' | 'years'): string | null {
  const result = new Date(date + 'T00:00:00Z');
  if (unit === 'days') {
    result.setUTCDate(result.getUTCDate() + count);
  } else {
    const day = result.getUTCDate();
    const months = unit === 'years' ? count * 12 : count;
    result.setUTCMonth(result.getUTCMonth() + months + 1, 0);
    result.setUTCDate(Math.min(day, result.getUTCDate()));
  }
  if (!Number.isFinite(result.getTime()) || result.getUTCFullYear() > 9999) return null;
  return result.toISOString().slice(0, 10);
}

export function deadlines(bill: BillDetails): Deadlines {
  const { purchaseDate, returnPolicy, warranty } = bill;
  let lastReturn: string | null = null;
  if (returnPolicy.kind === 'date') lastReturn = returnPolicy.date;
  if (returnPolicy.kind === 'delivery' && returnPolicy.deliveryDate) {
    lastReturn = addCalendar(returnPolicy.deliveryDate, returnPolicy.days, 'days');
  }
  if (purchaseDate && returnPolicy.kind === 'days') {
    lastReturn = addCalendar(purchaseDate, returnPolicy.days, 'days');
  }
  if (purchaseDate && returnPolicy.kind === 'months') {
    lastReturn = addCalendar(purchaseDate, returnPolicy.months, 'months');
  }
  let warrantyEnd: string | null = null;
  if (warranty.kind === 'date') warrantyEnd = warranty.date;
  if (purchaseDate && warranty.kind === 'duration') {
    warrantyEnd = addCalendar(purchaseDate, warranty.length, warranty.unit);
  }
  return { return: lastReturn, warranty: warrantyEnd };
}

export function deadlineLabel(date: string, today: string): string {
  const days = (Date.parse(date) - Date.parse(today)) / 86400000;
  if (days < 0) return 'Expired';
  if (days === 0) return 'Due today';
  return 'In ' + days + (days === 1 ? ' day' : ' days');
}
