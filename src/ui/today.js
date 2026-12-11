import { S, setDay } from '../core/state.js';
import { on } from '../core/events.js';
import { $, h, clear } from '../core/dom.js';
import { addDays, todayISO, fmtLong } from '../core/dates.js';
import { capitalize } from '../core/text.js';
import { fmtHs, sumH } from '../core/format.js';
import { dayEntries } from '../domain/entries.js';
import { exportCSV, copyForExcel } from '../io/csv.js';
import { daysLabel } from '../io/ics.js';
import { announceDay } from '../chat/engine.js';
import { renderEntryTable, refreshTotals } from './entry-table.js';

/* Vista Hoy: resumen del dia, tabla editable y estado del recordatorio */

function renderSummary() {
  const total = sumH(dayEntries());
  const target = +S.settings.dailyTarget || 0;
  $('#dayInput').value = S.day;
  clear($('#dayTotal')).append(fmtHs(total), target ? h('small', null, ` de ${fmtHs(target)}`) : null);

  const meter = $('#dayMeter');
  meter.firstElementChild.style.width = (target ? Math.min(100, (total / target) * 100) : 0) + '%';
  meter.classList.toggle('over', target > 0 && total > target);

  let status = capitalize(fmtLong(S.day));
  if (target) {
    const diff = Math.round((target - total) * 100) / 100;
    status += diff > 0 ? ` · faltan ${fmtHs(diff)}` : diff < 0 ? ` · ${fmtHs(-diff)} de más` : ' · completo';
  }
  $('#dayStatus').textContent = status;
}

function renderReminderStatus() {
  const st = S.settings;
  $('#reminderStatus').textContent = st.reminderEnabled
    ? `Aviso a las ${st.reminderTime}, ${daysLabel(st.reminderDays)}`
    : 'Sin aviso en el navegador. Agrégalo a tu calendario.';
}

export function renderToday() {
  renderSummary();
  renderEntryTable($('#dayTable'), dayEntries());
  renderReminderStatus();
}

function goToDay(day) {
  if (day === S.day) return;
  setDay(day);
  announceDay();
}

export function initToday() {
  $('#dayInput').addEventListener('change', (ev) => ev.target.value && goToDay(ev.target.value));
  $('#btnPrevDay').addEventListener('click', () => goToDay(addDays(S.day, -1)));
  $('#btnNextDay').addEventListener('click', () => goToDay(addDays(S.day, 1)));
  $('#btnToday').addEventListener('click', () => goToDay(todayISO()));
  $('#btnExportDay').addEventListener('click', () => exportCSV(dayEntries(), S.day, S.day));
  $('#btnCopyDay').addEventListener('click', () => copyForExcel(dayEntries()));
  $('#btnReminderCfg').addEventListener('click', () =>
    setTimeout(() => document.getElementById('cfg-recordatorio')?.scrollIntoView({ block: 'start' }), 50)
  );

  on('entries', (payload) => {
    if (payload?.light) {
      refreshTotals();
      renderSummary();
    } else renderToday();
  });
  on('projects', renderToday);
  on('day', renderToday);
  on('settings', () => {
    renderSummary();
    renderReminderStatus();
  });
  renderToday();
}
