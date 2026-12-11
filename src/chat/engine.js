import { S, setDay } from '../core/state.js';
import { cleanText, cleanDictation, norm, LIMITS } from '../core/text.js';
import { dayRef, fmtShort } from '../core/dates.js';
import { toast } from '../core/dom.js';
import { findHours } from '../parser/hours.js';
import { extractDate } from '../parser/dates.js';
import { parseQuick } from '../parser/activities.js';
import { activeProjects } from '../domain/projects.js';
import { assistParse, isAssistantEnabled, isBusy, hasQuota } from '../services/assistant.js';
import { session, botSay, userSay, appendToLast, setTyping } from './session.js';
import { askNext, advance, answerPending, pendingHint } from './questions.js';
import { runCommand } from './commands.js';
import { isOffLimits } from './guard.js';
import { pick, dayStatus, BOUNDARY, NOT_UNDERSTOOD } from './phrases.js';

/*
 * Punto de entrada de cada mensaje
 * Orden: limites, respuesta a pregunta abierta, comandos, cambio de dia, actividades nuevas
 */

async function interpret(body) {
  if (isAssistantEnabled()) {
    if (isBusy()) {
      botSay(['Dame un segundo, todavía estoy con lo anterior.']);
      return null;
    }
    if (hasQuota()) {
      setTyping(true);
      try {
        return await assistParse(body);
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        setTyping(false);
      }
    } else {
      toast('Llegaste al límite de la interpretación avanzada por ahora. Sigo con la interpretación local.', 'error');
    }
  }
  return parseQuick(body);
}

export async function respond(raw, viaVoice = false) {
  const heard = cleanText(raw, LIMITS.message, true);
  if (!heard) return;
  // Lo dictado se muestra tal cual y se interpreta sin muletillas
  const text = (viaVoice && cleanDictation(heard)) || heard;
  session.voiceTurn = viaVoice;
  session.finished = false;
  userSay(heard);
  const n = norm(text);

  if (isOffLimits(text, n)) {
    botSay([pick(BOUNDARY) + ' Cuéntame qué hiciste y cuánto tiempo, y lo anoto.'], [{ label: '¿Qué puedo decirte?', send: 'ayuda' }]);
    return;
  }

  if (session.pending && answerPending(text, n)) return;

  if (runCommand(text, n)) {
    // Si quedo una pregunta abierta se recuerda en el mismo mensaje
    if (session.queue.length && !session.finished) {
      const q = askNext();
      if (q) appendToLast('Por cierto, me quedó una pendiente. ' + q.text, q.chips);
    }
    return;
  }

  if (session.pending && !findHours(text) && !extractDate(text).date) {
    const hint = pendingHint();
    const q = askNext();
    botSay([hint], q ? q.chips : []);
    return;
  }

  const { date, rest } = extractDate(text);
  if (date && !rest.replace(/[.,!¿?\s]/g, '')) {
    setDay(date);
    botSay([`Dale, pasamos a ${dayRef(date)} (${fmtShort(date)}). ${dayStatus(date)} ¿Qué hiciste ese día?`]);
    return;
  }
  if (date) setDay(date);

  if (!activeProjects().length) {
    botSay(
      ['Antes de anotar necesito al menos un proyecto, porque cada actividad va dentro de uno. Créalo o impórtalo en Proyectos y seguimos.'],
      [{ label: 'Ir a Proyectos', action: () => (location.hash = 'proyectos') }]
    );
    return;
  }

  const rows = (await interpret(date ? rest : text))?.filter((r) => r.task || r.hours > 0 || r.projectId);
  if (!rows) return;
  if (!rows.length) {
    botSay([pick(NOT_UNDERSTOOD) + ' Cuéntame qué hiciste y cuánto tiempo, por ejemplo «1 hora en soporte».'], [
      { label: '¿Qué puedo decirte?', send: 'ayuda' }
    ]);
    return;
  }
  for (const r of rows) {
    r.date = S.day;
    r.candidates = r.candidates || [];
  }
  // Las actividades nuevas van primero, lo que ya estaba pendiente se pregunta despues
  session.queue = [...rows, ...session.queue];
  advance();
}

/* Mensaje cuando el dia se cambia desde la interfaz */
export function announceDay() {
  botSay([`Pasamos a ${dayRef(S.day)} (${fmtShort(S.day)}). ${dayStatus()}`]);
}
