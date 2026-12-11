import { S, setDay } from '../core/state.js';
import { store } from '../core/storage.js';
import { todayISO, pad } from '../core/dates.js';
import { fmtHs, sumH } from '../core/format.js';
import { dayEntries } from '../domain/entries.js';
import { botSay } from '../chat/session.js';

/*
 * Aviso dentro del navegador a la hora configurada
 * Solo funciona con la pagina abierta, para avisos con la pagina cerrada se usa el evento de calendario
 */

const CHECK_EVERY_MS = 30000;

function notify(title, body) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const n = new Notification(title, { body, tag: 'registro-horas' });
    n.onclick = () => {
      window.focus();
      location.hash = 'hoy';
      n.close();
    };
  } catch {
    /* algunos navegadores moviles no permiten crear notificaciones desde la pagina */
  }
}

function markTitle() {
  if (document.hasFocus()) return;
  const original = document.title;
  document.title = '(1) ' + original;
  window.addEventListener('focus', () => (document.title = original), { once: true });
}

function checkReminder() {
  const st = S.settings;
  if (!st.reminderEnabled) return;
  const now = new Date();
  const today = todayISO();
  if (!st.reminderDays.includes(now.getDay())) return;
  if (`${pad(now.getHours())}:${pad(now.getMinutes())}` < st.reminderTime) return;
  if (store.get('lastReminder', '') === today) return;
  const total = sumH(dayEntries(today));
  if (st.reminderOnlyIfMissing && st.dailyTarget && total >= st.dailyTarget) return;

  store.set('lastReminder', today);
  const body = `Hoy llevas ${fmtHs(total)}${st.dailyTarget ? ' de ' + fmtHs(st.dailyTarget) : ''}. ¿Registramos?`;
  notify(st.appTitle, body);
  setDay(today);
  botSay([`Es hora de registrar. ${body}`], [{ label: 'Lo mismo del último día', send: 'copiar lo del último día' }]);
  markTitle();
}

export async function requestNotificationPermission() {
  if (!('Notification' in window)) return 'unsupported';
  if (Notification.permission !== 'default') return Notification.permission;
  return Notification.requestPermission();
}

export function startReminders() {
  checkReminder();
  setInterval(checkReminder, CHECK_EVERY_MS);
}
