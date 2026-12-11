import { S } from '../core/state.js';
import { on } from '../core/events.js';
import { $, h, clear, toast, confirmBox } from '../core/dom.js';
import { norm, splitList, splitLines } from '../core/text.js';
import { byName, projectById, addProject, updateProject, setProjectActive, removeProject, mergeProjects, entriesUsingProject } from '../domain/projects.js';
import { readRows, rowsToProjects, linesToProjects } from '../io/importer.js';

/* Vista Proyectos: alta, importacion, edicion y lista */

let filter = '';

const formValues = (prefix) => ({
  name: $(`#${prefix}Name`).value,
  devops: $(`#${prefix}Devops`).value,
  aliases: splitList($(`#${prefix}Aliases`).value),
  tasks: splitLines($(`#${prefix}Tasks`).value)
});

function openEditor(id) {
  const p = projectById(id);
  if (!p) return;
  const dlg = $('#projectDialog');
  $('#eName').value = p.name;
  $('#eDevops').value = p.devops;
  $('#eAliases').value = p.aliases.join(', ');
  $('#eTasks').value = p.tasks.join('\n');
  $('#eActive').checked = p.active;
  dlg.returnValue = '';
  dlg.addEventListener(
    'close',
    () => {
      if (dlg.returnValue !== 'ok') return;
      const res = updateProject(id, formValues('e'), $('#eActive').checked);
      toast(res.error || 'Proyecto actualizado.', res.error ? 'error' : '');
    },
    { once: true }
  );
  dlg.showModal();
}

async function confirmRemove(id) {
  const p = projectById(id);
  if (!p) return;
  const used = entriesUsingProject(id);
  const msg = used ? `${p.name}\n\nTiene ${used} registro(s). Los registros se conservan con el nombre actual.` : p.name;
  if (await confirmBox('Eliminar proyecto', msg, 'Eliminar', true)) removeProject(id);
}

function renderProjects() {
  const q = norm(filter);
  const list = [...S.projects].sort(byName).filter((p) => !q || norm(`${p.name} ${p.devops} ${p.aliases.join(' ')}`).includes(q));
  $('#pCount').textContent = String(S.projects.length);

  const table = clear($('#pTable'));
  table.append(
    h(
      'thead',
      null,
      h('tr', null, ...['Nombre', 'IdDevOps', 'Alias', 'Tareas', 'Activo'].map((t) => h('th', null, t)), h('th', null, h('span', { class: 'sr-only' }, 'Acciones')))
    )
  );
  const body = h('tbody');
  if (!list.length) {
    body.append(h('tr', null, h('td', { colSpan: 6, class: 'empty' }, S.projects.length ? 'Ningún proyecto coincide.' : 'Aún no hay proyectos.')));
  }
  for (const p of list) {
    body.append(
      h(
        'tr',
        null,
        h('td', { class: 'static' }, p.name),
        h('td', { class: 'static num' }, p.devops || '—'),
        h('td', { class: 'static' }, p.aliases.join(', ') || '—'),
        h('td', { class: 'static', title: p.tasks.join('\n') }, String(p.tasks.length)),
        h('td', { class: 'static' }, h('input', { type: 'checkbox', checked: p.active, 'aria-label': 'Activo', onchange: (ev) => setProjectActive(p.id, ev.target.checked) })),
        h(
          'td',
          { class: 'static nowrap' },
          h('button', { type: 'button', class: 'btn sm', onclick: () => openEditor(p.id) }, 'Editar'),
          ' ',
          h('button', { type: 'button', class: 'btn ghost sm', title: 'Eliminar', 'aria-label': 'Eliminar proyecto', onclick: () => confirmRemove(p.id) }, '×')
        )
      )
    );
  }
  table.append(body);
}

const importMessage = (r) => `Importación lista: ${r.added} nuevos, ${r.updated} actualizados.`;

export function initProjects() {
  $('#projectForm').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const res = addProject(formValues('p'));
    if (res.error) return toast(res.error, 'error');
    ev.target.reset();
    toast('Proyecto agregado.');
  });

  $('#pFile').addEventListener('change', async (ev) => {
    const file = ev.target.files[0];
    if (!file) return;
    try {
      const list = rowsToProjects(await readRows(file));
      if (!list.length) toast('No encontré proyectos en el archivo.', 'error');
      else toast(importMessage(mergeProjects(list)));
    } catch (err) {
      toast(err.message || 'No se pudo leer el archivo.', 'error');
    } finally {
      ev.target.value = '';
    }
  });

  $('#btnPasteImport').addEventListener('click', () => {
    const list = linesToProjects($('#pPaste').value);
    if (!list.length) return toast('Pega al menos un proyecto.', 'error');
    $('#pPaste').value = '';
    toast(importMessage(mergeProjects(list)));
  });

  $('#pFilter').addEventListener('input', (ev) => {
    filter = ev.target.value;
    renderProjects();
  });

  on('projects', renderProjects);
  renderProjects();
}
