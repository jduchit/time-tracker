import { cleanText, LIMITS, uid } from './text.js';

/*
 * Esquema de datos y validacion
 * Todo lo que entra (almacenamiento, importaciones, formularios) pasa por estas funciones
 */

export const MODEL_RE = /^[a-z0-9][a-z0-9.\-]{2,60}$/;
export const KEY_RE = /^sk-ant-[A-Za-z0-9_\-]{10,200}$/;
export const MAX_COLUMNS = 30;

/* Datos disponibles para las columnas del CSV */
export const COLUMN_FIELDS = {
  project: 'Proyecto',
  devops: 'IdDevOps',
  task: 'Nombre de la tarea',
  date: 'Fecha',
  description: 'Descripción',
  hours: 'Horas',
  minutes: 'Minutos',
  weekday: 'Día de la semana',
  user: 'Tu nombre',
  fixed: 'Texto fijo',
  empty: 'Vacía'
};

export const DEFAULT_COLUMNS = [
  { field: 'project', header: 'Proyecto' },
  { field: 'devops', header: 'IdDevOps' },
  { field: 'task', header: 'Nombre de la tarea' },
  { field: 'date', header: 'Date' },
  { field: 'description', header: 'Descripción de la entrada de tiempo' },
  { field: 'hours', header: 'Hours' }
];

export const DEFAULTS = Object.freeze({
  appTitle: 'Registro de horas',
  botName: 'Registro',
  userName: '',
  dailyTarget: 8,
  rounding: 0.25,
  separator: ';',
  dateFormat: 'M/DD/YYYY',
  decimalSep: '.',
  decimals: 2,
  columns: DEFAULT_COLUMNS,
  descFallback: true,
  bom: true,
  csvProtect: true,
  fileName: 'reporte-horas_{desde}_{hasta}',
  micEnabled: true,
  autoSend: true,
  voiceReplies: false,
  handsFree: false,
  speechLang: 'es-CO',
  reminderEnabled: false,
  reminderTime: '17:30',
  reminderDays: [1, 2, 3, 4, 5],
  reminderOnlyIfMissing: true,
  aiEnabled: false,
  aiModel: 'claude-haiku-5-5'
});

const TEXT_SETTINGS = ['userName', 'dateFormat', 'fileName', 'speechLang'];

export const cloneColumns = (cols) => cols.map((c) => ({ ...c }));

export function sanitizeColumns(list) {
  if (!Array.isArray(list) || !list.length) return null;
  const cols = list
    .slice(0, MAX_COLUMNS)
    .filter((c) => c && typeof c === 'object' && Object.hasOwn(COLUMN_FIELDS, c.field))
    .map((c) => {
      const col = { field: c.field, header: cleanText(c.header, 80) };
      if (c.field === 'fixed') col.value = cleanText(c.value, 100);
      return col;
    });
  return cols.length ? cols : null;
}

export function sanitizeSettings(raw) {
  const out = { ...DEFAULTS, columns: cloneColumns(DEFAULT_COLUMNS), reminderDays: [...DEFAULTS.reminderDays] };
  if (!raw || typeof raw !== 'object') return out;

  for (const k of Object.keys(DEFAULTS)) {
    if (k === 'columns') {
      const cols = sanitizeColumns(raw.columns);
      if (cols) out.columns = cols;
      // Version anterior: seis encabezados fijos
      else if (Array.isArray(raw.headers) && raw.headers.length === 6) {
        out.columns = DEFAULT_COLUMNS.map((c, i) => ({ ...c, header: cleanText(raw.headers[i], 80) }));
      }
    } else if (k === 'reminderDays') {
      if (Array.isArray(raw.reminderDays)) {
        out.reminderDays = [...new Set(raw.reminderDays.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))];
      }
    } else if (typeof raw[k] === typeof DEFAULTS[k]) {
      out[k] = raw[k];
    }
  }

  if (!/^\d{2}:\d{2}$/.test(out.reminderTime)) out.reminderTime = DEFAULTS.reminderTime;
  if (![';', ',', 'tab'].includes(out.separator)) out.separator = DEFAULTS.separator;
  if (!['.', ','].includes(out.decimalSep)) out.decimalSep = DEFAULTS.decimalSep;
  if (![0, 1, 2].includes(out.decimals)) out.decimals = DEFAULTS.decimals;
  if (![0, 0.1, 0.25, 0.5].includes(out.rounding)) out.rounding = DEFAULTS.rounding;
  out.dailyTarget = Number.isFinite(out.dailyTarget) ? Math.min(24, Math.max(0, out.dailyTarget)) : DEFAULTS.dailyTarget;
  if (!MODEL_RE.test(out.aiModel)) out.aiModel = DEFAULTS.aiModel;
  for (const k of TEXT_SETTINGS) out[k] = cleanText(out[k], 120) || (k === 'userName' ? '' : DEFAULTS[k]);
  // El nombre de la app y del asistente ya no se personalizan, se descarta lo que hubiera guardado
  out.appTitle = DEFAULTS.appTitle;
  out.botName = DEFAULTS.botName;
  return out;
}

const safeId = (v) => String(v ?? '').replace(/[^a-z0-9_-]/gi, '').slice(0, 40);

export function sanitizeProject(p) {
  if (!p || typeof p !== 'object') return null;
  const name = cleanText(p.name, LIMITS.name);
  if (!name) return null;
  return {
    id: safeId(p.id) || uid(),
    name,
    devops: cleanText(p.devops, LIMITS.devops),
    aliases: Array.isArray(p.aliases) ? p.aliases.map((a) => cleanText(a, LIMITS.alias)).filter(Boolean).slice(0, 20) : [],
    tasks: Array.isArray(p.tasks) ? p.tasks.map((t) => cleanText(t, LIMITS.task)).filter(Boolean).slice(0, 30) : [],
    active: p.active !== false
  };
}

export function sanitizeEntry(e) {
  if (!e || typeof e !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(e.date)) return null;
  const hours = Number(e.hours);
  return {
    id: safeId(e.id) || uid(),
    date: e.date,
    projectId: safeId(e.projectId),
    project: cleanText(e.project, LIMITS.name),
    devops: cleanText(e.devops, LIMITS.devops),
    task: cleanText(e.task, LIMITS.task),
    description: cleanText(e.description, LIMITS.description),
    hours: Number.isFinite(hours) && hours >= 0 && hours <= 24 ? hours : 0
  };
}
