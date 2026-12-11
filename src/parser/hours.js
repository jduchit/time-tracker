/*
 * Reconoce duraciones en espanol
 * Ejemplos: 2h, 1.5, 1,5 horas, 90 min, 1h30, de 9 a 11, media hora, dos horas y media
 */

const NUM_WORDS = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12 };
const MIN_WORDS = { cinco: 5, diez: 10, quince: 15, veinte: 20, treinta: 30, cuarenta: 40, cincuenta: 50 };
const WORDS = Object.keys(NUM_WORDS).join('|');
const NOT_LETTER = '(?![a-zñáéíóú])';

export function toNum(value) {
  const s = String(value).toLowerCase();
  return s in NUM_WORDS ? NUM_WORDS[s] : parseFloat(s.replace(',', '.'));
}

/* Duracion entre dos horas del dia, asumiendo la tarde si la segunda es menor */
function rangeHours(h1, m1, h2, m2) {
  const start = +h1 + (+m1 || 0) / 60;
  let end = +h2 + (+m2 || 0) / 60;
  if (end <= start) end += 12;
  const d = end - start;
  return d > 0 && d <= 16 ? d : null;
}

/* Reglas en orden de prioridad, cada una devuelve horas o null */
const RULES = [
  [
    /\bde\s+(?:las\s+)?(\d{1,2})(?:[:h.](\d{2}))?\s*(?:a|-|–|hasta)\s*(?:las\s+)?(\d{1,2})(?:[:h.](\d{2}))?(?:\s*(?:hs|hrs|h|am|pm))?(?![\w])/i,
    (m) => rangeHours(m[1], m[2], m[3], m[4])
  ],
  [/\b(\d{1,2})[:h](\d{2})\s*(?:a|-|–|hasta)\s*(\d{1,2})[:h](\d{2})\b/i, (m) => rangeHours(m[1], m[2], m[3], m[4])],
  [
    new RegExp(`\\b(\\d{1,2})\\s*(?:h|hs|hr|hrs|horas?)\\s*(?:y\\s*)?(\\d{1,2})\\s*(?:m|min|mins|minutos?)${NOT_LETTER}`, 'i'),
    (m) => +m[1] + +m[2] / 60
  ],
  [/\b(\d{1,2})h(\d{2})(?!\d)/i, (m) => +m[1] + +m[2] / 60],
  [
    new RegExp(`\\b(\\d+(?:[.,]\\d+)?|${WORDS})\\s*(?:h|hs|hr|hrs|horas?)${NOT_LETTER}(?:\\s+y\\s+(media|cuarto))?`, 'i'),
    (m) => toNum(m[1]) + (m[2] ? (m[2].toLowerCase() === 'media' ? 0.5 : 0.25) : 0)
  ],
  [/\bhora\s+y\s+media\b/i, () => 1.5],
  [/\btres\s+cuartos\s+de\s+hora\b/i, () => 0.75],
  [/\b(?:un\s+)?cuarto\s+de\s+hora\b/i, () => 0.25],
  [/\bmedia\s+hora\b/i, () => 0.5],
  [new RegExp(`\\b(\\d+)\\s*(?:m|min|mins|minutos?)${NOT_LETTER}`, 'i'), (m) => +m[1] / 60],
  [
    /\b(cuarenta\s+y\s+cinco|cinco|diez|quince|veinte|treinta|cuarenta|cincuenta)\s+minutos?\b/i,
    (m) => (/cuarenta\s+y\s+cinco/i.test(m[1]) ? 45 : MIN_WORDS[m[1].toLowerCase()]) / 60
  ],
  // Numero suelto al inicio, por ejemplo "1.5 daily"
  [
    /^\s*(\d{1,2}(?:[.,]\d{1,2})?)(?=\s|$|[-:–])/,
    (m) => {
      const v = toNum(m[1]);
      return v > 0 && v <= 12 ? v : null;
    }
  ]
];

/* Devuelve { hours, index, length } de la primera duracion encontrada, o null */
export function findHours(text) {
  for (const [re, fn] of RULES) {
    const m = re.exec(text);
    if (!m) continue;
    const v = fn(m);
    if (v != null && Number.isFinite(v) && v > 0 && v <= 24) return { hours: v, index: m.index, length: m[0].length };
  }
  return null;
}
