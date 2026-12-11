import { S } from '../core/state.js';
import { capitalize } from '../core/text.js';
import { todayISO, addDays, weekStart, dateOf, dayRef, fmtShort } from '../core/dates.js';
import { fmtHs, sumH } from '../core/format.js';
import { addEntries, dayEntries, entriesBetween, entryById, removeEntries, updateEntry } from '../domain/entries.js';
import { findHours } from '../parser/hours.js';
import { exportCSV, copyForExcel } from '../io/csv.js';
import { downloadIcs, daysLabel } from '../io/ics.js';
import { session, botSay, items } from './session.js';
import { AFTER_SAVE_CHIPS, rowLabel } from './questions.js';
import { pick, hello, greetingLine, botName, dayStatus, withName, THANKS, CLOSINGS } from './phrases.js';

/* Saludo, ayuda y comandos de la conversacion */

const go = (hash, sectionId) => () => {
  location.hash = hash;
  if (sectionId) setTimeout(() => document.getElementById(sectionId)?.scrollIntoView({ block: 'start' }), 50);
};

export function greet() {
  const now = new Date();
  const greeting = hello(now.getHours());
  if (!S.projects.length) {
    botSay(
      [
        `${greeting} Soy ${botName()} y te ayudo con el reporte de horas: tú me cuentas qué hiciste y yo lo voy anotando.`,
        'Para reconocer tus proyectos necesito la lista. Puedes importar un Excel o un reporte de horas anterior en Proyectos, o crearlos a mano. Cada actividad se anota en un proyecto, así que cárgalos antes de empezar.'
      ],
      [
        { label: 'Cargar proyectos', action: go('proyectos') },
        { label: '¿Cómo funciona?', send: 'ayuda' }
      ]
    );
    return;
  }
  const total = sumH(dayEntries(todayISO()));
  const target = +S.settings.dailyTarget || 0;
  const chips = [];
  if (S.entries.some((e) => e.date < S.day)) chips.push({ label: 'Lo mismo del último día', send: 'copiar lo del último día' });
  if (target && total >= target) chips.push({ label: 'Descargar CSV', send: 'descargar' });
  chips.push({ label: '¿Cómo voy esta semana?', send: 'resumen de la semana' });
  const parts = [`${greeting} ${greetingLine(now, total, target)}`];
  if (!S.entries.length) {
    parts.push('Por ejemplo: «2 horas en soporte revisando incidentes y media hora de daily». También puedes dictarlo con el micrófono.');
  }
  botSay(parts, chips);
}

function help() {
  botSay(
    [
      `Soy ${botName()} y estoy para ayudarte con el reporte de horas. Cuéntame lo que hiciste como se lo contarías a un compañero: en qué proyecto, qué hiciste y cuánto tiempo. Si me falta algo, te pregunto.`,
      'También puedes decirme:',
      {
        list: [
          '«ayer 3 horas en …» o «… el lunes» para registrar otro día',
          '«eran 2 horas» para corregir lo último',
          '«deshacer» para quitar lo último que anoté',
          '«lo mismo del último día» para repetir actividades',
          '«cómo voy» o «resumen de la semana»',
          '«descargar» o «descargar la semana» para el CSV',
          '«listo» cuando termines'
        ]
      }
    ],
    [{ label: 'Cómo voy', send: 'cómo voy' }]
  );
}

/* Lo ultimo anotado en esta conversacion, o el ultimo registro del dia */
function lastEntries() {
  const batch = session.lastBatch.map(entryById).filter(Boolean);
  if (batch.length) return batch;
  const day = dayEntries();
  return day.length ? [day[day.length - 1]] : [];
}

function weekRange(isWeek) {
  const from = isWeek ? weekStart(S.day) : S.day;
  return { from, to: isWeek ? addDays(from, 6) : S.day };
}

function weekSummary() {
  const { from, to } = weekRange(true);
  const list = entriesBetween(from, to);
  if (!list.length) {
    botSay(['Esta semana todavía no hay nada anotado.']);
    return;
  }
  const days = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const hours = sumH(dayEntries(d));
    if (hours || dateOf(d).getDay() % 6 !== 0) days.push(`${capitalize(fmtShort(d))}: ${fmtHs(hours)}`);
  }
  botSay([`Semana del ${fmtShort(from)} al ${fmtShort(to)}: ${fmtHs(sumH(list))} en total.`, { list: days }], [
    { label: 'Descargar la semana', send: 'descargar la semana' },
    { label: 'Copiar la semana para Excel', send: 'copiar la semana para excel' }
  ]);
}

function finish(download) {
  const dropped = session.queue.length;
  Object.assign(session, { queue: [], pending: null, finished: true });
  const parts = [];
  if (dropped) {
    parts.push(`Dejé por fuera ${dropped === 1 ? 'una actividad que quedó incompleta' : dropped + ' actividades que quedaron incompletas'}.`);
  }
  const list = dayEntries();
  if (!list.length) {
    parts.push(`Listo. Para ${dayRef(S.day)} no quedó nada anotado.`);
    botSay(parts);
    return;
  }
  const downloaded = download && exportCSV(list, S.day, S.day);
  parts.push(pick(['¡Listo!', '¡Perfecto!', '¡Hecho!']) + ' ' + dayStatus(), items(list));
  if (downloaded) parts.push('Ya te descargué el CSV.');
  parts.push(withName(pick(CLOSINGS)) + '.');
  botSay(
    parts,
    download
      ? []
      : [
          { label: 'Descargar CSV', send: 'descargar' },
          { label: 'Copiar para Excel', send: 'copiar para excel' },
          { label: 'Resumen de la semana', send: 'resumen de la semana' }
        ]
  );
}

function undo() {
  const list = lastEntries();
  if (!list.length) {
    botSay(['No hay nada que deshacer por ahora.']);
    return;
  }
  removeEntries(list.map((e) => e.id));
  session.lastBatch = [];
  botSay([list.length === 1 ? 'Sin problema, lo quité:' : `Sin problema, quité estas ${list.length}:`, items(list), dayStatus()]);
}

function correctHours(text) {
  const list = lastEntries();
  if (!list.length) {
    botSay(['No encuentro qué corregir. Puedes cambiarlo en la tabla de abajo.']);
    return;
  }
  const e = list[list.length - 1];
  updateEntry(e.id, 'hours', findHours(text).hours);
  botSay([`Listo, corregido: ${rowLabel(e)} queda con ${fmtHs(e.hours)}.`, dayStatus(e.date)], AFTER_SAVE_CHIPS);
}

function copyPreviousDay() {
  const prev = S.entries.filter((e) => e.date < S.day).map((e) => e.date).sort().pop();
  if (!prev) {
    botSay(['Todavía no hay días anteriores con registros para copiar.']);
    return;
  }
  const saved = addEntries(dayEntries(prev).map(({ projectId, task, description, hours }) => ({ projectId, task, description, hours })));
  session.lastBatch = saved.map((e) => e.id);
  botSay(
    [`Copié lo de ${dayRef(prev)} para ${dayRef(S.day)}:`, items(saved), dayStatus(), 'Si algo cambió, dime por ejemplo «eran 2 horas» o corrígelo en la tabla.'],
    AFTER_SAVE_CHIPS
  );
}

function reminderInfo() {
  botSay(
    [
      'Te puedo recordar todos los días a la hora que quieras. Lo más confiable es agregarlo a tu calendario (Outlook, Google o el celular), porque avisa aunque esta página esté cerrada.',
      `Ahora está a las ${S.settings.reminderTime}, ${daysLabel(S.settings.reminderDays)}.`
    ],
    [
      {
        label: 'Agregar a mi calendario',
        action: () => {
          downloadIcs();
          botSay(['Descargué el evento. Ábrelo para agregarlo a tu calendario.']);
        }
      },
      { label: 'Cambiar hora y días', action: go('configuracion', 'cfg-recordatorio') }
    ]
  );
}

function dayResume() {
  const list = dayEntries();
  botSay(list.length ? [dayStatus(), items(list)] : [dayStatus()], [{ label: 'Resumen de la semana', send: 'resumen de la semana' }]);
}

function copyRange(n) {
  const isWeek = /semana/.test(n);
  const { from, to } = weekRange(isWeek);
  copyForExcel(entriesBetween(from, to)).then((ok) => {
    botSay([ok ? `Copié ${isWeek ? 'la semana' : dayRef(S.day)}. Pégalo en Excel con Ctrl+V.` : 'No hay registros para copiar.']);
  });
}

function downloadRange(n) {
  const isWeek = /semana/.test(n);
  const { from, to } = weekRange(isWeek);
  const ok = exportCSV(entriesBetween(from, to), from, to);
  botSay([ok ? `Descargué el CSV de ${isWeek ? 'la semana' : dayRef(S.day)}.` : 'No hay registros para descargar.']);
}

/*
 * Tabla de comandos, se evaluan en orden
 * match recibe el mensaje normalizado sin cortesias (s), el normalizado completo (n) y el original (text)
 */
const COMMANDS = [
  {
    match: ({ s }) => /^(hola|holi|buenas|buenos dias|buenas tardes|buenas noches|hey|que tal|que mas|quiubo)$/.test(s),
    run: () => greet()
  },
  {
    match: ({ s }) => /^(como estas|como vas|como te va|todo bien)$/.test(s),
    run: () => botSay([pick(['¡Muy bien, gracias por preguntar! ¿Y tú qué tal?', 'Todo bien por aquí. ¿Cómo va tu día?']) + ' Cuando quieras, cuéntame qué hiciste.'])
  },
  {
    match: ({ n }) => /^(gracias|muchas gracias|ok|okay|vale|perfecto|bien|listo gracias|genial|de acuerdo|chevere|bacan|super)$/.test(n),
    run: () => botSay([pick(THANKS)])
  },
  {
    match: ({ s }) => /^(ayuda|como funciona|que puedo (hacer|decir|escribir)|que entiendes|comandos|que sabes hacer|quien eres|que eres)$/.test(s),
    run: () => help()
  },
  {
    match: ({ s }) => /^(listo|ya) y descarga(r|lo)?$/.test(s),
    run: () => finish(true)
  },
  {
    match: ({ s }) => /^(listo|ya|eso es todo|es todo|eso fue todo|termine|ya termine|nada mas|fin|ya esta|eso era todo|nada|por hoy es todo|chao|adios|hasta manana)$/.test(s),
    run: () => finish(false)
  },
  {
    match: ({ s }) => /^(deshacer|deshaz|deshazlo|(borra|borrar|elimina|eliminar|quita|quitar|quitalo|borralo)( (la|lo|el|eso))?( ultim[oa]s?)?( actividad| registro)?)$/.test(s),
    run: () => undo()
  },
  {
    match: ({ n, text }) => /^(no[ ,]+)?(eran|fueron|era|fue|son|cambia(la|lo)? a|corrige(la|lo)? a|ponle|ponlo en|mejor)\b/.test(n) && !!findHours(text),
    run: ({ text }) => correctHours(text)
  },
  {
    match: ({ n }) => /(copia|copiar|copiame|pasa|pasar).*(excel|portapapeles)/.test(n),
    run: ({ n }) => copyRange(n)
  },
  {
    match: ({ n }) => /(lo mismo|igual|copia|copiar|repite|repetir).*(ayer|ultimo dia|dia anterior|antes)/.test(n),
    run: () => copyPreviousDay()
  },
  {
    match: ({ n }) => /semana/.test(n) && /(resumen|como voy|cuanto|total|horas|ver)/.test(n) && !/descarg|export|csv/.test(n),
    run: () => weekSummary()
  },
  {
    match: ({ s }) => /^(resumen|como voy|cuanto llevo|cuantas horas llevo|que llevo|que he registrado|que anotaste|que tengo|ver dia|ver hoy)$/.test(s),
    run: () => dayResume()
  },
  {
    match: ({ s }) => /^(descarga|descargar|descargalo|exporta|exportar|bajar|csv|dame el csv|genera el csv|generar csv)\b/.test(s),
    run: ({ n }) => downloadRange(n)
  },
  {
    match: ({ n }) => /(recordatorio|recuerdame|recordarme|alarma|avisame|avisarme|notificacion)/.test(n),
    run: () => reminderInfo()
  }
];

/* Ejecuta el primer comando que coincida, devuelve true si el mensaje era un comando */
export function runCommand(text, n) {
  const ctx = { text, n, s: n.replace(/\b(por favor|porfa|gracias)\b/g, '').trim() };
  const command = COMMANDS.find((c) => c.match(ctx));
  if (!command) return false;
  command.run(ctx);
  return true;
}
