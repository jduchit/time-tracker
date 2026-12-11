import { norm, hasPhrase } from '../core/text.js';
import { todayISO, addDays, dateOf, isoOf } from '../core/dates.js';

/*
 * Reconoce una fecha al inicio o al final del mensaje
 * Ejemplos: "ayer ...", "... el lunes", "el lunes pasado ...", "el 3 de diciembre ...", "3/12 ..."
 * Las fechas sin ano que caerian en el futuro se toman del ano anterior
 */

const WEEKDAYS = { domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6 };
const MONTHS = {
  enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8,
  septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12
};

const CORE =
  '(?:hoy|anteayer|antier|ayer' +
  '|(?:el\\s+)?(?:pasado\\s+)?(?:lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)(?:\\s+pasado)?' +
  '|(?:el\\s+)?\\d{1,2}\\s+de\\s+(?:' + Object.keys(MONTHS).join('|') + ')(?:\\s+(?:de\\s+)?\\d{4})?' +
  '|(?:el\\s+)?\\d{1,2}\\/\\d{1,2}(?:\\/\\d{2,4})?(?!\\s*(?:h|hora)))';
const AT_START = new RegExp('^\\s*(?:para\\s+|del\\s+|de\\s+)?(' + CORE + ')\\b[\\s,:.-]*', 'i');
const AT_END = new RegExp('[\\s,]+(?:para\\s+|del\\s+)?(' + CORE + ')\\s*[.!]?\\s*$', 'i');

function pastDate(year, month, day, explicitYear) {
  const today = dateOf(todayISO());
  let d = new Date(year, month - 1, day);
  if (!explicitYear && d > today) d = new Date(year - 1, month - 1, day);
  return d.getDate() === day ? isoOf(d) : null;
}

function resolve(phrase) {
  const n = norm(phrase);
  const t = todayISO();
  if (n === 'hoy') return t;
  if (n === 'ayer') return addDays(t, -1);
  if (n === 'anteayer' || n === 'antier') return addDays(t, -2);

  const weekday = Object.keys(WEEKDAYS).find((w) => hasPhrase(n, w));
  if (weekday) {
    const past = /pasado/.test(n);
    let d = t;
    for (let i = 0; i < 14; i++) {
      if (dateOf(d).getDay() === WEEKDAYS[weekday] && (!past || d !== t)) return d;
      d = addDays(d, -1);
    }
  }

  const year = dateOf(t).getFullYear();
  let m = n.match(/(\d{1,2}) de (\w+)(?: (?:de )?(\d{4}))?/);
  if (m && MONTHS[m[2]]) return pastDate(m[3] ? +m[3] : year, MONTHS[m[2]], +m[1], !!m[3]);

  m = phrase.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/);
  if (m) {
    const y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : year;
    return pastDate(y, +m[2], +m[1], !!m[3]);
  }
  return null;
}

/* Devuelve { date, rest } con la fecha encontrada y el texto sin ella */
export function extractDate(text) {
  for (const re of [AT_START, AT_END]) {
    const m = re.exec(text);
    if (!m) continue;
    const date = resolve(m[1]);
    if (date) return { date, rest: (text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length)).trim() };
  }
  return { date: null, rest: text };
}
