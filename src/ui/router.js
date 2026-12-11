import { $, $$ } from '../core/dom.js';

/* Navegacion entre vistas con el hash de la URL (#hoy, #historial, #proyectos, #configuracion) */

const VIEWS = ['hoy', 'historial', 'proyectos', 'configuracion'];
const onShow = new Map();

const currentView = () => (VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'hoy');

/* Registra que hacer cuando se muestra una vista */
export function onViewShown(view, fn) {
  onShow.set(view, fn);
}

function show() {
  const view = currentView();
  for (const name of VIEWS) $('#view-' + name).classList.toggle('active', name === view);
  for (const b of $$('.tabs button')) b.setAttribute('aria-selected', String(b.dataset.view === view));
  onShow.get(view)?.();
}

export function initRouter() {
  $$('.tabs button').forEach((b) =>
    b.addEventListener('click', () => {
      location.hash = b.dataset.view;
    })
  );
  window.addEventListener('hashchange', show);
  show();
}
