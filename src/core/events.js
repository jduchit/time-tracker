/*
 * Bus de eventos minimo
 * Los modulos de datos avisan cambios y la interfaz se suscribe, asi no dependen entre si
 *
 * Eventos usados
 *   entries   registros cambiaron (payload { light } cuando basta refrescar totales)
 *   projects  proyectos cambiaron
 *   settings  configuracion cambio
 *   day       cambio el dia activo
 *   chat      cambio la conversacion
 *   storage:unavailable  el navegador no permite guardar
 */
const listeners = new Map();

export function on(event, fn) {
  if (!listeners.has(event)) listeners.set(event, new Set());
  listeners.get(event).add(fn);
  return () => listeners.get(event).delete(fn);
}

export function emit(event, payload) {
  for (const fn of listeners.get(event) || []) fn(payload);
}
