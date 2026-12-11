import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findHours } from '../../src/parser/hours.js';

/* Duraciones validas y su valor en horas */
const VALID = [
  ['2h', 2],
  ['2 horas', 2],
  ['media hora', 0.5],
  ['1.5h', 1.5],
  ['1,5 horas', 1.5],
  ['90 min', 1.5],
  ['1h30', 1.5],
  ['45min', 0.75],
  ['una hora y media', 1.5],
  ['2h banco', 2],
  ['30 min de daily', 0.5],
  ['de 9 a 11', 2]
];

for (const [text, hours] of VALID) {
  test(`reads ${hours} h from "${text}"`, () => {
    assert.equal(findHours(text)?.hours, hours);
  });
}

/* Textos sin duracion o fuera de rango */
for (const text of ['', 'sin horas', '0h', '25h']) {
  test(`finds no duration in "${text}"`, () => {
    assert.equal(findHours(text), null);
  });
}

test('reports where the duration is in the text', () => {
  assert.deepEqual(findHours('2h banco'), { hours: 2, index: 0, length: 2 });
});
