import { S, saveProjects, saveEntries } from '../core/state.js';
import { emit } from '../core/events.js';
import { sanitizeProject } from '../core/schema.js';
import { norm, uid } from '../core/text.js';
import { addDays, todayISO } from '../core/dates.js';

/* Operaciones sobre proyectos */

export const byName = (a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' });

export const activeProjects = () => S.projects.filter((p) => p.active).sort(byName);

export const projectById = (id) => S.projects.find((p) => p.id === id) || null;

export function projectByName(name) {
  const n = norm(name);
  return n ? S.projects.find((p) => norm(p.name) === n) || null : null;
}

/* Tareas conocidas de un proyecto: las definidas y las mas usadas en el historial */
export function tasksForProject(projectId) {
  const p = projectById(projectId);
  const count = new Map();
  for (const e of S.entries) if (e.projectId === projectId && e.task) count.set(e.task, (count.get(e.task) || 0) + 1);
  const fromHistory = [...count].sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  return [...new Set([...(p ? p.tasks : []), ...fromHistory])];
}

/* Proyectos mas usados en los ultimos 30 dias, completando con los activos */
export function frequentProjects(limit = 4) {
  const since = addDays(todayISO(), -30);
  const count = new Map();
  for (const e of S.entries) if (e.date >= since && e.projectId) count.set(e.projectId, (count.get(e.projectId) || 0) + 1);
  const active = activeProjects();
  const activeIds = new Set(active.map((p) => p.id));
  const ids = [...count].sort((a, b) => b[1] - a[1]).map((x) => x[0]).filter((id) => activeIds.has(id));
  for (const p of active) if (ids.length < limit && !ids.includes(p.id)) ids.push(p.id);
  return ids.slice(0, limit).map(projectById);
}

/* Devuelve el proyecto creado o un mensaje de error */
export function addProject(raw) {
  const p = sanitizeProject(raw);
  if (!p) return { error: 'Escribe el nombre del proyecto.' };
  if (projectByName(p.name)) return { error: 'Ese proyecto ya existe.' };
  const project = { ...p, id: uid() };
  S.projects.push(project);
  saveProjects();
  emit('projects');
  return { project };
}

export function updateProject(id, raw, active) {
  const p = projectById(id);
  const v = sanitizeProject(raw);
  if (!p || !v) return { error: 'Escribe el nombre del proyecto.' };
  const dup = projectByName(v.name);
  if (dup && dup.id !== id) return { error: 'Ya existe un proyecto con ese nombre.' };
  const oldDevops = p.devops;
  Object.assign(p, { name: v.name, devops: v.devops, aliases: v.aliases, tasks: v.tasks, active });
  // Los registros guardan una copia del nombre, se actualiza para mantener el reporte coherente
  for (const e of S.entries) {
    if (e.projectId !== id) continue;
    e.project = p.name;
    if (e.devops === oldDevops) e.devops = p.devops;
  }
  saveProjects();
  saveEntries();
  emit('projects');
  emit('entries');
  return { project: p };
}

export function setProjectActive(id, active) {
  const p = projectById(id);
  if (!p) return;
  p.active = active;
  saveProjects();
  emit('projects');
}

export function removeProject(id) {
  S.projects = S.projects.filter((x) => x.id !== id);
  saveProjects();
  emit('projects');
}

export const entriesUsingProject = (id) => S.entries.filter((e) => e.projectId === id).length;

/* Combina proyectos importados con los existentes, sin duplicar */
export function mergeProjects(list, { keepIds = false } = {}) {
  let added = 0;
  let updated = 0;
  for (const raw of list) {
    const inc = sanitizeProject(raw);
    if (!inc) continue;
    const ex = projectByName(inc.name);
    if (!ex) {
      const id = keepIds && !projectById(inc.id) ? inc.id : uid();
      S.projects.push({ ...inc, id });
      added++;
      continue;
    }
    let changed = false;
    if (!ex.devops && inc.devops) {
      ex.devops = inc.devops;
      changed = true;
    }
    for (const a of inc.aliases) {
      if (!ex.aliases.some((x) => norm(x) === norm(a))) {
        ex.aliases.push(a);
        changed = true;
      }
    }
    for (const t of inc.tasks) {
      if (ex.tasks.length < 15 && !ex.tasks.some((x) => norm(x) === norm(t))) {
        ex.tasks.push(t);
        changed = true;
      }
    }
    if (changed) updated++;
  }
  saveProjects();
  emit('projects');
  return { added, updated };
}
