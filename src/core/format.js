/* Formato de horas */

const round2 = (n) => Math.round((+n || 0) * 100) / 100;

/* Para tablas: 1.50 */
export const fmtH = (n) => round2(n).toFixed(2);

/* Para texto: 1,5 h */
export function fmtHs(n) {
  const v = round2(n);
  return (Number.isInteger(v) ? String(v) : String(v).replace('.', ',')) + ' h';
}

export const sumH = (list) => list.reduce((s, e) => s + (+e.hours || 0), 0);
