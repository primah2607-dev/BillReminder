import { describe, expect, it } from 'vitest';
import ICAL from 'ical.js';
import { calendarFile, reminders } from '../src/calendar';
import { addCalendar, deadlines, deadlineLabel } from '../src/deadlines';
import type { BillDetails } from '../src/bills';

const bill: BillDetails = {
  shop: 'Paper Comet Goods',
  amount: '1290.00',
  currency: 'INR',
  purchaseDate: '2027-03-15',
  returnPolicy: { kind: 'months', months: 1 },
  warranty: { kind: 'duration', length: 1, unit: 'years' },
};

describe('calendar dates', () => {
  it.each([
    ['2027-03-15', 1, 'months', '2027-04-15'],
    ['2027-03-15', 30, 'days', '2027-04-14'],
    ['2027-01-31', 1, 'months', '2027-02-28'],
    ['2028-01-31', 1, 'months', '2028-02-29'],
    ['2028-02-29', 1, 'years', '2029-02-28'],
    ['2027-03-14', 1, 'days', '2027-03-15'],
    ['2027-11-07', 1, 'days', '2027-11-08'],
    ['2027-12-31', 1, 'days', '2028-01-01'],
    ['2027-01-31', 2, 'months', '2027-03-31'],
    ['2027-03-15', 0, 'days', '2027-03-15'],
  ] as const)('adds to %s by %i %s', (date, count, unit, expected) => {
    expect(addCalendar(date, count, unit)).toBe(expected);
  });

  it('uses exact dates even without a purchase date', () => {
    expect(deadlines({
      ...bill, purchaseDate: null,
      returnPolicy: { kind: 'date', date: '2027-03-29' },
      warranty: { kind: 'date', date: '2028-03-15' },
    })).toEqual({ return: '2027-03-29', warranty: '2028-03-15' });
    expect(deadlines({ ...bill, purchaseDate: null })).toEqual({ return: null, warranty: null });
  });

  it('uses only actual delivery, recalculates after corrections and retains the independent warranty', () => {
    for (const [deliveryDate, expected] of [[null, null], ['2027-03-23', '2027-03-30'], ['2027-03-22', '2027-03-29']]) {
      expect(deadlines({ ...bill, returnPolicy: { kind: 'delivery', days: 7, deliveryDate } }))
        .toEqual({ return: expected, warranty: '2028-03-15' });
    }
  });

  it('labels calendar days independently of daylight saving changes', () => {
    expect(deadlineLabel('2027-03-14', '2027-03-15')).toBe('Expired');
    expect(deadlineLabel('2027-03-15', '2027-03-15')).toBe('Due today');
    expect(deadlineLabel('2027-03-16', '2027-03-15')).toBe('In 1 day');
  });

  it('does not generate a date outside the supported calendar range', () => {
    expect(addCalendar('9999-12-31', 1, 'days')).toBeNull();
    expect(addCalendar('2027-03-15', Number.MAX_SAFE_INTEGER, 'months')).toBeNull();
  });
});

describe('calendar handoff', () => {
  it.each(['return', 'warranty'] as const)('encodes a private all-day %s event with both alerts', async kind => {
    const file = calendarFile(kind, '2027-03-30', '2027-03-23');
    const text = await file.text();
    const calendar = new ICAL.Component(ICAL.parse(text));
    const event = calendar.getFirstSubcomponent('vevent')!;
    expect(file.type).toBe('text/calendar');
    expect(event.getFirstPropertyValue('summary')).toBe(kind === 'return' ? 'Return deadline' : 'Warranty deadline');
    expect(event.getFirstPropertyValue('dtstart')?.toString()).toBe('2027-03-30');
    expect(event.getFirstPropertyValue('dtend')?.toString()).toBe('2027-03-31');
    const alarms = event.getAllSubcomponents('valarm');
    expect(alarms.map(alarm => alarm.getFirstPropertyValue('trigger')?.toString())).toEqual(['-P3D', '-P1D']);
    expect(alarms.every(alarm => alarm.getFirstPropertyValue('action') === 'DISPLAY')).toBe(true);
    expect(text).not.toMatch(/Paper Comet|1290|INR|20270315/);
  });

  it('omits elapsed alarms, including midnight on the current day', async () => {
    expect(reminders('2027-03-30', '2027-03-27').map(item => item.passed)).toEqual([true, false]);
    const file = calendarFile('return', '2027-03-30', '2027-03-28');
    const event = new ICAL.Component(ICAL.parse(await file.text())).getFirstSubcomponent('vevent')!;
    expect(event.getAllSubcomponents('valarm').map(alarm => alarm.getFirstPropertyValue('trigger')?.toString()))
      .toEqual(['-P1D']);
    expect(await calendarFile('return', '2027-03-30', '2027-03-30').text()).not.toContain('VALARM');
    expect(() => calendarFile('return', '2027-03-30', '2027-03-31')).toThrow();
  });
});
