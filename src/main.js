import { S } from './core/state.js';
import { on } from './core/events.js';
import { $, toast } from './core/dom.js';
import { initChatView, scrollChatToEnd } from './chat/view.js';
import { greet } from './chat/commands.js';
import { startReminders } from './services/reminder.js';
import { initRouter, onViewShown } from './ui/router.js';
import { initToday, renderToday } from './ui/today.js';
import { initHistory, renderHistory } from './ui/history.js';
import { initProjects } from './ui/projects.js';
import { initSettings } from './ui/settings.js';

/* Punto de entrada */

/* La aplicacion no funciona dentro de un iframe de otro sitio (proteccion contra clickjacking) */
function isFramed() {
  try {
    return window.top !== window.self;
  } catch {
    return true;
  }
}

function applyTitle() {
  $('#appTitle').textContent = S.settings.appTitle;
  document.title = S.settings.appTitle;
}

/* Alto real del encabezado, lo usan los elementos fijos de Configuracion */
function trackTopbarHeight() {
  const update = () => document.documentElement.style.setProperty('--topbar-h', $('.topbar').offsetHeight + 'px');
  update();
  window.addEventListener('resize', update);
}

function start() {
  if (isFramed()) {
    document.body.textContent = 'Abre esta página directamente en el navegador.';
    return;
  }

  on('storage:unavailable', () => toast('El navegador no deja guardar datos. Descarga un respaldo antes de cerrar.', 'error'));
  on('settings', applyTitle);
  applyTitle();
  trackTopbarHeight();

  initChatView();
  initToday();
  initHistory();
  initProjects();
  initSettings();

  onViewShown('hoy', () => {
    renderToday();
    scrollChatToEnd();
  });
  onViewShown('historial', renderHistory);
  initRouter();

  greet();
  startReminders();
}

start();
