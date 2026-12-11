import { S } from '../core/state.js';
import { emit } from '../core/events.js';
import { fmtHs } from '../core/format.js';
import { speak, startListening } from '../services/voice.js';

/*
 * Estado de la conversacion y envio de mensajes
 * La vista se suscribe al evento chat, este modulo no toca el DOM
 *
 * Un mensaje es { from: 'bot' | 'user', parts, chips }
 *   parts: textos, { items: registros } o { list: textos }
 *   chips: botones { label, send } o { label, action }
 */
const MAX_MESSAGES = 200;

export const session = {
  messages: [],
  queue: [], // actividades a las que les falta algun dato
  pending: null, // pregunta abierta { field, row, options }
  lastBatch: [], // ids de lo ultimo anotado, para deshacer
  typing: false,
  voiceTurn: false, // el ultimo mensaje llego por voz
  finished: false
};

export const items = (list) => ({ items: list });

function toSpeech(parts) {
  return parts
    .map((p) => {
      if (typeof p === 'string') return p;
      if (p.items) return p.items.map((e) => `${fmtHs(e.hours).replace(' h', ' horas')}, ${e.task}`).join('. ');
      return '';
    })
    .filter(Boolean)
    .join(' ');
}

export function botSay(parts, chips = []) {
  session.typing = false;
  session.messages.push({ from: 'bot', parts, chips });
  if (session.messages.length > MAX_MESSAGES) session.messages.splice(0, session.messages.length - MAX_MESSAGES);
  emit('chat');
  const handsFree = S.settings.handsFree && session.voiceTurn;
  if (S.settings.voiceReplies || handsFree) {
    speak(toSpeech(parts), () => {
      if (handsFree && !session.finished) startListening();
    });
  }
}

export function userSay(text) {
  session.messages.push({ from: 'user', parts: [text] });
  emit('chat');
}

/* Agrega texto y botones al ultimo mensaje del asistente sin crear uno nuevo */
export function appendToLast(text, chips) {
  const last = session.messages[session.messages.length - 1];
  if (!last || last.from !== 'bot') return false;
  last.parts.push(text);
  last.chips = chips;
  emit('chat');
  return true;
}

export function setTyping(value) {
  session.typing = value;
  emit('chat');
}

export function resetSession() {
  Object.assign(session, { messages: [], queue: [], pending: null, lastBatch: [], typing: false, finished: false });
  emit('chat');
}
