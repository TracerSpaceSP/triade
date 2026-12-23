import { test } from 'node:test';
import assert from 'node:assert/strict';
import { training } from './fixture.mjs';

const memory = new Map();
globalThis.localStorage = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v), removeItem: (k) => memory.delete(k) };
const store = await import('../src/store.js');
const { loadFile, saveTraining, trainingError } = await import('../src/training.js');

const change = (edit) => { const copy = structuredClone(training); edit(copy); return copy; };

test('o arquivo com erro é recusado com o motivo', () => {
  assert.equal(trainingError(training), null);
  assert.match(trainingError(null), /week/);
  assert.match(trainingError(change((t) => { delete t.week.sun; })), /sun/);
  assert.match(trainingError(change((t) => { t.week.mon = 'Z'; })), /"Z", que não existe/);
  assert.match(trainingError(change((t) => { t.workouts.B.exercises = []; })), /treino B/);
  assert.match(trainingError(change((t) => { t.workouts.C.exercises[0].reps = [10]; })), /treino C/);
  assert.match(trainingError(change((t) => { t.workouts.C.exercises[1].name = 'agachamento'; })), /mesmo nome/);
});

test('só regrava quando o conteúdo muda, mesmo com as chaves em outra ordem', () => {
  saveTraining(training);
  const first = store.getEntries().training;
  assert.equal(store.snapshot().training.workouts.C.focus, 'Pernas');
  const shuffled = { workouts: Object.fromEntries(Object.entries(training.workouts).reverse()), week: Object.fromEntries(Object.entries(training.week).reverse()) };
  saveTraining(shuffled);
  assert.equal(store.getEntries().training, first);
  saveTraining(change((t) => { t.week.thu = 'A'; }));
  assert.equal(store.snapshot().training.week.thu, 'A');
});

test('arquivo ausente não apaga o treino; arquivo quebrado avisa', async () => {
  const before = store.getEntries().training;
  globalThis.fetch = async () => new Response('Não encontrado', { status: 404 });
  await loadFile();
  assert.equal(store.getEntries().training, before);
  globalThis.fetch = async () => new Response('{');
  await assert.rejects(loadFile(), /JSON válido/);
  globalThis.fetch = async () => new Response('{"week":{}}');
  await assert.rejects(loadFile(), /treino.json/);
  assert.equal(store.getEntries().training, before);
});
