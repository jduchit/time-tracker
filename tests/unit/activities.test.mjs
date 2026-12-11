import { test } from 'node:test';
import assert from 'node:assert/strict';

/* El modulo lee el almacenamiento del navegador al cargarse, aqui se reemplaza por uno vacio */
const empty = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.localStorage = empty;
globalThis.sessionStorage = empty;

const { splitActivities } = await import('../../src/parser/activities.js');

test('splits on a connector when both sides have hours', () => {
  assert.deepEqual(splitActivities('2h banco y 1h daily'), ['2h banco', '1h daily']);
});

test('splits on commas and periods when both sides have hours', () => {
  assert.deepEqual(splitActivities('2h banco, 1h daily. 30min correo'), ['2h banco', '1h daily', '30min correo']);
});

test('always splits on semicolons and line breaks, even without hours on one side', () => {
  assert.deepEqual(splitActivities('banco; daily 1h'), ['banco', 'daily 1h']);
  assert.deepEqual(splitActivities('banco\ndaily 1h'), ['banco', 'daily 1h']);
});

test('keeps one activity together when only one side has hours', () => {
  const text = 'revision del modelo y ajuste del banco 2h';
  assert.deepEqual(splitActivities(text), [text]);
});
