import { describe, expect, it } from 'vitest';
import { readBillDetails } from '../src/bills';

function billForm(values: Record<string, string> = {}): FormData {
  const form = new FormData();
  for (const [name, value] of Object.entries(values)) form.set(name, value);
  return form;
}

describe('reviewed bill details', () => {
  it('preserves unknown fields without defaulting to a period or no warranty', () => {
    expect(readBillDetails(billForm())).toEqual({
      shop: '',
      purchaseDate: null,
      amount: null,
      currency: null,
      returnPolicy: { kind: 'unknown' },
      warranty: { kind: 'unknown' },
    });
  });

  it('keeps entered values and normalizes the currency code', () => {
    expect(readBillDetails(billForm({
      shop: ' Fern Kite Outfitters ',
      purchaseDate: '2028-02-29',
      amount: '1290.50',
      currency: 'inr',
      returnType: 'days',
      returnDays: '0',
      warrantyType: 'duration',
      warrantyLength: '2',
      warrantyUnit: 'years',
    }))).toEqual({
      shop: 'Fern Kite Outfitters',
      purchaseDate: '2028-02-29',
      amount: '1290.50',
      currency: 'INR',
      returnPolicy: { kind: 'days', days: 0 },
      warranty: { kind: 'duration', length: 2, unit: 'years' },
    });
  });

  it('preserves explicit deadlines with an unknown purchase date', () => {
    const bill = readBillDetails(billForm({
      returnType: 'date',
      returnDate: '2027-03-29',
      warrantyType: 'date',
      warrantyDate: '2028-03-15',
    }));
    expect(bill.returnPolicy).toEqual({ kind: 'date', date: '2027-03-29' });
    expect(bill.warranty).toEqual({ kind: 'date', date: '2028-03-15' });
  });

  it.each<[Record<string, string>, string]>([
    [{ purchaseDate: '2027-02-29' }, 'Enter a valid date.'],
    [{ amount: '-1' }, 'Enter an amount'],
    [{ currency: '12X' }, 'Enter a three-letter'],
    [{ returnType: 'days', returnDays: '' }, 'Enter the return period'],
    [{ returnType: 'days', returnDays: '1.5' }, 'Enter the return period'],
    [{ returnType: 'date', returnDate: '' }, 'Enter the last return date.'],
    [{ warrantyType: 'duration', warrantyLength: '0', warrantyUnit: 'years' }, 'Enter the warranty length.'],
    [{ warrantyType: 'date', warrantyDate: '' }, 'Enter the warranty end date.'],
  ])('rejects invalid reviewed input %j', (values, message) => {
    expect(() => readBillDetails(billForm(values))).toThrow(message);
  });
});
