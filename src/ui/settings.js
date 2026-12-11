import { S, saveSettings, getApiKey, setApiKey, isKeyRemembered, wipeAll } from '../core/state.js';
import { on } from '../core/events.js';
import { $, $$, h, clear, toast, confirmBox } from '../core/dom.js';
import { cleanText } from '../core/text.js';
import { todayISO } from '../core/dates.js';
import { DEFAULTS, DEFAULT_COLUMNS, COLUMN_FIELDS, MAX_COLUMNS, MODEL_RE, cloneColumns } from '../core/schema.js';
import { sortEntries } from '../domain/entries.js';
import { buildCSV } from '../io/csv.js';
import { downloadIcs, DAY_LETTERS, DAY_NAMES } from '../io/ics.js';
import { exportBackup, readBackup, applyImport } from '../io/backup.js';
import { canDictate } from '../services/voice.js';
import { requestNotificationPermission } from '../services/reminder.js';
import { resetSession } from '../chat/session.js';
import { greet } from '../chat/commands.js';

/* Vista Configuracion */

const SAMPLE = [
  { project: 'Proyecto de ejemplo', devops: '1234', task: 'Reunión de seguimiento', description: '', date: todayISO(), hours: 1.5 },
  { project: 'Proyecto de ejemplo', devops: '1234', task: 'Documentación', description: 'Acta de inicio', date: todayISO(), hours: 2 }
];

function renderPreview() {
  const sample = S.entries.length ? sortEntries(S.entries).slice(-2) : SAMPLE;
  $('#csvPreview').textContent = buildCSV(sample);
  $('#sepWarning').hidden = !(S.settings.separator === ',' && S.settings.decimalSep === ',');
  const f = S.settings.dateFormat;
  $('#cDate').setAttribute('aria-invalid', String(!(/Y/.test(f) && /M/.test(f) && /D/.test(f))));
}

/* ---- Editor de columnas ---- */

function saveColumns() {
  saveSettings({ silent: true });
  renderPreview();
}

function renderColumns() {
  const list = clear($('#colsList'));
  const cols = S.settings.columns;
  cols.forEach((c, i) => {
    const n = i + 1;
    const header = h('input', {
      type: 'text',
      value: c.header,
      maxLength: 80,
      placeholder: 'Encabezado',
      'aria-label': `Encabezado de la columna ${n}`,
      oninput: (ev) => {
        c.header = cleanText(ev.target.value, 80);
        saveColumns();
      }
    });
    const field = h('select', { 'aria-label': `Dato de la columna ${n}` }, Object.entries(COLUMN_FIELDS).map(([k, label]) => h('option', { value: k }, label)));
    field.value = c.field;
    field.addEventListener('change', () => {
      c.field = field.value;
      if (c.field === 'fixed') c.value = c.value || '';
      else delete c.value;
      if (!c.header) c.header = COLUMN_FIELDS[c.field];
      saveColumns();
      renderColumns();
    });
    const fixedValue =
      c.field === 'fixed' &&
      h('input', {
        type: 'text',
        value: c.value || '',
        maxLength: 100,
        placeholder: 'Texto que irá en todas las filas',
        'aria-label': `Texto fijo de la columna ${n}`,
        oninput: (ev) => {
          c.value = cleanText(ev.target.value, 100);
          saveColumns();
        }
      });
    const move = (delta) => {
      const j = i + delta;
      [cols[i], cols[j]] = [cols[j], cols[i]];
      saveColumns();
      renderColumns();
      $$('#colsList .c-head input')[j]?.focus();
    };
    const action = (label, symbol, disabled, onclick) =>
      h('button', { type: 'button', class: 'btn sm ghost', title: label, 'aria-label': `${label} columna ${n}`, disabled, onclick }, symbol);

    list.append(
      h(
        'li',
        { class: 'col-row' },
        h('span', { class: 'num' }, String(n)),
        h('div', { class: 'c-head' }, header),
        h('div', { class: 'c-field' }, field),
        fixedValue && h('div', { class: 'c-val' }, fixedValue),
        h(
          'div',
          { class: 'c-act' },
          action('Subir', '↑', i === 0, () => move(-1)),
          action('Bajar', '↓', i === cols.length - 1, () => move(1)),
          action('Quitar', '×', cols.length === 1, () => {
            cols.splice(i, 1);
            saveColumns();
            renderColumns();
          })
        )
      )
    );
  });
  $('#btnAddCol').disabled = cols.length >= MAX_COLUMNS;
}

/* ---- Campos simples enlazados con data-setting ---- */

function readField(el) {
  const key = el.dataset.setting;
  if (el.type === 'checkbox') return el.checked;
  if (typeof DEFAULTS[key] === 'number') {
    const v = parseFloat(el.value);
    return Number.isFinite(v) ? v : undefined;
  }
  return cleanText(el.value, 120) || (key === 'userName' ? '' : DEFAULTS[key]);
}

function bindFields() {
  for (const el of $$('[data-setting]')) {
    const evt = el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'time' ? 'change' : 'input';
    el.addEventListener(evt, async () => {
      const key = el.dataset.setting;
      const value = readField(el);
      if (value === undefined) return;
      if (key === 'aiModel' && !MODEL_RE.test(value)) {
        el.setAttribute('aria-invalid', 'true');
        return;
      }
      el.removeAttribute('aria-invalid');
      S.settings[key] = value;
      saveSettings();
      renderPreview();
      if (key === 'reminderEnabled' && value) {
        const permission = await requestNotificationPermission();
        if (permission !== 'granted') toast('Sin permiso de notificaciones: el aviso aparecerá solo dentro de la página.');
      }
    });
  }
}

function renderFields() {
  for (const el of $$('[data-setting]')) {
    const v = S.settings[el.dataset.setting];
    if (el.type === 'checkbox') el.checked = !!v;
    else el.value = String(v);
  }
  $$('[data-day]').forEach((el) => {
    el.checked = S.settings.reminderDays.includes(+el.dataset.day);
  });
  $('#cKey').value = getApiKey();
  $('#cKeyRemember').checked = isKeyRemembered();
}

/* ---- Indice lateral: desplaza a la seccion y marca la visible ---- */

function bindSectionNav() {
  const nav = $('#settingsNav');
  const buttons = $$('[data-target]', nav);
  buttons.forEach((b) => b.addEventListener('click', () => $('#' + b.dataset.target).scrollIntoView({ behavior: 'smooth', block: 'start' })));
  if (!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(
    (items) => {
      const visible = items.filter((x) => x.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (!visible) return;
      for (const b of buttons) {
        const active = b.dataset.target === visible.target.id;
        b.setAttribute('aria-current', String(active));
        if (active && getComputedStyle(nav).flexDirection === 'row') b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    },
    { rootMargin: '-20% 0px -70% 0px' }
  );
  $$('.cfg').forEach((section) => io.observe(section));
}

/* ---- Datos y respaldo ---- */

async function importFile(file) {
  try {
    const plan = await readBackup(file);
    const msg =
      `Se aplicará la configuración del archivo.\nProyectos en el archivo: ${plan.projects.length} (se combinan con los tuyos).` +
      (plan.entries.length ? `\nRegistros nuevos: ${plan.newEntries.length} de ${plan.entries.length}.` : '');
    if (!(await confirmBox('Importar', msg, 'Importar'))) return;
    const res = applyImport(plan);
    renderAll();
    toast(`Importado. Proyectos actualizados: ${res.updated}. Registros nuevos: ${res.newEntries}.`);
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function wipe() {
  const ok = await confirmBox(
    'Borrar todos los datos',
    'Se eliminarán proyectos, registros, configuración y la clave de API de este navegador. No se puede deshacer.\n\nSi quieres conservarlos, haz antes un respaldo completo.',
    'Borrar todo',
    true
  );
  if (!ok) return;
  wipeAll();
  resetSession();
  renderAll();
  greet();
  toast('Datos borrados.');
}

function renderAll() {
  renderFields();
  renderColumns();
  renderPreview();
}

export function initSettings() {
  const daysBox = $('#remDays');
  [1, 2, 3, 4, 5, 6, 0].forEach((d) =>
    daysBox.append(h('label', { title: DAY_NAMES[d] }, h('input', { type: 'checkbox', 'data-day': d, 'aria-label': DAY_NAMES[d] }), DAY_LETTERS[d]))
  );
  daysBox.addEventListener('change', () => {
    S.settings.reminderDays = $$('[data-day]').filter((x) => x.checked).map((x) => +x.dataset.day);
    saveSettings();
  });

  $('#voiceNote').textContent = canDictate
    ? 'El dictado usa el reconocimiento de voz del navegador y funciona sin clave de API: en Chrome y Edge el audio lo procesa el servicio de voz del navegador, fuera de esta página. En Brave el dictado no está disponible. La lectura en voz alta se hace en tu equipo.'
    : 'Este navegador no tiene reconocimiento de voz. Funciona en Chrome y Edge, también en el celular.';

  bindFields();
  bindSectionNav();

  $('#btnAddCol').addEventListener('click', () => {
    if (S.settings.columns.length >= MAX_COLUMNS) return;
    S.settings.columns.push({ field: 'fixed', header: 'Nueva columna', value: '' });
    saveColumns();
    renderColumns();
    $$('#colsList .c-head input').pop()?.select();
  });
  $('#btnResetCols').addEventListener('click', async () => {
    const ok = await confirmBox('Restablecer columnas', 'Las columnas vuelven a las seis originales: Proyecto, IdDevOps, Nombre de la tarea, Date, Descripción y Hours.', 'Restablecer');
    if (!ok) return;
    S.settings.columns = cloneColumns(DEFAULT_COLUMNS);
    saveColumns();
    renderColumns();
  });

  $('#btnIcs').addEventListener('click', () => {
    downloadIcs();
    toast(/^https?:$/.test(location.protocol) ? 'Evento descargado. Ábrelo para agregarlo a tu calendario.' : 'Evento descargado. Publica la página para que el evento incluya el enlace.');
  });

  $('#cKey').addEventListener('change', (ev) => {
    if (!setApiKey(ev.target.value, $('#cKeyRemember').checked)) toast('Esa clave no tiene el formato esperado (sk-ant-…). No se guardó.', 'error');
  });
  $('#cKeyRemember').addEventListener('change', (ev) => setApiKey($('#cKey').value, ev.target.checked));

  $('#btnExportConfig').addEventListener('click', () => exportBackup(false));
  $('#btnBackup').addEventListener('click', () => exportBackup(true));
  $('#cImport').addEventListener('change', async (ev) => {
    const file = ev.target.files[0];
    if (file) await importFile(file);
    ev.target.value = '';
  });
  $('#btnWipe').addEventListener('click', wipe);

  on('entries', renderPreview);
  renderAll();
}
