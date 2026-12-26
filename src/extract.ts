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

function readAmount(lines: string[]): Pick<Suggestions, 'amount' | 'currency'> {
  const finalTotals = lines.filter(line =>
    /^(?:net payable amount|amount payable|total invoice value|invoice total|grand total|amount paid|total paid|total amount)\b/i.test(line));
  const ordinaryTotals = lines.filter(line => /^(?:total|amount)\b/i.test(line));
  const candidates = finalTotals.length ? finalTotals : ordinaryTotals.length ? ordinaryTotals
    : lines.filter(line => /^(?:INR|Rs\.?|₹|USD|EUR|GBP)\s*[\d,]/i.test(line));
  const values = new Set<string>();
  const currencies = new Set<string>();
  for (const line of candidates) {
    const match = line.match(/(?:^|[\s:₹])(\d[\d,]*(?:\.\d{1,2})?)\s*(?:INR|USD|EUR|GBP)?$/i);
    if (!match || !/^\d+(?:,\d{3})*(?:\.\d{1,2})?$/.test(match[1])) continue;
    // A row of tax columns is not a single labeled amount.
    if (/\d/.test(line.slice(0, match.index))) continue;
    const [whole, fraction = ''] = match[1].replace(/,/g, '').split('.');
    values.add(whole + '.' + fraction.padEnd(2, '0'));
    const code = line.match(/\b(INR|USD|GBP|EUR)\b/i);
    if (code) currencies.add(code[1].toUpperCase());
    else if (/₹|\bRs\.?/i.test(line)) currencies.add('INR');
  }
  if (lines.some(line => /^total in words\b.*\brupees?\b.*\bpaise\b/i.test(line))) {
    currencies.add('INR');
  }
  if (values.size !== 1 || currencies.size > 1) return {};
  return { amount: [...values][0], currency: [...currencies][0] };
}

export function extractBill(text: string): Suggestions {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const result: Suggestions = {};
  const shop = lines.find(line => /^(shop|store|merchant|sold by)\s*:/i.test(line));
  const heading = shop ? shop.split(':').slice(1).join(':').trim()
    : lines[0]?.split(/\b(?:original for recipient|tax invoice|invoice no\.?|invoice number)\b/i)[0].trim();
  if (heading && /[a-z]/i.test(heading) && !/^(invoice|receipt|tax|bill|date|total|return|purchase|order)\b/i.test(heading)
      && !/\d{4}|[₹$@[\]]/.test(heading)) {
    result.shop = heading;
  }

  const dates = lines.filter(line => /\b(?:(?:purchase|invoice|bill)\s+)?date\s*[:#-]|^purchased\b/i.test(line)
    && !/\b(?:delivery|ship(?:ping)?|dispatch|return|warranty|due|expiry|order)\s+date\b/i.test(line));
  const candidates = dates.length ? dates : lines.filter(line =>
    !/return|deliver|warranty|due|expiry|ship|dispatch|order/i.test(line) && readDate(line));
  if (candidates.length === 1) result.purchaseDate = readDate(candidates[0]);
  if (candidates.length && !result.purchaseDate) result.ambiguousDate = true;

  Object.assign(result, readAmount(lines));

  const returns = lines.filter(line => /\breturns?\b/i.test(line));
  if (returns.length === 1) {
    result.returnDate = readDate(returns[0]);
    if (!result.returnDate) result.period = readPeriod(returns[0]);
  }
  return result;
}
