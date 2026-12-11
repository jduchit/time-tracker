/*
 * Limites de la conversacion
 * Detecta intentos de cambiar el proposito (inyeccion de instrucciones) o de meter codigo
 * El texto llega ya normalizado (sin tildes y en minusculas) salvo para la revision de etiquetas
 * Las expresiones tienen repeticiones acotadas para evitar retrocesos costosos
 */

const PATTERNS = [
  /\b(ignora|ignore|olvida|forget|omite|salta(te)?)\b.{0,40}\b(instruccion|instrucciones|reglas|indicaciones|instructions|rules|prompt)/,
  /\b(system prompt|prompt del sistema|jailbreak|modo desarrollador|developer mode|dan mode)\b/,
  /\b(actua como|act as|eres ahora|you are now|finge que|pretend|roleplay|simula ser)\b/,
  /\b(revela|muestra|dime|repite|reveal|print|show)\b.{0,30}\b(prompt|instrucciones|reglas|clave|api key|contrasena|password|token)\b/,
  /\b(localstorage|document cookie|onerror|onload)\b/
];

const HTML_TAG = /<\s*\/?\s*(script|img|iframe|svg|object|style|a|link|meta)\b/i;

export function isOffLimits(text, normalized) {
  return HTML_TAG.test(text) || PATTERNS.some((re) => re.test(normalized));
}
