import { parsePayload } from './parse.js';

const MAX_BYTES = 10_000_000;

const reply = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

async function sameSecret(a, b) {
  const digest = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

/** db: { save(userId, rows), remove(userId, ids) } */
export async function handle(req, { key, userId, zone, db }) {
  if (!key || !userId) return reply(503, { error: 'Função sem TRIADE_INGEST_KEY ou TRIADE_USER_ID' });
  if (req.method !== 'POST') return reply(405, { error: 'Use POST' });
  if (!(await sameSecret(req.headers.get('x-api-key') ?? '', key))) return reply(401, { error: 'Chave inválida' });
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BYTES) return reply(413, { error: 'Envio grande demais' });

  let payload;
  try {
    const text = await req.text();
    if (text.length > MAX_BYTES) return reply(413, { error: 'Envio grande demais' });
    payload = JSON.parse(text);
  } catch {
    return reply(400, { error: 'JSON inválido' });
  }

  const { rows, deleted, skipped } = parsePayload(payload, zone);
  try {
    if (rows.length) await db.save(userId, rows);
    if (deleted.length) await db.remove(userId, deleted);
  } catch (error) {
    console.error('Falha ao gravar', error);
    return reply(500, { error: 'Falha ao gravar' }); // sem 2xx, o app reenvia depois
  }
  return reply(200, { ok: true, saved: rows.length, deleted: deleted.length, skipped });
}
