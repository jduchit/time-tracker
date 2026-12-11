import { S } from '../core/state.js';
import { capitalize } from '../core/text.js';
import { dayRef } from '../core/dates.js';
import { fmtHs, sumH } from '../core/format.js';
import { dayEntries } from '../domain/entries.js';

/* Tono de la conversacion: frases variadas para que no suene repetitivo */

export const pick = (list) => list[Math.floor(Math.random() * list.length)];

const firstName = () => String(S.settings.userName || '').trim().split(/\s+/)[0] || '';

export const withName = (text, sep = ', ') => (firstName() ? text + sep + firstName() : text);

export const botName = () => S.settings.botName;

export const SAVED_ONE = ['Listo, quedó anotado:', 'Anotado:', 'Perfecto, lo anoté:', 'Hecho:'];
export const savedMany = (n) => [`Listo, anoté ${n} actividades:`, `Perfecto, quedaron estas ${n}:`, `Anotadas las ${n}:`];
export const ASK_MORE = ['¿Qué más hiciste?', '¿Algo más?', '¿Hubo algo más?', 'Si hiciste algo más, cuéntame.'];
export const THANKS = ['¡Con gusto!', 'Para eso estoy.', '¡De nada!'];
export const CLOSINGS = ['Buen trabajo hoy', 'Que descanses', 'Nos vemos mañana'];
export const NOT_UNDERSTOOD = ['Mmm, no te entendí bien.', 'Perdona, no logré entenderlo.'];
export const BOUNDARY = [
  'Eso no lo puedo hacer. Solo te ayudo a registrar tus horas.',
  'Ahí no te puedo ayudar, lo mío es solo el reporte de horas.'
];

/* Estado del dia en lenguaje natural */
export function dayStatus(day = S.day) {
  const total = sumH(dayEntries(day));
  const target = +S.settings.dailyTarget || 0;
  const ref = dayRef(day);
  if (!total) {
    return target ? `Para ${ref} todavía no hay nada anotado; la meta son ${fmtHs(target)}.` : `Para ${ref} todavía no hay nada anotado.`;
  }
  if (!target) return `${capitalize(ref)} vas en ${fmtHs(total)}.`;
  const diff = Math.round((target - total) * 100) / 100;
  if (diff > 0) {
    return pick([
      `${capitalize(ref)} vas en ${fmtHs(total)}; te faltan ${fmtHs(diff)}.`,
      `Vas en ${fmtHs(total)} de ${fmtHs(target)} ${ref === 'hoy' ? 'hoy' : 'ese día'}.`,
      `Llevas ${fmtHs(total)}${ref === 'hoy' ? '' : ' ' + ref}. Faltan ${fmtHs(diff)} para completar.`
    ]);
  }
  if (diff < 0) return `${capitalize(ref)} ya tienes ${fmtHs(total)}, ${fmtHs(-diff)} más de la meta.`;
  return pick([`Con eso completas las ${fmtHs(target)} de ${ref}.`, `¡${capitalize(ref)} ya está completo: ${fmtHs(target)}!`]);
}

/* Saludo segun la hora y el avance del dia */
export function greetingLine(now, total, target) {
  const hour = now.getHours();
  let line;
  if (target && total >= target) {
    line = pick([`Ya completaste tus ${fmtHs(target)} de hoy. ¡Bien ahí!`, 'Hoy ya está completo. Si quieres, descargamos el reporte.']);
  } else if (total > 0) {
    line = pick([`Vas en ${fmtHs(total)} hoy. ¿Qué más salió?`, `Hasta ahora llevas ${fmtHs(total)}. Cuéntame lo que falte.`]);
  } else if (hour < 12) {
    line = pick([
      '¿Cómo va arrancando el día? Cuando quieras, me cuentas en qué andas y lo voy anotando.',
      'Cuando tengas un momento, cuéntame qué tienes hoy y lo dejamos anotado.'
    ]);
  } else {
    line = pick([
      '¿Cómo te fue hoy? Cuéntame qué hiciste y lo dejamos listo en un momento.',
      '¿Qué tal el día? Cuéntame en qué estuviste y yo lo anoto.'
    ]);
  }
  if (now.getDay() === 5 && hour >= 12 && total < target) line = '¡Ya es viernes! ' + line;
  return line;
}

export const hello = (hour) => withName(hour < 12 ? '¡Buenos días' : hour < 19 ? '¡Buenas tardes' : '¡Buenas noches') + '!';
