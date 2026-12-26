import { addCalendar, type DeadlineKind } from './deadlines';

const key = 'billreminder.googleCalendar';
const secondaryCalendar = /^[a-z0-9_-]+@group\.calendar\.google\.com$/i;

export function googleCalendarId(): string | null {
  try {
    const id = localStorage.getItem(key);
    return id && secondaryCalendar.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function googleEventLink(id: string, kind: DeadlineKind, date: string): string {
  const end = addCalendar(date, 1, 'days');
  if (!secondaryCalendar.test(id) || !end) throw new Error('Check your calendar and date.');
  const url = new URL('https://calendar.google.com/calendar/u/0/r/eventedit');
  url.searchParams.set('action', 'TEMPLATE');
  url.searchParams.set('text', kind === 'return' ? 'Return deadline' : 'Warranty deadline');
  url.searchParams.set('dates', (date + '/' + end).replaceAll('-', ''));
  url.searchParams.set('src', id);
  return url.href;
}

export function calendarSetup(id: string | null, refresh: () => void): HTMLElement {
  const panel = document.createElement('details');
  panel.className = 'calendar-setup';
  panel.innerHTML = `
    <summary>Google Calendar setup</summary>
    <form>
      <p>In Google Calendar, create a separate calendar with all-day notifications 3 days and 1 day before.
        Under Integrate calendar, copy its Calendar ID. This browser remembers the ID on this device.</p>
      <div>
        <label for="calendar-id">Calendar ID</label>
        <input id="calendar-id" type="text" autocapitalize="none" autocomplete="off" spellcheck="false" required />
      </div>
      <button type="submit">Use this calendar</button>
      <button type="button" class="secondary" hidden>Forget calendar</button>
      <p role="alert" class="error"></p>
    </form>`;
  const form = panel.querySelector('form')!;
  const input = form.querySelector('input')!;
  const error = form.querySelector('[role="alert"]')!;
  const forget = form.querySelector<HTMLButtonElement>('button[type="button"]')!;
  input.value = id ?? '';
  forget.hidden = !id;
  function update(value: string | null) {
    try {
      if (value) localStorage.setItem(key, value);
      else localStorage.removeItem(key);
    } catch {
      error.textContent = 'This browser could not save the calendar setting.';
      return;
    }
    refresh();
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    const value = input.value.trim();
    if (!secondaryCalendar.test(value)) {
      error.textContent = 'Use the ID of a separate Google calendar ending in @group.calendar.google.com.';
      input.focus();
      return;
    }
    update(value);
  });
  forget.addEventListener('click', () => update(null));
  return panel;
}
