import { S } from '../core/state.js';
import { norm, tokens, hasPhrase, capitalize } from '../core/text.js';
import { activeProjects, tasksForProject } from '../domain/projects.js';
import { roundH } from '../domain/entries.js';
import { findHours } from './hours.js';

/*
 * Interprete local de actividades
 * Convierte texto libre en filas { projectId, task, description, hours, candidates } sin servicios externos
 */

/*
 * Divide el texto en actividades
 * Saltos de linea y punto y coma siempre separan
 * Comas, puntos e "y" solo separan si ambos lados tienen horas
 */
export function splitActivities(text) {
  const parts = String(text).split(
    /(\r?\n|;|\.\s+|,\s+|\s+y\s+(?:luego\s+|despu[eé]s\s+)?|\s+luego\s+|\s+despu[eé]s\s+|\s+tambi[eé]n\s+)/i
  );
  const out = [];
  let cur = parts[0] || '';
  for (let i = 1; i < parts.length; i += 2) {
    const sep = parts[i];
    const seg = parts[i + 1] || '';
    const hard = /\n|;/.test(sep);
    if (!seg.trim()) {
      if (hard && cur.trim()) {
        out.push(cur.trim());
        cur = '';
      }
      continue;
    }
    if (hard || (findHours(cur) && findHours(seg))) {
      if (cur.trim()) out.push(cur.trim());
      cur = seg;
    } else {
      cur = cur + sep + seg;
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/*
 * Construye el reconocedor de proyectos
 * Prioridad: alias, IdDevOps, nombre completo, tareas conocidas, palabras distintivas del nombre
 * Las palabras que aparecen en muchos proyectos pesan menos (ponderacion tipo idf)
 */
export function buildMatcher() {
  const projs = activeProjects();
  const total = projs.length || 1;
  const df = new Map();
  const nameTokens = projs.map((p) => {
    const t = [...new Set(tokens(p.name))];
    t.forEach((x) => df.set(x, (df.get(x) || 0) + 1));
    return t;
  });

  // Tareas conocidas y el proyecto donde mas se usan
  const ids = new Set(projs.map((p) => p.id));
  const usage = new Map();
  const addTask = (task, pid, weight) => {
    const n = norm(task);
    if (n.length < 4) return;
    if (!usage.has(n)) usage.set(n, new Map());
    const m = usage.get(n);
    m.set(pid, (m.get(pid) || 0) + weight);
  };
  for (const e of S.entries) if (ids.has(e.projectId)) addTask(e.task, e.projectId, 1);
  for (const p of projs) for (const t of p.tasks) addTask(t, p.id, 3);
  const knownTasks = [];
  for (const [n, m] of usage) {
    const ranked = [...m].sort((a, b) => b[1] - a[1]);
    if (ranked.length === 1 || ranked[0][1] > ranked[1][1]) knownTasks.push({ n, pid: ranked[0][0] });
  }

  return (segment) => {
    const ns = norm(segment);
    const segTokens = new Set(ns.split(' '));
    const scored = projs
      .map((p, i) => {
        let score = 0;
        let phrase = null;
        let toks = null;
        for (const a of p.aliases) {
          const na = norm(a);
          if (na && hasPhrase(ns, na) && 100 + na.length > score) {
            score = 100 + na.length;
            phrase = na;
          }
        }
        const nd = norm(p.devops);
        if (nd && hasPhrase(ns, nd) && score < 95) {
          score = 95;
          phrase = nd;
        }
        const nn = norm(p.name);
        if (nn && hasPhrase(ns, nn) && score < 90 + nn.length) {
          score = 90 + nn.length;
          phrase = nn;
        }
        if (!score) {
          for (const t of knownTasks) if (t.pid === p.id && hasPhrase(ns, t.n) && score < 60 + t.n.length) score = 60 + t.n.length;
        }
        if (!score && nameTokens[i].length) {
          let weight = 0;
          let sum = 0;
          let unique = false;
          const hit = [];
          for (const t of nameTokens[i]) {
            const idf = Math.log(1 + total / df.get(t));
            sum += idf;
            if (segTokens.has(t)) {
              weight += idf;
              hit.push(t);
              if (df.get(t) === 1) unique = true;
            }
          }
          if (hit.length && (unique || weight / sum >= 0.5)) {
            score = (unique ? 70 : 10) + 20 * (weight / sum);
            toks = hit;
          }
        }
        return { p, score, phrase, toks };
      })
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score);

    if (!scored.length) return { project: null };
    const best = scored[0].score;
    if (scored[1] && Math.abs(scored[1].score - best) < 1e-9) {
      return { project: null, ambiguous: scored.filter((r) => Math.abs(r.score - best) < 1e-9).map((r) => r.p) };
    }
    // Todas las formas en que se nombro el proyecto, para quitarlas de la tarea
    const p = scored[0].p;
    const phrases = [...p.aliases.map(norm), norm(p.name), norm(p.devops)].filter((x) => x && hasPhrase(ns, x));
    return { project: p, phrase: scored[0].phrase, phrases, toks: scored[0].toks };
  };
}

const LINKERS = new Set(['el', 'la', 'los', 'las', 'en', 'de', 'del', 'al', 'para', 'con', 'un', 'una']);

/* Quita del texto las palabras con que se nombro el proyecto y los conectores anteriores */
function stripProject(text, phrases, toks) {
  const words = text.split(/\s+/).filter(Boolean);
  const nw = words.map(norm);
  const remove = new Set();
  const dropBefore = (i) => {
    for (let k = i - 1; k >= 0 && LINKERS.has(nw[k]) && !remove.has(k); k--) remove.add(k);
  };
  if (phrases && phrases.length) {
    for (const phrase of [...phrases].sort((a, b) => b.length - a.length)) {
      const pw = phrase.split(' ');
      for (let i = 0; i + pw.length <= nw.length; i++) {
        if (pw.every((w, j) => nw[i + j] === w && !remove.has(i + j))) {
          for (let j = 0; j < pw.length; j++) remove.add(i + j);
          dropBefore(i);
          break;
        }
      }
    }
  } else if (toks) {
    const set = new Set(toks);
    nw.forEach((w, i) => {
      if (set.has(w)) remove.add(i);
    });
    [...remove].forEach(dropBefore);
  }
  return words.filter((_, i) => !remove.has(i)).join(' ');
}

const LEADING =
  /^(?:[-–—:,.;|=+@]+|(?:en|de|del|para|al|a|y|las|los|hice|estuve|trabaje|trabajé|me dedique|me dediqué|dedique|dediqué|tuve|hubo|fue|fueron)(?=\s|$))\s*/i;

/* Deja la tarea como un titulo corto: sin conectores al inicio ni al final y con mayuscula inicial */
export function cleanTask(value) {
  let s = String(value).replace(/\s+/g, ' ').trim();
  let prev;
  do {
    prev = s;
    s = s.replace(LEADING, '');
  } while (s !== prev);
  s = s.replace(/(?:\s+(?:en|de|del|y|para))+$/i, '').replace(/[\s\-–—:,;.|]+$/, '');
  return capitalize(s);
}

/* Interpreta el texto completo */
export function parseQuick(text) {
  const match = buildMatcher();
  return splitActivities(text).map((segment) => {
    const hm = findHours(segment);
    const rest = hm ? segment.slice(0, hm.index) + ' ' + segment.slice(hm.index + hm.length) : segment;
    const m = match(rest);
    const p = m.project;
    const known = p ? tasksForProject(p.id) : [];
    // Si el texto contiene una tarea conocida del proyecto, se usa tal cual
    const nr = norm(rest);
    let task = known.filter((t) => norm(t).length >= 4 && hasPhrase(nr, norm(t))).sort((a, b) => b.length - a.length)[0] || '';
    if (!task) task = cleanTask(p ? stripProject(rest, m.phrases, m.toks) : rest);
    if (!task && p) task = (m.phrase && known.find((t) => hasPhrase(norm(t), m.phrase))) || known[0] || '';
    return {
      projectId: p ? p.id : '',
      task,
      description: '',
      hours: hm ? roundH(hm.hours) : 0,
      candidates: m.ambiguous ? m.ambiguous.map((x) => x.id) : []
    };
  });
}
