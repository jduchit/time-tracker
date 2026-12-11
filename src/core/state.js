import { emit } from './events.js';
import { store, sessionStore } from './storage.js';
import { KEY_RE, sanitizeSettings, sanitizeProject, sanitizeEntry } from './schema.js';
import { todayISO } from './dates.js';

/* Estado de la aplicacion, cargado y validado desde el almacenamiento local */
export const S = {
  settings: sanitizeSettings(store.get('settings', {})),
  projects: (store.get('projects', []) || []).map(sanitizeProject).filter(Boolean),
  entries: (store.get('entries', []) || []).map(sanitizeEntry).filter(Boolean),
  day: todayISO()
};

export function saveSettings({ silent = false } = {}) {
  store.set('settings', S.settings);
  if (!silent) emit('settings');
}
export const saveProjects = () => store.set('projects', S.projects);
export const saveEntries = () => store.set('entries', S.entries);

export function setDay(iso) {
  if (iso === S.day) return;
  S.day = iso;
  emit('day');
}

/* Reemplaza todo el estado, se usa al importar o borrar */
export function replaceState({ settings, projects, entries }) {
  if (settings) S.settings = settings;
  if (projects) S.projects = projects;
  if (entries) S.entries = entries;
  saveSettings({ silent: true });
  saveProjects();
  saveEntries();
  emit('settings');
  emit('projects');
  emit('entries');
}

export function wipeAll() {
  ['settings', 'projects', 'entries', 'apiKey', 'lastReminder'].forEach((k) => store.del(k));
  sessionStore.set('apiKey', '');
  replaceState({ settings: sanitizeSettings({}), projects: [], entries: [] });
}

/*
 * Clave de API para la interpretacion avanzada
 * Por defecto vive en sessionStorage (se borra al cerrar la pestana) y solo se recuerda si la persona lo pide
 */
export function getApiKey() {
  const key = String(store.get('apiKey', '') || sessionStore.get('apiKey') || '');
  return KEY_RE.test(key) ? key : '';
}

export const isKeyRemembered = () => !!store.get('apiKey', '');

export function setApiKey(value, remember) {
  value = String(value || '').trim();
  if (!value) {
    store.del('apiKey');
    sessionStore.set('apiKey', '');
    return true;
  }
  if (!KEY_RE.test(value)) return false;
  if (remember) {
    store.set('apiKey', value);
    sessionStore.set('apiKey', '');
  } else {
    store.del('apiKey');
    sessionStore.set('apiKey', value);
  }
  return true;
}
