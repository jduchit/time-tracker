import { norm, splitList } from '../core/text.js';
import { parseCSV } from './csv.js';
import { readXlsx } from './xlsx.js';

/* Importacion de listas de proyectos desde Excel o CSV */

const MAX_IMPORT_BYTES = 10 * 1024 * 1024;
const MAX_PROJECTS = 1000;

export async function readRows(file) {
  if (file.size > MAX_IMPORT_BYTES) throw new Error('El archivo es muy grande (máximo 10 MB).');
  const ext = file.name.split('.').pop().toLowerCase();
  if (ext === 'xls') throw new Error('El formato .xls antiguo no se puede leer. Guárdalo como .xlsx o .csv.');
  if (ext === 'xlsx') return readXlsx(new Uint8Array(await file.arrayBuffer()));
  return parseCSV(await file.text());
}

/*
 * Convierte filas en proyectos
 * Con encabezados usa Proyecto, IdDevOps, Alias y Nombre de la tarea
 * Sin encabezados toma la columna A como nombre y la B como IdDevOps
 * Un reporte de horas anterior tambien sirve, de ahi salen los proyectos y sus tareas mas frecuentes
 */
export function rowsToProjects(rows) {
  if (!rows.length) return [];
  const head = rows[0].map(norm);
  let nameCol = -1;
  let devCol = -1;
  let aliasCol = -1;
  let taskCol = -1;
  head.forEach((c, i) => {
    if (/\b(tarea|task)\b/.test(c)) taskCol = taskCol < 0 ? i : taskCol;
    else if (/\b(proyecto|project)\b/.test(c)) nameCol = nameCol < 0 ? i : nameCol;
    else if (/devops|^id\b/.test(c)) devCol = devCol < 0 ? i : devCol;
    else if (/alias/.test(c)) aliasCol = aliasCol < 0 ? i : aliasCol;
    else if (c === 'nombre' && nameCol < 0) nameCol = i;
  });

  let start = 1;
  if (nameCol < 0) {
    nameCol = 0;
    devCol = rows[0].length > 1 ? 1 : -1;
    aliasCol = -1;
    taskCol = -1;
    start = 0;
  }

  const map = new Map();
  for (const r of rows.slice(start)) {
    const name = String(r[nameCol] ?? '').trim();
    if (!name) continue;
    const key = norm(name);
    if (!map.has(key)) map.set(key, { name, devops: '', aliases: new Set(), tasks: new Map() });
    const item = map.get(key);
    if (devCol >= 0 && !item.devops) item.devops = String(r[devCol] ?? '').trim();
    if (aliasCol >= 0) splitList(r[aliasCol]).forEach((a) => item.aliases.add(a));
    if (taskCol >= 0) {
      const t = String(r[taskCol] ?? '').trim();
      if (t) item.tasks.set(t, (item.tasks.get(t) || 0) + 1);
    }
  }

  return [...map.values()].slice(0, MAX_PROJECTS).map((item) => ({
    name: item.name,
    devops: item.devops,
    aliases: [...item.aliases],
    tasks: [...item.tasks].sort((a, b) => b[1] - a[1]).slice(0, 10).map((x) => x[0])
  }));
}

/* Lista pegada: una linea por proyecto, opcionalmente nombre e IdDevOps separados por punto y coma o tabulacion */
export function linesToProjects(text) {
  return String(text || '')
    .split(/\r?\n/)
    .slice(0, MAX_PROJECTS)
    .map((line) => {
      const [name, devops] = line.split(/[;\t|]/).map((x) => (x || '').trim());
      return { name, devops };
    })
    .filter((p) => p.name);
}
