import { S, saveEntries } from '../core/state.js';
import { emit } from '../core/events.js';
import { cleanText, LIMITS, uid } from '../core/text.js';
import { projectById } from './projects.js';

/* Operaciones sobre registros de horas */

/* Redondea segun la configuracion (por ejemplo a 0.25 h) */
export function roundH(n) {
  const r = +S.settings.rounding;
  const v = r > 0 ? Math.round(n / r) * r : n;
  return Math.round(v * 100) / 100;
}

export const dayEntries = (day = S.day) => S.entries.filter((e) => e.date === day);

export const entriesBetween = (from, to) => S.entries.filter((e) => e.date >= from && e.date <= to);

/* Orden por fecha conservando el orden de ingreso dentro del mismo dia */
export function sortEntries(list) {
  return list
    .map((e, i) => [e, i])
    .sort((a, b) => a[0].date.localeCompare(b[0].date) || a[1] - b[1])
    .map((x) => x[0]);
}

/* Crea registros a partir de filas { projectId, task, description, hours } */
export function addEntries(rows, date = S.day) {
  const created = rows.map((row) => {
    const p = projectById(row.projectId);
    return {
      id: uid(),
      date: row.date || date,
      projectId: p ? p.id : '',
      project: p ? p.name : '',
      devops: p ? p.devops : '',
      task: cleanText(row.task, LIMITS.task),
      description: cleanText(row.description, LIMITS.description),
      hours: Math.min(24, Math.max(0, roundH(+row.hours || 0)))
    };
  });
  S.entries.push(...created);
  saveEntries();
  emit('entries');
  return created;
}

/*
 * Edita un campo
 * Devuelve false si el valor no es valido
 * Los cambios de texto y horas solo refrescan totales, los de fecha redibujan todo
 */
export function updateEntry(id, field, value) {
  const e = S.entries.find((x) => x.id === id);
  if (!e) return false;
  let light = true;
  if (field === 'hours') {
    const n = parseFloat(String(value).replace(',', '.'));
    if (!(n >= 0 && n <= 24)) return false;
    e.hours = roundH(n);
  } else if (field === 'projectId') {
    const p = projectById(value);
    e.projectId = p ? p.id : '';
    e.project = p ? p.name : '';
    e.devops = p ? p.devops : '';
  } else if (field === 'date') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    e.date = value;
    light = false;
  } else if (field === 'task' || field === 'description' || field === 'devops') {
    e[field] = cleanText(value, LIMITS[field]);
  } else {
    return false;
  }
  saveEntries();
  emit('entries', { light });
  return true;
}

export function removeEntries(ids) {
  const set = new Set(ids);
  const removed = S.entries.filter((e) => set.has(e.id));
  S.entries = S.entries.filter((e) => !set.has(e.id));
  saveEntries();
  emit('entries');
  return removed;
}

export const entryById = (id) => S.entries.find((e) => e.id === id) || null;
