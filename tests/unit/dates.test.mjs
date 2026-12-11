import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractDate } from '../../src/parser/dates.js';
import { todayISO, addDays, dateOf } from '../../src/core/dates.js';

/* Las pruebas relativas se calculan con la fecha de hoy para no depender del dia en que corren */

test('reads relative days at the start of the message', () => {
  assert.deepEqual(extractDate('hoy 1h'), { date: todayISO(), rest: '1h' });
  assert.deepEqual(extractDate('ayer 2h banco'), { date: addDays(todayISO(), -1), rest: '2h banco' });
  assert.deepEqual(extractDate('anteayer 1h'), { date: addDays(todayISO(), -2), rest: '1h' });
});

test('reads a weekday at the end of the message as the most recent one', () => {
  const { date, rest } = extractDate('2h banco el lunes');
  const diff = (dateOf(todayISO()) - dateOf(date)) / 86400000;
  assert.equal(dateOf(date).getDay(), 1);
  assert.ok(diff >= 0 && diff <= 7, `unexpected distance of ${diff} days`);
  assert.equal(rest, '2h banco');
});

test('reads a day and month with an explicit year', () => {
  assert.deepEqual(extractDate('el 3 de diciembre de 2020 2h banco'), { date: '2020-12-03', rest: '2h banco' });
  assert.deepEqual(extractDate('3/12/2020 2h'), { date: '2020-12-03', rest: '2h' });
});

test('never returns a date in the future when the year is missing', () => {
  const { date } = extractDate('el 31 de diciembre 1h');
  assert.ok(date <= todayISO(), `${date} is in the future`);
});

test('rejects dates that do not exist', () => {
  const text = 'el 30 de febrero 1h';
  assert.deepEqual(extractDate(text), { date: null, rest: text });
});

test('leaves the text alone when there is no date', () => {
  assert.deepEqual(extractDate('2h banco'), { date: null, rest: '2h banco' });
});
