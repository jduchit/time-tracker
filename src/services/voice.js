import { S } from '../core/state.js';

/*
 * Voz: dictado con SpeechRecognition y lectura con speechSynthesis
 * El dictado depende del navegador, en Chrome y Edge el audio lo procesa su servicio de voz
 */

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition || null;
export const canDictate = !!Recognition;
const canSpeak = 'speechSynthesis' in window;

let recognizer = null;
let listening = false;
let handlers = { onText: () => {}, onFinal: () => {}, onState: () => {}, onError: () => {} };

/* Registra quien recibe el texto dictado (la vista de conversacion) */
export function configureDictation(h) {
  handlers = { ...handlers, ...h };
}

export const isListening = () => listening;

/* base es el texto que ya habia escrito, el dictado se agrega despues */
export function startListening(base = '') {
  if (!Recognition || listening) return;
  if (canSpeak) speechSynthesis.cancel();
  recognizer = new Recognition();
  recognizer.lang = S.settings.speechLang || 'es-CO';
  recognizer.continuous = false;
  recognizer.interimResults = true;
  let finalText = '';

  recognizer.onresult = (ev) => {
    let interim = '';
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      if (ev.results[i].isFinal) finalText += ev.results[i][0].transcript;
      else interim += ev.results[i][0].transcript;
    }
    handlers.onText(base + finalText + interim);
  };
  recognizer.onerror = (ev) => {
    if (ev.error === 'no-speech' || ev.error === 'aborted') return;
    handlers.onError(ev.error === 'not-allowed' ? 'permiso de micrófono denegado' : ev.error);
  };
  recognizer.onend = () => {
    listening = false;
    handlers.onState(false);
    handlers.onFinal((base + finalText).trim(), !!finalText.trim());
  };

  recognizer.start();
  listening = true;
  handlers.onState(true);
}

export function stopListening() {
  if (recognizer && listening) recognizer.stop();
}

export function speak(text, onEnd) {
  if (!canSpeak || !text) {
    onEnd?.();
    return;
  }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = S.settings.speechLang || 'es-CO';
  const voices = speechSynthesis.getVoices();
  const voice = voices.find((v) => v.lang === u.lang) || voices.find((v) => v.lang?.startsWith('es'));
  if (voice) u.voice = voice;
  u.onend = () => onEnd?.();
  speechSynthesis.speak(u);
}

/* Algunos navegadores cargan las voces de forma diferida */
if (canSpeak) speechSynthesis.getVoices();
