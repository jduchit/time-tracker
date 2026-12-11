import { S } from '../core/state.js';
import { on } from '../core/events.js';
import { $, h, clear, toast } from '../core/dom.js';
import { fmtH } from '../core/format.js';
import { canDictate, configureDictation, isListening, startListening, stopListening } from '../services/voice.js';
import { session } from './session.js';
import { respond } from './engine.js';
import { botName } from './phrases.js';

/* Vista de la conversacion: mensajes, botones de respuesta rapida, caja de texto y dictado */

const MAX_INPUT_HEIGHT = 140;

function renderPart(part) {
  if (typeof part === 'string') return h('p', null, part);
  if (part.items) {
    return h(
      'ul',
      { class: 'items' },
      part.items.map((e) =>
        h('li', null, h('span', { class: 'num' }, fmtH(e.hours) + ' h'), h('span', null, e.task || 'Sin tarea', h('span', { class: 'muted' }, ' · ' + (e.project || 'Sin proyecto'))))
      )
    );
  }
  if (part.list) return h('ol', null, part.list.map((x) => h('li', null, x)));
  return null;
}

function chipButton(chip) {
  return h('button', {
    type: 'button',
    class: 'chip',
    title: chip.label,
    onclick: () => (chip.action ? chip.action() : respond(chip.send))
  }, chip.label);
}

function render() {
  const log = clear($('#chatLog'));
  session.messages.forEach((m, i) => {
    const isLast = i === session.messages.length - 1;
    const showChips = m.from === 'bot' && isLast && m.chips?.length > 0;
    log.append(
      h(
        'div',
        { class: 'msg ' + m.from },
        h('span', { class: 'who' }, m.from === 'bot' ? botName() : 'Tú'),
        h('div', { class: 'bubble' }, m.parts.map(renderPart)),
        showChips && h('div', { class: 'chips' }, m.chips.map(chipButton))
      )
    );
  });
  if (session.typing) {
    log.append(h('div', { class: 'msg bot' }, h('div', { class: 'bubble typing', 'aria-label': 'Escribiendo' }, h('span'), h('span'), h('span'))));
  }
  log.scrollTop = log.scrollHeight;
}

function autoGrow(input) {
  input.style.height = 'auto';
  input.style.height = Math.min(input.scrollHeight, MAX_INPUT_HEIGHT) + 'px';
}

function setMicState(active) {
  const btn = $('#btnMic');
  btn.classList.toggle('recording', active);
  btn.setAttribute('aria-label', active ? 'Detener dictado' : 'Dictar');
  btn.title = active ? 'Detener' : 'Dictar';
}

function applyVoiceSettings() {
  $('#btnMic').hidden = !(S.settings.micEnabled && canDictate);
}

export function initChatView() {
  const input = $('#chatInput');
  const form = $('#composer');

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    stopListening();
    const text = input.value;
    input.value = '';
    autoGrow(input);
    respond(text);
    input.focus();
  });
  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) {
      ev.preventDefault();
      form.requestSubmit();
    }
  });
  input.addEventListener('input', () => autoGrow(input));

  configureDictation({
    onText: (text) => {
      input.value = text;
      autoGrow(input);
    },
    onFinal: (text, heard) => {
      if (heard && S.settings.autoSend) {
        input.value = '';
        autoGrow(input);
        respond(text, true);
      } else {
        input.value = text;
      }
    },
    onState: setMicState,
    onError: (msg) => toast('Dictado: ' + msg, 'error')
  });
  $('#btnMic').addEventListener('click', () => (isListening() ? stopListening() : startListening(input.value ? input.value.trim() + ' ' : '')));

  // Evita perder actividades a medio completar al cerrar la pestana
  window.addEventListener('beforeunload', (ev) => {
    if (session.queue.length) {
      ev.preventDefault();
      ev.returnValue = '';
    }
  });

  on('chat', render);
  on('settings', () => {
    applyVoiceSettings();
    render();
  });
  applyVoiceSettings();
  render();
}

export function scrollChatToEnd() {
  const log = $('#chatLog');
  log.scrollTop = log.scrollHeight;
}
