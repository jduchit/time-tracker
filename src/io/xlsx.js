/*
 * Lector minimo de .xlsx sin librerias externas
 * Un .xlsx es un zip con XML adentro, se leen la primera hoja y los textos compartidos
 * Tiene limites de tamano para frenar archivos manipulados que se inflan al descomprimir
 */

const MAX_UNZIPPED_BYTES = 40 * 1024 * 1024;
const MAX_ENTRIES = 2000;
const MAX_ROWS = 20000;
const MAX_COLUMN = 200;

const fail = (msg) => {
  throw new Error(msg);
};

/* Indice del zip y funcion para leer cada archivo como texto */
function openZip(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) fail('El archivo no parece un Excel válido.');

  const count = dv.getUint16(eocd + 10, true);
  let ptr = dv.getUint32(eocd + 16, true);
  const entries = new Map();
  for (let n = 0; n < count && n < MAX_ENTRIES; n++) {
    if (ptr + 46 > buf.length || dv.getUint32(ptr, true) !== 0x02014b50) break;
    const nameLen = dv.getUint16(ptr + 28, true);
    entries.set(new TextDecoder().decode(buf.subarray(ptr + 46, ptr + 46 + nameLen)), {
      method: dv.getUint16(ptr + 10, true),
      compSize: dv.getUint32(ptr + 20, true),
      size: dv.getUint32(ptr + 24, true),
      local: dv.getUint32(ptr + 42, true)
    });
    ptr += 46 + nameLen + dv.getUint16(ptr + 30, true) + dv.getUint16(ptr + 32, true);
  }

  let total = 0;
  return async (name) => {
    const e = entries.get(name);
    if (!e) return null;
    total += e.size;
    if (e.size > MAX_UNZIPPED_BYTES || total > MAX_UNZIPPED_BYTES) fail('El Excel es demasiado grande para importarlo.');
    if (e.local + 30 > buf.length || dv.getUint32(e.local, true) !== 0x04034b50) fail('El archivo no parece un Excel válido.');
    const start = e.local + 30 + dv.getUint16(e.local + 26, true) + dv.getUint16(e.local + 28, true);
    const data = buf.subarray(start, start + e.compSize);
    if (e.method === 0) return new TextDecoder().decode(data);
    if (e.method !== 8 || typeof DecompressionStream === 'undefined') fail('No se pudo leer el Excel en este navegador. Guárdalo como .csv.');

    // El tamano declarado puede ser falso, se cuenta lo que realmente sale
    const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const chunks = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      got += value.length;
      if (got > MAX_UNZIPPED_BYTES) {
        reader.cancel();
        fail('El Excel es demasiado grande para importarlo.');
      }
      chunks.push(value);
    }
    return new TextDecoder().decode(await new Blob(chunks).arrayBuffer());
  };
}

function parseXml(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) fail('El Excel tiene un formato que no se pudo leer.');
  return doc;
}

const byLocalName = (node, name) => [...node.getElementsByTagNameNS('*', name)];

function columnIndex(ref) {
  let n = 0;
  for (const ch of String(ref).replace(/\d+/g, '').toUpperCase()) n = n * 26 + ch.charCodeAt(0) - 64;
  return n - 1;
}

/* Ruta de la primera hoja segun el libro, con respaldo a sheet1.xml */
async function firstSheetPath(read) {
  const workbook = await read('xl/workbook.xml');
  const rels = await read('xl/_rels/workbook.xml.rels');
  if (!workbook || !rels) return 'xl/worksheets/sheet1.xml';
  const sheet = byLocalName(parseXml(workbook), 'sheet')[0];
  const rid = sheet && [...sheet.attributes].find((a) => a.localName === 'id')?.value;
  const rel = rid && byLocalName(parseXml(rels), 'Relationship').find((r) => r.getAttribute('Id') === rid);
  const target = rel && rel.getAttribute('Target');
  if (!target || !/^[\w/.-]+$/.test(target) || target.includes('..')) return 'xl/worksheets/sheet1.xml';
  return target.startsWith('/') ? target.slice(1) : 'xl/' + target.replace(/^\.\//, '');
}

/* Devuelve las filas de la primera hoja como arreglos de texto */
export async function readXlsx(buf) {
  const read = openZip(buf);
  const sheetXml = await read(await firstSheetPath(read));
  if (!sheetXml) fail('No encontré hojas en el Excel.');
  const sharedXml = await read('xl/sharedStrings.xml');
  const shared = sharedXml
    ? byLocalName(parseXml(sharedXml), 'si').map((si) => byLocalName(si, 't').map((t) => t.textContent).join(''))
    : [];

  const rows = [];
  for (const row of byLocalName(parseXml(sheetXml), 'row').slice(0, MAX_ROWS)) {
    const out = [];
    for (const c of byLocalName(row, 'c')) {
      const i = c.getAttribute('r') ? columnIndex(c.getAttribute('r')) : out.length;
      if (i < 0 || i > MAX_COLUMN) continue;
      const type = c.getAttribute('t');
      const v = byLocalName(c, 'v')[0]?.textContent ?? '';
      if (type === 's') out[i] = shared[+v] ?? '';
      else if (type === 'inlineStr') out[i] = byLocalName(c, 't').map((x) => x.textContent).join('');
      else out[i] = v;
    }
    const filled = Array.from(out, (x) => x ?? '');
    if (filled.some((x) => String(x).trim())) rows.push(filled);
  }
  return rows;
}
