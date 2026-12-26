import { calendarDate, type ShopPolicy } from './bills';

export interface Suggestions {
  shop?: string;
  purchaseDate?: string;
  ambiguousDate?: boolean;
  amount?: string;
  currency?: string;
  period?: ShopPolicy;
  returnDate?: string;
}

const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function readDate(line: string): string | undefined {
  const named = line.match(/\b(\d{1,2})[\s/-]+([a-z]{3,9})[\s,/-]+(\d{4})\b/i);
  const numeric = line.match(/\b(\d{1,4})[./-](\d{1,2})[./-](\d{1,4})\b/);
  let year: string;
  let month: number;
  let day: number;
  if (named) {
    year = named[3];
    month = months.indexOf(named[2].slice(0, 3).toLowerCase()) + 1;
    day = Number(named[1]);
  } else if (numeric && numeric[1].length === 4) {
    year = numeric[1];
    month = Number(numeric[2]);
    day = Number(numeric[3]);
  } else if (numeric && numeric[3].length === 4) {
    year = numeric[3];
    const first = Number(numeric[1]);
    const second = Number(numeric[2]);
    if (first <= 12 && second <= 12 && first !== second) return;
    month = Math.min(first, second);
    day = Math.max(first, second);
  } else {
    return;
  }
  const date = [year, String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-');
  try {
    return calendarDate(date) ?? undefined;
  } catch {
    return;
  }
}

function readPeriod(line: string): ShopPolicy | undefined {
  const match = line.match(/\b(\d+)\s*(days?|months?)\b/i);
  if (!match || /\b(?:no returns?|non-returnable|exchange|business|working|after dispatch)\b/i.test(line)) return;
  if (/\b\d+\s*(?:days?|months?)\b/i.test(line.slice(match.index! + match[0].length))) return;
  const count = Number(match[1]);
  if (!Number.isSafeInteger(count)) return;
  if (/month/i.test(match[2])) {
    if (count && !/deliver/i.test(line)) return { kind: 'months', months: count };
    return;
  }
  return { kind: /deliver/i.test(line) ? 'delivery' : 'days', days: count };
}

export function extractBill(text: string): Suggestions {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const result: Suggestions = {};
  const shop = lines.find(line => /^(shop|store|merchant|sold by)\s*:/i.test(line));
  const heading = shop ? shop.split(':').slice(1).join(':').trim() : lines[0];
  if (heading && /[a-z]/i.test(heading) && !/^(invoice|receipt|tax|bill|date|total|return|purchase|order)\b/i.test(heading)
      && !/\d{4}|[₹$]/.test(heading)) {
    result.shop = heading;
  }

  const dates = lines.filter(line => /^(?:(?:purchase|invoice|bill)\s+)?date\b|^purchased\b/i.test(line));
  const candidates = dates.length ? dates : lines.filter(line =>
    !/return|deliver|warranty|due|expiry|ship|dispatch|order/i.test(line) && readDate(line));
  if (candidates.length === 1) result.purchaseDate = readDate(candidates[0]);
  if (candidates.length && !result.purchaseDate) result.ambiguousDate = true;

  const totals = lines.filter(line => /^(?:grand total|amount paid|total paid|total amount|total|amount)\b/i.test(line));
  const amounts = totals.length ? totals : lines.filter(line => /^(?:INR|Rs\.?|₹|USD|EUR|GBP)\s*[\d,]/i.test(line));
  if (amounts.length === 1) {
    const amount = amounts[0].match(/(?:^|[\s:₹])(\d[\d,]*(?:\.\d{1,2})?)\s*(?:INR|USD|EUR|GBP)?$/i);
    if (amount && /^\d+(?:,\d{3})*(?:\.\d{1,2})?$/.test(amount[1])) {
      result.amount = amount[1].replace(/,/g, '');
      const code = amounts[0].match(/\b(INR|USD|GBP|EUR)\b/i);
      if (code) result.currency = code[1].toUpperCase();
      else if (/₹|\bRs\.?/i.test(amounts[0])) result.currency = 'INR';
    }
  }

  const returns = lines.filter(line => /\breturns?\b/i.test(line));
  if (returns.length === 1) {
    result.returnDate = readDate(returns[0]);
    if (!result.returnDate) result.period = readPeriod(returns[0]);
  }
  return result;
}
