import { today, type Bill } from './bills';
import { calendarFile, reminders } from './calendar';
import { addCalendar, deadlines, deadlineLabel, type DeadlineKind, type Deadlines } from './deadlines';
import { recordExport } from './storage';
import { calendarSetup, googleCalendarId, googleEventLink } from './google-calendar';

const kinds = ['return', 'warranty'] as const;

export function changedEvents(bill: Bill, dates: Deadlines): string {
  const changed = kinds.filter(kind => bill.exportedDates?.[kind] && bill.exportedDates[kind] !== dates[kind]);
  if (!changed.length) return '';
  return 'Check your calendar. The ' + changed.join(' and ') + ' deadline changed after sharing. Update the old event.';
}

function paragraph(text: string): HTMLParagraphElement {
  const element = document.createElement('p');
  element.textContent = text;
  return element;
}

function calendarAction(
  bill: Bill,
  kind: DeadlineKind,
  date: string,
  displayDate: (date: string) => string,
  onShared: typeof recordExport,
  googleId: string | null,
) {
  const group = document.createElement('section');
  const title = document.createElement('h2');
  title.textContent = kind === 'return' ? 'Return deadline' : 'Warranty deadline';
  group.append(title, paragraph(displayDate(date) + ' · ' + deadlineLabel(date, today())));
  if (date < today()) return group;
  if (!addCalendar(date, 1, 'days')) {
    group.append(paragraph('This date is outside the calendar export range.'));
    return group;
  }

  for (const alert of reminders(date, today())) {
    const label = alert.days === 1 ? '1 day before' : '3 days before';
    group.append(paragraph(label + ' · ' + (alert.passed ? 'Alert time passed' : displayDate(alert.day!))));
  }

  const status = paragraph('');
  status.setAttribute('role', 'status');
  async function rememberHandoff() {
    bill.exportedDates = { ...bill.exportedDates, [kind]: date };
    try {
      await onShared(bill.id, kind, date);
    } catch {
      status.textContent = 'Check your calendar. This browser could not remember the handoff.';
    }
  }
  if (googleId) {
    const link = document.createElement('a');
    link.className = 'calendar-link';
    link.href = googleEventLink(googleId, kind, date);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Add ' + kind + ' to Google Calendar';
    link.addEventListener('click', event => {
      if (date < today()) {
        event.preventDefault();
        status.textContent = 'This deadline has passed.';
        return;
      }
      status.textContent = 'Check the date and both alerts in Google Calendar, then tap Save.';
      void rememberHandoff();
    });
    group.append(paragraph('Google Calendar receives the deadline and a generic title. Check both alerts before saving.'), link, status);
    return group;
  }
  const unavailable = 'This browser can’t share calendar events. Try a compatible browser and calendar app.';
  const file = calendarFile(kind, date, today());
  if (!navigator.share || !navigator.canShare?.({ files: [file] })) {
    group.append(paragraph(unavailable));
    return group;
  }

  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Add ' + kind + ' to calendar';
  button.addEventListener('click', async () => {
    const current = today();
    if (date < current) {
      status.textContent = 'This deadline has passed.';
      button.disabled = true;
      return;
    }
    button.disabled = true;
    status.textContent = '';
    try {
      await navigator.share({ files: [calendarFile(kind, date, current)] });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        status.textContent = 'Sharing canceled.';
      } else if (error instanceof DOMException && error.name === 'NotAllowedError') {
        status.textContent = 'The browser blocked calendar sharing. No event was added.';
      } else {
        status.textContent = 'The calendar handoff failed. Check that your calendar accepts event files.';
      }
      button.disabled = false;
      return;
    }
    status.textContent = 'Event shared. Open your calendar to confirm the date and alerts.';
    await rememberHandoff();
    button.disabled = false;
  });
  group.append(paragraph('Choose your calendar. Only the deadline, a generic title and alert times are shared.'), button, status);
  return group;
}

export function renderDeadlines(
  container: HTMLElement,
  bill: Bill,
  displayDate: (date: string) => string,
  onShared = recordExport,
): void {
  container.replaceChildren();
  const dates = deadlines(bill);
  const googleId = googleCalendarId();
  const warning = changedEvents(bill, dates);
  if (warning) {
    const message = paragraph(warning);
    message.className = 'calendar-warning';
    container.append(message);
  }
  for (const kind of kinds) {
    const date = dates[kind];
    if (date) container.append(calendarAction(bill, kind, date, displayDate, onShared, googleId));
  }
  if (kinds.some(kind => dates[kind] && dates[kind] >= today())) {
    container.append(calendarSetup(googleId, () => {
      renderDeadlines(container, bill, displayDate, onShared);
      container.querySelector<HTMLElement>('.calendar-link, summary')?.focus();
    }));
  }
}
