import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const memory = new Map();
globalThis.localStorage = {
  getItem: (k) => memory.get(k) ?? null,
  setItem: (k, v) => memory.set(k, String(v)),
  removeItem: (k) => memory.delete(k),
};
const store = await import('../src/store.js');
const cloud = await import('../src/cloud.js');

const URL_ = 'https://abc.supabase.co';
let server;
const json = (status, body) => new Response(body === null ? null : JSON.stringify(body), { status });

globalThis.fetch = async (url, options = {}) => {
  const { pathname, searchParams } = new URL(url);
  server.calls.push(`${options.method ?? 'GET'} ${pathname}`);
  if (server.offline) throw new TypeError('Failed to fetch');
  if (pathname === '/auth/v1/token') {
    if (server.authStatus) return json(server.authStatus, { msg: 'Invalid login credentials' });
    return json(200, { access_token: 'a', refresh_token: 'r', expires_in: 3600, user: { email: 'eu@exemplo.com' } });
  }
  assert.equal(options.headers.authorization, 'Bearer a');
  if (options.method === 'POST') {
    server.pushed.push(...JSON.parse(options.body));
    return json(201, null);
  }
  const rows = { triade_entries: server.entries, triade_records: server.records, triade_daily: server.daily, triade_assessments: server.assessments }[pathname.split('/').at(-1)];
  const offset = Number(searchParams.get('offset'));
  return json(200, rows.slice(offset, offset + Number(searchParams.get('limit'))));
};

beforeEach(() => {
  server = { calls: [], pushed: [], entries: [], records: [], daily: [], assessments: [], offline: false, authStatus: 0 };
});

test('sem login, sincronizar não faz nada', async () => {
  assert.equal(await cloud.sync(), false);
  assert.equal(server.calls.length, 0);
});

test('recusa endereço fora do Supabase e chave secreta antes de enviar a senha', async () => {
  await assert.rejects(cloud.signIn('https://golpe.com', 'k', 'e', 's'), /formato/);
  await assert.rejects(cloud.signIn(URL_, 'sb_secret_x', 'e', 's'), /secreta/);
  assert.equal(server.calls.length, 0);
});

test('senha errada mostra o erro e não guarda sessão', async () => {
  server.authStatus = 400;
  await assert.rejects(cloud.signIn(URL_, 'k', 'e', 's'), /Invalid login/);
  assert.equal(store.session.get(), null);
});

test('envia o que é novo aqui, traz o remoto e pagina acima de mil linhas', async () => {
  await cloud.signIn(`${URL_}/`, 'k', 'e', 's');
  const id = store.add({ type: 'workout', stat: 'cardio', name: 'Corrida', minutes: 30, km: null, at: Date.now() - 1000 });
  server.entries = [{ id: 'remoto', data: { type: 'weight', kg: 80, at: Date.now() }, updated_ms: 5, deleted: false }];
  server.records = Array.from({ length: 1500 }, (_, i) => ({
    id: `r${i}`, kind: 'weight', day: '2026-12-01', start_at: '2026-12-01T10:00:00+00:00', end_at: '2026-12-01T10:00:00+00:00', value: { kg: 81 },
  }));
  server.daily = [{ day: '2026-12-22', steps: 9000, kcal: null }, { day: '2026-12-21', steps: null, kcal: 2100 }];
  server.assessments = [{ checkin_id: 'c', checkin_ms: 1, created_at: '2026-12-22T10:00:00+00:00', status: 'stable', summary: 's', highlights: [], alerts: [], plan: { steps: 9000 } }];
  assert.equal(await cloud.sync(), true);
  assert.deepEqual(server.pushed.map((e) => e.id), [id]);
  const snap = store.snapshot();
  assert.equal(snap.weights.length, 1501);
  assert.deepEqual(snap.steps, { '2026-12-22': 9000 });
  assert.deepEqual(snap.kcal, { '2026-12-21': 2100 });
  assert.equal(snap.assessments[0].at, Date.parse('2026-12-22T10:00:00Z'));
  assert.equal(snap.activities.length, 1);
});

test('a edição mais recente vence nos dois sentidos', async () => {
  const id = store.add({ type: 'weight', kg: 70, at: 1 });
  const mine = store.getEntries()[id].updated_ms;
  server.entries = [{ id, data: { type: 'weight', kg: 99, at: 1 }, updated_ms: mine - 1, deleted: false }];
  await cloud.sync();
  assert.equal(store.getEntries()[id].data.kg, 70);
  assert.ok(server.pushed.some((e) => e.id === id));
  server.entries = [{ id, data: { type: 'weight', kg: 71, at: 1 }, updated_ms: mine + 10, deleted: false }];
  await cloud.sync();
  assert.equal(store.getEntries()[id].data.kg, 71);
});

test('sem rede, os dados locais ficam intactos', async () => {
  const before = JSON.stringify(store.getEntries());
  server.offline = true;
  await assert.rejects(cloud.sync(), /continuam salvos/);
  assert.equal(JSON.stringify(store.getEntries()), before);
  assert.ok(store.session.get());
});

test('sessão expirada pede novo login', async () => {
  store.session.set({ ...store.session.get(), expires: 0 });
  server.authStatus = 400;
  await assert.rejects(cloud.sync(), /expirou/);
  assert.equal(store.session.get(), null);
});

test('backup vai e volta; arquivo estranho é recusado', () => {
  const text = store.exportBackup();
  assert.ok(!text.includes('Bearer') && !text.includes('refresh'));
  assert.equal(store.importBackup(text), Object.keys(store.getEntries()).length);
  assert.throws(() => store.importBackup('{"app":"outro"}'), /não é um backup/);
  assert.throws(() => store.importBackup('oi'), /válido/);
});
