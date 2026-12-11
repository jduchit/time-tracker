/* Utilidades de texto: limpieza de entrada, normalizacion y comparacion */

/* Largo maximo de cada tipo de campo */
export const LIMITS = { message: 1000, task: 200, description: 300, name: 150, alias: 40, devops: 40 };

const INVISIBLE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;
const CONTROL = /[\u0000-\u001F\u007F]/g;
const CONTROL_KEEP_NL = /[\u0000-\u0009\u000B-\u001F\u007F]/g;

/*
 * Limpia texto de entrada
 * Quita caracteres de control, invisibles y de direccion (bidi), colapsa espacios y limita el largo
 */
export function cleanText(value, max, keepNewlines = false) {
  let t = String(value ?? '')
    .normalize('NFC')
    .replace(INVISIBLE, '')
    .replace(keepNewlines ? CONTROL_KEEP_NL : CONTROL, ' ');
  t = keepNewlines ? t.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n') : t.replace(/\s+/g, ' ');
  return t.trim().slice(0, max);
}

/* Minusculas, sin tildes y solo letras y numeros separados por un espacio */
export function norm(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036F]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const STOP_WORDS = new Set(
  'de del la el los las en y o a al para con por sobre un una uno proyecto proyectos poc the and of for to'.split(' ')
);

/* Palabras significativas de un texto */
export function tokens(value) {
  return norm(value)
    .split(' ')
    .filter((t) => t.length >= 3 && !STOP_WORDS.has(t));
}

/* Busca una frase completa dentro de un texto ya normalizado */
export function hasPhrase(haystack, needle) {
  return !!needle && (' ' + haystack + ' ').includes(' ' + needle + ' ');
}

export const splitList = (value) =>
  String(value || '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

export const splitLines = (value) =>
  String(value || '')
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);

/*
 * Quita muletillas tipicas del dictado por voz
 * Solo palabras que casi nunca aportan significado, para no cambiar lo que la persona quiso decir
 */
const FILLERS = /(?:^|\s)(?:e+h+|e+m+|m+h*m+|h+m+|o sea|pues)(?=[\s,.]|$)/gi;

export function cleanDictation(value) {
  return String(value ?? '')
    .replace(FILLERS, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .replace(/^[\s,.;:]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
