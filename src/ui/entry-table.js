import { S } from '../core/state.js';
import { $, $$, h, clear, toast, confirmBox } from '../core/dom.js';
import { fmtH, sumH } from '../core/format.js';
import { activeProjects, projectById } from '../domain/projects.js';
import { updateEntry, removeEntries, entryById } from '../domain/entries.js';

/* Tabla editable de registros, se usa en Hoy y en Historial */

function projectOptions(selectedId, emptyLabel, fallbackName) {
  const active = activeProjects();
  // La opcion vacia solo aparece en registros antiguos que quedaron sin proyecto
  const options = [...(selectedId ? [] : [h('option', { value: '' }, emptyLabel)]), ...active.map((p) => h('option', { value: p.id }, p.name))];
  if (selectedId && !active.some((p) => p.id === selectedId)) {
    const p = projectById(selectedId);
    options.push(h('option', { value: selectedId }, p ? p.name + ' (inactivo)' : (fallbackName || 'Proyecto') + ' (eliminado)'));
  }
  return options;
}

function edit(id, field, value, input) {
  if (!updateEntry(id, field, value)) {
    toast('Valor no válido.', 'error');
    if (input) input.value = entryById(id)?.[field] ?? '';
  }
}

async function confirmDelete(id) {
  const e = entryById(id);
  if (!e) return;
  if (await confirmBox('Eliminar registro', `${e.task || 'Sin tarea'} · ${fmtH(e.hours)} h`, 'Eliminar', true)) removeEntries([id]);
}

function row(e, showDate) {
  const devops = h('input', { type: 'text', value: e.devops, maxLength: 40, 'aria-label': 'IdDevOps', onchange: (ev) => edit(e.id, 'devops', ev.target.value) });
  const project = h('select', { 'aria-label': 'Proyecto' }, projectOptions(e.projectId, 'Elige un proyecto', e.project));
  project.value = e.projectId;
  project.addEventListener('change', () => {
    edit(e.id, 'projectId', project.value);
    // Si el cambio no era valido se vuelve a mostrar el proyecto que quedo guardado
    project.value = entryById(e.id)?.projectId ?? '';
    devops.value = entryById(e.id)?.devops || '';
  });
  return h(
    'tr',
    null,
    showDate && h('td', null, h('input', { type: 'date', value: e.date, 'aria-label': 'Fecha', onchange: (ev) => edit(e.id, 'date', ev.target.value, ev.target) })),
    h('td', { class: 'col-project' }, project),
    h('td', { class: 'col-devops' }, devops),
    h('td', { class: 'col-task' }, h('input', { type: 'text', value: e.task, maxLength: 200, 'aria-label': 'Tarea', onchange: (ev) => edit(e.id, 'task', ev.target.value) })),
    h(
      'td',
      { class: 'col-desc' },
      h('input', {
        type: 'text',
        value: e.description,
        maxLength: 300,
        placeholder: S.settings.descFallback ? '(igual a la tarea)' : '',
        'aria-label': 'Descripción',
        onchange: (ev) => edit(e.id, 'description', ev.target.value)
      })
    ),
    h('td', { class: 'right' }, h('input', { type: 'number', value: e.hours, min: 0, max: 24, step: 0.25, class: 'num', 'aria-label': 'Horas', onchange: (ev) => edit(e.id, 'hours', ev.target.value, ev.target) })),
    h('td', null, h('button', { type: 'button', class: 'btn ghost sm', title: 'Eliminar', 'aria-label': 'Eliminar registro', onclick: () => confirmDelete(e.id) }, '×'))
  );
}

export function renderEntryTable(table, list, { showDate = false } = {}) {
  clear(table);
  const cols = showDate ? 7 : 6;
  table.append(
    h(
      'thead',
      null,
      h(
        'tr',
        null,
        showDate && h('th', null, 'Fecha'),
        h('th', null, 'Proyecto'),
        h('th', null, 'IdDevOps'),
        h('th', null, 'Tarea'),
        h('th', null, 'Descripción'),
        h('th', { class: 'right' }, 'Horas'),
        h('th', null, h('span', { class: 'sr-only' }, 'Acciones'))
      )
    )
  );
  const body = h('tbody');
  if (!list.length) body.append(h('tr', null, h('td', { colSpan: cols, class: 'empty' }, 'Sin registros.')));
  for (const e of list) body.append(row(e, showDate));
  table.append(body);
  if (list.length) {
    table.append(h('tfoot', null, h('tr', null, h('td', { colSpan: cols - 2 }, 'Total'), h('td', { class: 'right num js-total' }, fmtH(sumH(list))), h('td'))));
  }
  table.dataset.ids = list.map((e) => e.id).join(',');
}

/* Recalcula los totales sin redibujar, para no perder el foco mientras se edita */
export function refreshTotals() {
  for (const t of $$('table[data-ids]')) {
    const cell = $('.js-total', t);
    if (!cell) continue;
    const ids = new Set(t.dataset.ids.split(','));
    cell.textContent = fmtH(sumH(S.entries.filter((e) => ids.has(e.id))));
  }
}
