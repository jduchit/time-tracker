import { S, replaceState } from '../core/state.js';
import { sanitizeSettings, sanitizeProject, sanitizeEntry } from '../core/schema.js';
import { download } from '../core/dom.js';
import { todayISO } from '../core/dates.js';
import { projectById, projectByName } from '../domain/projects.js';

/*
 * Respaldo e intercambio de configuracion en JSON
 * La clave de API nunca se incluye
 */

const MAX_BACKUP_BYTES = 5 * 1024 * 1024;
const MAX_PROJECTS = 1000;
const MAX_ENTRIES = 100000;

export function exportBackup(full) {
  const data = {
    tipo: full ? 'registro-horas-respaldo' : 'registro-horas-config',
    version: 1,
    exportado: new Date().toISOString(),
    settings: S.settings,
    projects: S.projects
  };
  if (full) data.entries = S.entries;
  const prefix = full ? 'respaldo-registro-horas_' : 'configuracion-registro-horas_';
  download(JSON.stringify(data, null, 2), prefix + todayISO() + '.json', 'application/json');
}

/* Lee y valida un archivo, devuelve un plan de importacion que se aplica con applyImport */
export async function readBackup(file) {
  if (file.size > MAX_BACKUP_BYTES) throw new Error('El archivo es muy grande (máximo 5 MB).');
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }
  if (!data || typeof data !== 'object' || !/^registro-horas-/.test(String(data.tipo || ''))) {
    throw new Error('El archivo no es una configuración de esta aplicación.');
  }
  const projects = (Array.isArray(data.projects) ? data.projects.slice(0, MAX_PROJECTS) : []).map(sanitizeProject).filter(Boolean);
  const entries = (Array.isArray(data.entries) ? data.entries.slice(0, MAX_ENTRIES) : []).map(sanitizeEntry).filter(Boolean);
  const known = new Set(S.entries.map((e) => e.id));
  return {
    settings: data.settings ? sanitizeSettings(data.settings) : null,
    projects,
    entries,
    newEntries: entries.filter((e) => !known.has(e.id))
  };
}

export function applyImport(plan) {
  const projects = [...S.projects];
  let updated = 0;
  for (const p of plan.projects) {
    const existing = projectByName(p.name);
    if (!existing) {
      // Se conserva el id para que los registros del respaldo sigan enlazados
      projects.push(projectById(p.id) ? { ...p, id: p.id + '-' + projects.length } : p);
      continue;
    }
    const before = JSON.stringify(existing);
    if (!existing.devops && p.devops) existing.devops = p.devops;
    for (const a of p.aliases) if (!existing.aliases.includes(a)) existing.aliases.push(a);
    for (const t of p.tasks) if (existing.tasks.length < 15 && !existing.tasks.includes(t)) existing.tasks.push(t);
    if (JSON.stringify(existing) !== before) updated++;
  }
  replaceState({
    settings: plan.settings || S.settings,
    projects,
    entries: [...S.entries, ...plan.newEntries]
  });
  return { updated, newEntries: plan.newEntries.length };
}
