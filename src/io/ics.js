import { S } from '../core/state.js';
import { todayISO, addDays, dateOf } from '../core/dates.js';
import { uid } from '../core/text.js';
import { download } from '../core/dom.js';

/* Recordatorio como evento recurrente de calendario (iCalendar) */

export const DAY_LETTERS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
export const DAY_NAMES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const ICS_DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

export function daysLabel(days) {
  const sorted = [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  if (sorted.join(',') === '1,2,3,4,5') return 'de lunes a viernes';
  if (sorted.length === 7) return 'todos los días';
  if (!sorted.length) return 'ningún día';
  return sorted.map((d) => DAY_NAMES[d]).join(', ');
}

const escape = (s) => String(s).replace(/[\\;,]/g, (m) => '\\' + m).replace(/\n/g, '\\n');

export function buildIcs() {
  const [hh, mm] = S.settings.reminderTime.split(':');
  const days = S.settings.reminderDays.length ? S.settings.reminderDays : [1, 2, 3, 4, 5];
  let first = todayISO();
  for (let i = 0; i < 7 && !days.includes(dateOf(first).getDay()); i++) first = addDays(first, 1);

  const url = /^https?:$/.test(location.protocol) ? location.href.split('#')[0] : '';
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const title = S.settings.appTitle;
  const description = 'Registrar las horas del día.' + (url ? '\n' + url : '');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//registro-horas//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid()}@registro-horas`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${first.replace(/-/g, '')}T${hh}${mm}00`,
    'DURATION:PT10M',
    'RRULE:FREQ=WEEKLY;BYDAY=' + days.map((d) => ICS_DAYS[d]).join(','),
    'SUMMARY:' + escape(title),
    'DESCRIPTION:' + escape(description),
    url ? 'URL:' + url : null,
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:' + escape(title),
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ]
    .filter(Boolean)
    .join('\r\n') + '\r\n';
}

export const downloadIcs = () => download(buildIcs(), 'recordatorio-registro-horas.ics', 'text/calendar;charset=utf-8');
