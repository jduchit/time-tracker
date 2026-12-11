import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanText, cleanDictation, norm, tokens, hasPhrase } from '../../src/core/text.js';
import { fmtH, fmtHs, sumH } from '../../src/core/format.js';

test('cleanText removes control and invisible characters', () => {
  assert.equal(cleanText('a\u0000b\u202Ec'), 'a bc');
  assert.equal(cleanText('x\u200Bz'), 'xz');
});

test('cleanText collapses spaces and limits the length', () => {
  assert.equal(cleanText('  a   b  ', 10), 'a b');
  assert.equal(cleanText('abcdef', 3), 'abc');
  assert.equal(cleanText(null, 5), '');
});

test('cleanText keeps line breaks only when asked to', () => {
  assert.equal(cleanText('a\n\n\n\nb', 20, true), 'a\n\nb');
  assert.equal(cleanText('a\nb', 20), 'a b');
});

test('norm lowercases and removes accents and symbols', () => {
  assert.equal(norm('Revisión del Módulo!'), 'revision del modulo');
});

test('tokens drops stop words and short words', () => {
  assert.deepEqual(tokens('Revisión del modelo de datos'), ['revision', 'modelo', 'datos']);
});

test('hasPhrase matches whole words only', () => {
  assert.equal(hasPhrase('revision del banco', 'del banco'), true);
  assert.equal(hasPhrase('revision del bancos', 'del banco'), false);
  assert.equal(hasPhrase('revision', ''), false);
});

test('hour formatting', () => {
  assert.equal(fmtH(1.5), '1.50');
  assert.equal(fmtHs(1.5), '1,5 h');
  assert.equal(fmtHs(2), '2 h');
  assert.equal(sumH([{ hours: 1 }, { hours: '0.5' }, {}]), 1.5);
});

test('cleanDictation removes spoken fillers and keeps the meaning', () => {
  assert.equal(cleanDictation('eh, o sea, estuve dos horas en el banco'), 'estuve dos horas en el banco');
  assert.equal(cleanDictation('mmm revise el modelo pues 1 hora'), 'revise el modelo 1 hora');
  assert.equal(cleanDictation('Pues hice la daily'), 'hice la daily');
});

test('cleanDictation does not touch words that only contain a filler', () => {
  assert.equal(cleanDictation('ehecatl, empuje, homónimo, puesto'), 'ehecatl, empuje, homónimo, puesto');
  assert.equal(cleanDictation('1 hora en soporte'), '1 hora en soporte');
  assert.equal(cleanDictation(''), '');
});
