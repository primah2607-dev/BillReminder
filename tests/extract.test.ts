import { describe, expect, it } from 'vitest';
import { extractBill } from '../src/extract';

describe('bill text suggestions', () => {
  it('reads a printed return period and a labeled total', () => {
    expect(extractBill('Fern Kite Outfitters\nDate: 15 Mar 2027\nTotal: INR 1,290.00\nReturns within 1 month'))
      .toMatchObject({
        shop: 'Fern Kite Outfitters',
        purchaseDate: '2027-03-15',
        amount: '1290.00',
        currency: 'INR',
        period: { kind: 'months', months: 1 },
      });
  });

  it('keeps an ambiguous date blank and distinguishes delivery from purchase', () => {
    const bill = extractBill('Shop: Paper Comet Goods\nDate: 03/04/2027\n7 days return from delivery');
    expect(bill.purchaseDate).toBeUndefined();
    expect(bill.ambiguousDate).toBe(true);
    expect(bill.period).toEqual({ kind: 'delivery', days: 7 });
  });

  it('keeps an explicit deadline separate from purchase', () => {
    const bill = extractBill('Return by 2027-03-29');
    expect(bill.purchaseDate).toBeUndefined();
    expect(bill.returnDate).toBe('2027-03-29');
  });

  it.each(['', 'No returns', 'Warranty 12 months', 'Return within 5 working days', 'Return 7 days\nReturns 14 days',
    'Returns 7 days or 14 days'])(
    'does not infer a policy from %j', text => {
      expect(extractBill(text).period).toBeUndefined();
    },
  );

  it('avoids conflicting dates and amounts', () => {
    const bill = extractBill('Date: 2027-03-15\nInvoice date: 2027-03-16\nTotal: INR 200\nTotal: INR 130');
    expect(bill.purchaseDate).toBeUndefined();
    expect(bill.amount).toBeUndefined();
  });
});
