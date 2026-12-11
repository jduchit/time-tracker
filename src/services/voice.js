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
let silenceTimer = null;

// Silencio que se espera antes de dar por terminado el dictado
const SILENCE_MS = 4000;
let handlers = { onText: () => {}, onFinal: () => {}, onState: () => {}, onError: () => {} };

/* Registra quien recibe el texto dictado (la vista de conversacion) */
export function configureDictation(h) {
  handlers = { ...handlers, ...h };
}

export const isListening = () => listening;

/* Mensaje claro para los errores mas comunes del reconocimiento de voz */
function errorMessage(code) {
  if (code === 'not-allowed') return 'permiso de micrófono denegado';
  if (code === 'service-not-allowed') return 'el navegador no permite el dictado en esta página';
  if (code === 'network') return 'el navegador no pudo conectar con su servicio de voz. En Brave no funciona, prueba en Chrome o Edge';
  if (code === 'audio-capture') return 'no se encontró un micrófono';
  return code;
}

/* base es el texto que ya habia escrito, el dictado se agrega despues */
export function startListening(base = '') {
  if (!Recognition || listening) return;
  if (canSpeak) speechSynthesis.cancel();
  recognizer = new Recognition();
  recognizer.lang = S.settings.speechLang || 'es-CO';
  // Sigue escuchando entre pausas y se detiene solo tras un silencio largo o al pulsar el boton
  recognizer.continuous = true;
  recognizer.interimResults = true;
  let finalText = '';

  recognizer.onresult = (ev) => {
    clearTimeout(silenceTimer);
    silenceTimer = setTimeout(stopListening, SILENCE_MS);
    let interim = '';
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      if (ev.results[i].isFinal) finalText += ev.results[i][0].transcript;
      else interim += ev.results[i][0].transcript;
    }
    handlers.onText(base + finalText + interim);
  };
  recognizer.onerror = (ev) => {
    if (ev.error === 'no-speech' || ev.error === 'aborted') return;
    handlers.onError(errorMessage(ev.error));
  };
  recognizer.onend = () => {
    clearTimeout(silenceTimer);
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
