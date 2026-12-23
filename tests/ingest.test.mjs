import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePayload } from '../supabase/functions/triade-ingest/parse.js';
import { handle } from '../supabase/functions/triade-ingest/handler.js';
import { fromRecords } from '../src/hc.js';

const payload = {
  timestamp: '2026-12-23T09:00:00-03:00', app_version: '1.9.30', timezone: 'America/Sao_Paulo',
  steps: [
    { count: 4000, start_time: '2026-12-22T00:00:00-03:00', end_time: '2026-12-23T00:00:00-03:00' },
    { count: 8421, start_time: '2026-12-22T00:00:00-03:00', end_time: '2026-12-23T00:00:00-03:00' },
  ],
  sleep: [{ session_end_time: '2026-12-23T06:30:00-03:00', duration_seconds: 27000, stages: [], metadata: { id: 'sono-1' } }],
  exercise: [
    { type: '56', start_time: '2026-12-22T18:00:00-03:00', end_time: '2026-12-22T18:32:00-03:00', duration_seconds: 1920, distance_meters: 5200, avg_heart_rate_bpm: 151, metadata: { id: 'ex-1' } },
    { type: '70', start_time: '2026-12-22T23:30:00-03:00', end_time: '2026-12-23T00:15:00-03:00', duration_seconds: 2700, metadata: { id: 'ex-2' } },
    { type: '0', start_time: '2026-12-22T10:00:00-03:00', end_time: '2026-12-22T10:10:00-03:00', duration_seconds: 600, metadata: { id: 'ex-3' } },
  ],
  total_calories: [{ calories: 2100.6, start_time: '2026-12-22T00:00:00-03:00', end_time: '2026-12-23T00:00:00-03:00' }],
  weight: [{ kilograms: 82.4, time: '2026-12-23T07:00:00-03:00', metadata: { id: 'p-1' } }],
  heart_rate: [{ bpm: 70, time: '2026-12-23T07:00:00-03:00' }],
  deleted: [{ type: 'exercise', id: 'ex-0' }, { type: 'heart_rate', id: 'x' }],
};

test('converte o envio, guardando o total mais recente do dia e ignorando o que não usa', () => {
  const { rows, deleted, skipped } = parsePayload(payload);
  assert.equal(skipped, 0);
  assert.deepEqual(deleted, ['ex-0']);
  assert.equal(rows.length, 7);
  assert.equal(rows.find((r) => r.kind === 'total_calories').value.kcal, 2100.6);
  const steps = rows.filter((r) => r.kind === 'steps');
  assert.equal(steps.length, 1);
  assert.equal(steps[0].value.count, 8421);
  assert.equal(rows.find((r) => r.id === 'sono-1').day, '2026-12-23');
  assert.equal(rows.find((r) => r.id === 'ex-2').day, '2026-12-22');
});

test('horário em UTC é convertido para o dia local', () => {
  const { rows } = parsePayload({ weight: [{ kilograms: 80, time: '2026-12-23T01:00:00Z' }] });
  assert.equal(rows[0].day, '2026-12-22');
});

test('registro quebrado é descartado sem derrubar o envio', () => {
  const { rows, skipped } = parsePayload({ steps: [{ count: 'x' }, null], weight: [{ kilograms: 80, time: '2026-12-23T07:00:00-03:00' }] });
  assert.equal(rows.length, 1);
  assert.equal(skipped, 2);
});

test('registros viram atividades, sono e peso', () => {
  const { activities, sleep, weights } = fromRecords(parsePayload(payload).rows);
  assert.deepEqual(activities.map((a) => [a.stat, a.name, a.minutes]), [['cardio', 'Corrida', 32], ['strength', 'Musculação', 45]]);
  assert.equal(activities[0].km, 5.2);
  assert.equal(sleep['2026-12-23'], 7.5);
  assert.equal(weights[0].kg, 82.4);
});

const post = (body, key) => new Request('http://x/', { method: 'POST', body, headers: key ? { 'x-api-key': key } : {} });
const setup = () => {
  const calls = [];
  const db = { save: async (u, r) => calls.push(['save', u, r.length]), remove: async (u, i) => calls.push(['remove', u, i]) };
  return { calls, opts: { key: 'segredo', userId: 'u1', db } };
};

test('recusa chave errada ou ausente sem tocar no banco', async () => {
  const { calls, opts } = setup();
  assert.equal((await handle(post('{}', 'errada'), opts)).status, 401);
  assert.equal((await handle(post('{}'), opts)).status, 401);
  assert.equal((await handle(post('{}', 'x'), { ...opts, key: undefined })).status, 503);
  assert.equal(calls.length, 0);
});

test('grava, apaga e responde 200; teste vazio também passa', async () => {
  const { calls, opts } = setup();
  const res = await handle(post(JSON.stringify(payload), 'segredo'), opts);
  assert.deepEqual(await res.json(), { ok: true, saved: 7, deleted: 1, skipped: 0 });
  assert.deepEqual(calls, [['save', 'u1', 7], ['remove', 'u1', ['ex-0']]]);
  assert.equal((await handle(post('{}', 'segredo'), opts)).status, 200);
});

test('falha no banco responde 500 para a ponte reenviar', async () => {
  const { opts } = setup();
  opts.db.save = async () => { throw new Error('fora do ar'); };
  assert.equal((await handle(post(JSON.stringify(payload), 'segredo'), opts)).status, 500);
  assert.equal((await handle(post('{', 'segredo'), opts)).status, 400);
});
