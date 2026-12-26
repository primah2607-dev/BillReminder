import { addCalendar, type DeadlineKind } from './deadlines';

export function reminders(date: string, today: string) {
  return [3, 1].map(days => {
    const day = addCalendar(date, -days, 'days');
    return { days, day, passed: !day || day <= today };
  });
}

export function calendarFile(kind: DeadlineKind, date: string, today: string): File {
  const end = addCalendar(date, 1, 'days');
  if (date < today || !end) throw new Error('This deadline cannot be exported.');
  const title = kind === 'return' ? 'Return deadline' : 'Warranty deadline';
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BillReminder//Calendar//EN',
    'BEGIN:VEVENT',
    'UID:' + crypto.randomUUID() + '@billreminder',
    'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d{3}/g, ''),
    'DTSTART;VALUE=DATE:' + date.replaceAll('-', ''),
    'DTEND;VALUE=DATE:' + end.replaceAll('-', ''),
    'SUMMARY:' + title,
  ];
  for (const alert of reminders(date, today)) {
    if (alert.passed) continue;
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + title, 'TRIGGER:-P' + alert.days + 'D', 'END:VALARM');
  }
  lines.push('END:VEVENT', 'END:VCALENDAR', '');
  return new File([lines.join('\r\n')], kind + '-deadline.ics', { type: 'text/calendar' });
}
