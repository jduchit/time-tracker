import { S } from '../core/state.js';
import { capitalize, norm } from '../core/text.js';
import { todayISO, dayRef } from '../core/dates.js';
import { fmtHs, sumH } from '../core/format.js';
import { activeProjects, frequentProjects, projectById, projectByName, tasksForProject } from '../domain/projects.js';
import { addEntries, dayEntries, roundH } from '../domain/entries.js';
import { findHours, toNum } from '../parser/hours.js';
import { extractDate } from '../parser/dates.js';
import { buildMatcher, cleanTask } from '../parser/activities.js';
import { session, botSay, items } from './session.js';
import { pick, SAVED_ONE, savedMany, ASK_MORE, dayStatus } from './phrases.js';

/*
 * Flujo de preguntas
 * Las actividades completas se guardan y por cada una incompleta se pregunta lo que falta
 * en este orden: horas, proyecto, tarea
 */

export const AFTER_SAVE_CHIPS = [
  { label: 'Listo por hoy', send: 'listo' },
  { label: 'Deshacer', send: 'deshacer' }
];

const needsProject = () => S.projects.length > 0;

const isComplete = (r) => r.hours > 0 && !!r.task && (!needsProject() || !!r.projectId || r.noProject);

export const rowLabel = (r) => (r.task ? `«${r.task}»` : 'esa actividad');

/* Arma la pregunta para la primera actividad incompleta y la deja abierta */
export function askNext() {
  const r = session.queue[0];
  if (!r) return null;

  if (!(r.hours > 0)) {
    session.pending = { field: 'hours', row: r };
    return {
      text: pick([`¿Cuánto tiempo le dedicaste a ${rowLabel(r)}?`, `¿Y cuánto te tomó ${rowLabel(r)}?`, `${capitalize(rowLabel(r))}: ¿cuánto tiempo fue?`]),
      chips: ['0.5', '1', '1.5', '2', '4']
        .map((x) => ({ label: x.replace('.', ',') + ' h', send: x + ' h' }))
        .concat([{ label: 'Descartar', send: 'descartar' }])
    };
  }

  if (needsProject() && !r.projectId && !r.noProject) {
    const options = (r.candidates.length ? r.candidates.map(projectById) : frequentProjects(4)).filter(Boolean);
    session.pending = { field: 'project', row: r, options };
    const label = `${capitalize(rowLabel(r))} (${fmtHs(r.hours)})`;
    return {
      text: r.candidates.length
        ? `${label} puede ir en más de un proyecto. ¿En cuál lo pongo?`
        : pick([`¿A qué proyecto va ${rowLabel(r)} (${fmtHs(r.hours)})?`, `${label}: ¿en qué proyecto lo pongo?`]),
      chips: options
        .map((p) => ({ label: p.name, send: p.name }))
        .concat([{ label: 'Ver todos', send: 'ver todos' }, { label: 'Sin proyecto', send: 'sin proyecto' }])
    };
  }

  if (!r.task) {
    const p = projectById(r.projectId);
    session.pending = { field: 'task', row: r };
    return {
      text: `¿Qué hiciste${p ? ' en ' + p.name : ''} (${fmtHs(r.hours)})?`,
      chips: (p ? tasksForProject(p.id).slice(0, 4) : []).map((t) => ({ label: t, send: t }))
    };
  }
  return null;
}

/* Guarda lo completo y pregunta por lo siguiente */
export function advance(prefix = []) {
  const complete = session.queue.filter(isComplete);
  session.queue = session.queue.filter((r) => !isComplete(r));
  const saved = complete.length ? addEntries(complete) : [];
  const parts = [...prefix];
  let chips = [];

  if (saved.length) {
    session.lastBatch = saved.map((e) => e.id);
    const day = saved[0].date;
    const otherDay = day !== todayISO() ? ` (${dayRef(day)})` : '';
    const head = saved.length === 1 ? pick(SAVED_ONE) : pick(savedMany(saved.length));
    parts.push(otherDay ? head.replace(/:$/, otherDay + ':') : head, items(saved), dayStatus(day));
  }

  session.pending = null;
  if (session.queue.length) {
    const q = askNext();
    parts.push(q.text);
    chips = q.chips;
  } else if (saved.length) {
    const total = sumH(dayEntries(saved[0].date));
    const target = +S.settings.dailyTarget || 0;
    if (target && total >= target) {
      parts.push(pick(['¿Lo dejamos así o falta algo?', '¿Cerramos el día?']));
      chips = [{ label: 'Listo, descargar CSV', send: 'listo y descargar' }, { label: 'Deshacer', send: 'deshacer' }];
    } else {
      parts.push(pick(ASK_MORE));
      chips = AFTER_SAVE_CHIPS;
    }
  }
  if (parts.length) botSay(parts, chips);
}

function resolveProject(text, n) {
  const options = session.pending.options || [];
  if (/^\d{1,3}$/.test(n) && options[+n - 1]) return options[+n - 1];
  const exact = projectByName(text);
  if (exact) return exact;
  const m = buildMatcher()(text);
  if (m.project) return m.project;
  if (n.length >= 3) {
    const hits = activeProjects().filter((p) => norm(p.name).includes(n) || p.aliases.some((a) => norm(a) === n));
    if (hits.length === 1) return hits[0];
    if (hits.length > 1) return { many: hits };
  }
  if (m.ambiguous) return { many: m.ambiguous };
  return null;
}

/* Intenta usar el mensaje como respuesta a la pregunta abierta, devuelve true si lo fue */
export function answerPending(text, n) {
  const { field, row } = session.pending;

  if (/^(descartar|descarta|cancelar|cancela|olvidalo|olvida eso|no importa|saltar|omitir)$/.test(n)) {
    session.queue = session.queue.filter((x) => x !== row);
    advance([`Ok, dejé por fuera ${rowLabel(row)}.`]);
    return true;
  }

  if (field === 'hours') {
    const hm = findHours(text) || (/^\s*\d+(?:[.,]\d+)?\s*$/.test(text) ? { hours: toNum(text.trim()) } : null);
    if (hm && hm.hours > 0 && hm.hours <= 24) {
      row.hours = roundH(hm.hours);
      advance();
      return true;
    }
    return false;
  }

  // Un mensaje con horas o con fecha es una actividad nueva, no la respuesta
  if (findHours(text) || extractDate(text).date) return false;

  if (field === 'project') {
    if (/^(sin proyecto|ninguno|ninguna|ningun proyecto|no tiene)$/.test(n)) {
      row.noProject = true;
      advance();
      return true;
    }
    if (/^(ver todos|todos|lista|ver lista|cuales hay|ver proyectos)$/.test(n)) {
      session.pending.options = activeProjects();
      botSay(['Estos son tus proyectos. Dime el número o el nombre:', { list: session.pending.options.map((p) => p.name) }]);
      return true;
    }
    const res = resolveProject(text, n);
    if (res?.many) {
      session.pending.options = res.many;
      botSay(
        ['Hay varios que coinciden. ¿Cuál es?', { list: res.many.map((p) => p.name) }],
        res.many.slice(0, 6).map((p) => ({ label: p.name, send: p.name }))
      );
      return true;
    }
    if (res) {
      row.projectId = res.id;
      advance();
      return true;
    }
    return false;
  }

  if (field === 'task') {
    const task = cleanTask(text);
    if (task) {
      row.task = task;
      advance();
      return true;
    }
  }
  return false;
}

/* Pista cuando la respuesta no sirvio */
export function pendingHint() {
  const f = session.pending?.field;
  if (f === 'hours') return 'Perdona, no capté el tiempo. Dímelo así: «1 hora» o «30 minutos».';
  if (f === 'project') return 'Mmm, no reconocí ese proyecto. Dime el nombre o el número, o escribe «ver todos».';
  return 'Dime brevemente qué hiciste.';
}
