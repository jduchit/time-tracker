/* Fechas en hora local con formato ISO (AAAA-MM-DD) */

export const pad = (n) => String(n).padStart(2, '0');

export const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const todayISO = () => isoOf(new Date());

export function dateOf(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso, n) {
  const d = dateOf(iso);
  d.setDate(d.getDate() + n);
  return isoOf(d);
}

/* Lunes de la semana de la fecha */
export function weekStart(iso) {
  const d = dateOf(iso);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return isoOf(d);
}

export const monthStart = (iso) => iso.slice(0, 8) + '01';

export function monthEnd(iso) {
  const d = dateOf(iso);
  return isoOf(new Date(d.getFullYear(), d.getMonth() + 1, 0));
}

/* Formato con fichas YYYY YY MM M DD D, por ejemplo M/DD/YYYY */
export function formatDate(iso, pattern) {
  const [y, m, d] = iso.split('-');
  const map = { YYYY: y, YY: y.slice(2), MM: m, M: String(+m), DD: d, D: String(+d) };
  return pattern.replace(/YYYY|YY|MM|M|DD|D/g, (t) => map[t]);
}

export const fmtLong = (iso) =>
  dateOf(iso).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });

export const fmtShort = (iso) =>
  dateOf(iso).toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' });

/* Referencia natural al dia: hoy, ayer o el lunes 7 de diciembre */
export function dayRef(iso) {
  const t = todayISO();
  if (iso === t) return 'hoy';
  if (iso === addDays(t, -1)) return 'ayer';
  return 'el ' + fmtLong(iso);
}
