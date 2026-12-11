import { S } from '../core/state.js';
import { formatDate, dateOf } from '../core/dates.js';
import { capitalize } from '../core/text.js';
import { download, safeFileName, toast } from '../core/dom.js';
import { sortEntries } from '../domain/entries.js';

/* Generacion y lectura de CSV */

const BOM = '\uFEFF';
const NUMERIC_FIELDS = new Set(['date', 'hours', 'minutes', 'empty']);

const separator = () => (S.settings.separator === 'tab' ? '\t' : S.settings.separator);

/*
 * Escapa una celda
 * protect antepone un apostrofo a textos que Excel interpretaria como formula (= + - @)
 */
function cell(value, sep, protect) {
  let s = String(value ?? '');
  if (protect && S.settings.csvProtect && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  if (s.includes(sep) || /["\r\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
  return s;
}

function hoursValue(n) {
  const s = (+n || 0).toFixed(+S.settings.decimals);
  return S.settings.decimalSep === ',' ? s.replace('.', ',') : s;
}

function columnValue(entry, col) {
  switch (col.field) {
    case 'project':
      return entry.project;
    case 'devops':
      return entry.devops;
    case 'task':
      return entry.task;
    case 'date':
      return formatDate(entry.date, S.settings.dateFormat);
    case 'description':
      return entry.description || (S.settings.descFallback ? entry.task : '');
    case 'hours':
      return hoursValue(entry.hours);
    case 'minutes':
      return String(Math.round((+entry.hours || 0) * 60));
    case 'weekday':
      return capitalize(dateOf(entry.date).toLocaleDateString('es', { weekday: 'long' }));
    case 'user':
      return S.settings.userName;
    case 'fixed':
      return col.value || '';
    default:
      return '';
  }
}

export function buildCSV(list, sep = separator()) {
  const cols = S.settings.columns;
  const lines = [cols.map((c) => cell(c.header, sep, true)).join(sep)];
  for (const e of list) lines.push(cols.map((c) => cell(columnValue(e, c), sep, !NUMERIC_FIELDS.has(c.field))).join(sep));
  return lines.join('\r\n') + '\r\n';
}

export function exportCSV(list, from, to) {
  if (!list.length) {
    toast('No hay registros en ese rango.', 'error');
    return false;
  }
  const name = safeFileName(S.settings.fileName.replace(/\{desde\}/g, from).replace(/\{hasta\}/g, to)) + '.csv';
  download((S.settings.bom ? BOM : '') + buildCSV(sortEntries(list)), name, 'text/csv;charset=utf-8');
  toast(`CSV descargado (${list.length} registros).`);
  return true;
}

/* Copia como texto separado por tabulaciones, que Excel pega en columnas */
export async function copyForExcel(list) {
  if (!list.length) {
    toast('No hay registros para copiar.', 'error');
    return false;
  }
  const text = buildCSV(sortEntries(list), '\t');
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    toast('El navegador no permitió copiar. Usa la descarga del CSV.', 'error');
    return false;
  }
  toast(`Copiado: ${list.length} registros. Pégalo en Excel.`);
  return true;
}

/* Lee un CSV detectando el separador (punto y coma, coma o tabulacion) */
export function parseCSV(text) {
  text = text.replace(/^\uFEFF/, '');
  const first = text.split(/\r?\n/, 1)[0] || '';
  const counts = { ';': 0, ',': 0, '\t': 0 };
  let quoted = false;
  for (const c of first) {
    if (c === '"') quoted = !quoted;
    else if (!quoted && c in counts) counts[c]++;
  }
  const [topSep, topCount] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  const sep = topCount ? topSep : ',';

  const rows = [];
  let row = [];
  let value = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          value += '"';
          i++;
        } else inQuotes = false;
      } else value += c;
    } else if (c === '"') inQuotes = true;
    else if (c === sep) {
      row.push(value);
      value = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(value);
      rows.push(row);
      row = [];
      value = '';
    } else value += c;
  }
  if (value || row.length) {
    row.push(value);
    rows.push(row);
  }
  return rows.filter((r) => r.some((x) => String(x).trim()));
}
