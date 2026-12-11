import { emit } from './events.js';

/*
 * Persistencia en el navegador
 * localStorage para datos y sessionStorage para la clave de API cuando no se recuerda
 * Si el navegador no deja guardar (modo privado o cuota llena) se usa memoria y se avisa una vez
 */
const PREFIX = 'registro-horas.v1.';
const memory = {};
let warned = false;

export const store = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem(PREFIX + key);
      return v == null ? fallback : JSON.parse(v);
    } catch {
      return key in memory ? memory[key] : fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      memory[key] = value;
      if (!warned) {
        warned = true;
        emit('storage:unavailable');
      }
    }
  },
  del(key) {
    try {
      localStorage.removeItem(PREFIX + key);
    } catch {
      /* sin almacenamiento disponible */
    }
    delete memory[key];
  }
};

export const sessionStore = {
  get(key) {
    try {
      return sessionStorage.getItem(PREFIX + key) || '';
    } catch {
      return '';
    }
  },
  set(key, value) {
    try {
      if (value) sessionStorage.setItem(PREFIX + key, value);
      else sessionStorage.removeItem(PREFIX + key);
    } catch {
      /* sin almacenamiento disponible */
    }
  }
};
