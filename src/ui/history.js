import { S, setDay } from '../core/state.js';
import { on } from '../core/events.js';
import { $, $$, h, clear } from '../core/dom.js';
import { todayISO, addDays, weekStart, monthStart, monthEnd, dateOf, isoOf, fmtShort } from '../core/dates.js';
import { capitalize, norm } from '../core/text.js';
import { fmtH, sumH } from '../core/format.js';
import { activeProjects } from '../domain/projects.js';
import { sortEntries } from '../domain/entries.js';
import { exportCSV, copyForExcel } from '../io/csv.js';
import { renderEntryTable, refreshTotals } from './entry-table.js';

/* Vista Historial: filtros, estadisticas, tabla editable y totales por dia y por proyecto */

const filters = { from: '', to: '', project: '', search: '' };

function setRange(kind) {
  const t = todayISO();
  if (kind === 'week') {
    filters.from = weekStart(t);
    filters.to = addDays(filters.from, 6);
  } else if (kind === 'lastweek') {
    filters.from = addDays(weekStart(t), -7);
    filters.to = addDays(filters.from, 6);
  } else if (kind === 'month') {
    filters.from = monthStart(t);
    filters.to = monthEnd(t);
  } else if (kind === 'lastmonth') {
    const d = dateOf(monthStart(t));
    d.setDate(0);
    filters.to = isoOf(d);
    filters.from = monthStart(filters.to);
  }
}

function filtered() {
  const q = norm(filters.search);
  return sortEntries(
    S.entries.filter(
      (e) =>
        (!filters.from || e.date >= filters.from) &&
        (!filters.to || e.date <= filters.to) &&
        (!filters.project || e.projectId === filters.project) &&
        (!q || norm(`${e.project} ${e.task} ${e.description} ${e.devops}`).includes(q))
    )
  );
}

const stat = (value, label) => h('div', { class: 'stat' }, h('b', { class: 'num' }, value), h('span', null, label));

function renderSummary() {
  const list = filtered();
  const total = sumH(list);
  const byDay = new Map();
  for (const e of list) byDay.set(e.date, (byDay.get(e.date) || 0) + (+e.hours || 0));
  const target = +S.settings.dailyTarget || 0;

  clear($('#hStats')).append(
    stat(fmtH(total), 'Horas'),
    stat(String(list.length), 'Registros'),
    stat(String(byDay.size), 'Días con registros'),
    stat(byDay.size ? fmtH(total / byDay.size) : '0.00', 'Promedio por día')
  );

  const days = clear($('#hByDay'));
  if (!byDay.size) days.append(h('li', { class: 'empty' }, 'Sin datos.'));
  for (const [day, hours] of [...byDay].sort((a, b) => a[0].localeCompare(b[0]))) {
    const diff = Math.round((hours - target) * 100) / 100;
    const [cls, label] = !target ? ['st-low', ''] : diff === 0 ? ['st-ok', 'completo'] : diff > 0 ? ['st-over', `+${fmtH(diff)}`] : ['st-low', `faltan ${fmtH(-diff)}`];
    days.append(
      h(
        'li',
        null,
        h('span', { class: 'grow' }, h('a', { href: '#hoy', class: 'link-plain', onclick: () => setDay(day) }, capitalize(fmtShort(day)))),
        h('span', { class: cls }, label),
        h('span', { class: 'num' }, fmtH(hours) + ' h')
      )
    );
  }

  const byProject = new Map();
  for (const e of list) {
    const k = e.project || 'Sin proyecto';
    byProject.set(k, (byProject.get(k) || 0) + (+e.hours || 0));
  }
  const projects = clear($('#hByProject'));
  if (!byProject.size) projects.append(h('li', { class: 'empty' }, 'Sin datos.'));
  for (const [name, hours] of [...byProject].sort((a, b) => b[1] - a[1])) {
    const bar = h('span');
    bar.style.width = (total ? (hours / total) * 100 : 0).toFixed(1) + '%';
    projects.append(h('li', null, h('span', { class: 'grow', title: name }, name), h('span', { class: 'bar' }, bar), h('span', { class: 'num hours' }, fmtH(hours) + ' h')));
  }
}

export function renderHistory() {
  $('#hFrom').value = filters.from;
  $('#hTo').value = filters.to;
  $('#hSearch').value = filters.search;
  const select = clear($('#hProject'));
  select.append(h('option', { value: '' }, 'Todos'), ...activeProjects().map((p) => h('option', { value: p.id }, p.name)));
  select.value = filters.project;
  if (select.value !== filters.project) filters.project = '';
  renderEntryTable($('#hTable'), filtered(), { showDate: true });
  renderSummary();
}

export function initHistory() {
  setRange('week');
  $('#hFrom').addEventListener('change', (ev) => {
    filters.from = ev.target.value;
    renderHistory();
  });
  $('#hTo').addEventListener('change', (ev) => {
    filters.to = ev.target.value;
    renderHistory();
  });
  $('#hProject').addEventListener('change', (ev) => {
    filters.project = ev.target.value;
    renderHistory();
  });
  let timer;
  $('#hSearch').addEventListener('input', (ev) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      filters.search = ev.target.value;
      renderEntryTable($('#hTable'), filtered(), { showDate: true });
      renderSummary();
    }, 200);
  });
  $$('#rangeButtons [data-range]').forEach((b) =>
    b.addEventListener('click', () => {
      setRange(b.dataset.range);
      renderHistory();
    })
  );
  $('#btnExportRange').addEventListener('click', () => {
    const list = filtered();
    const dates = list.map((e) => e.date);
    exportCSV(list, filters.from || dates[0] || todayISO(), filters.to || dates[dates.length - 1] || todayISO());
  });
  $('#btnCopyRange').addEventListener('click', () => copyForExcel(filtered()));

  on('entries', (payload) => {
    if (payload?.light) {
      refreshTotals();
      renderSummary();
    } else renderHistory();
  });
  on('projects', renderHistory);
  on('settings', renderSummary);
}
