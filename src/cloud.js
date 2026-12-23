import * as store from './store.js';
import { DAY, dayKey } from './format.js';

const PAGE = 1000; // limite padrão de linhas por resposta do Supabase
const HISTORY_DAYS = 400;

export class CloudError extends Error {}

async function call(url, options) {
  let res;
  try {
    res = await fetch(url, { ...options, signal: AbortSignal.timeout(15_000) });
  } catch {
    throw new CloudError('Sem conexão com o servidor. Seus dados continuam salvos no celular.');
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const error = new CloudError(body?.msg ?? body?.message ?? body?.error_description ?? `O servidor respondeu ${res.status}.`);
    error.status = res.status;
    throw error;
  }
  return body;
}

async function auth(config, grant, body) {
  const data = await call(`${config.url}/auth/v1/token?grant_type=${grant}`, {
    method: 'POST',
    headers: { apikey: config.key, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  store.session.set({ access: data.access_token, refresh: data.refresh_token, expires: Date.now() + data.expires_in * 1000, email: data.user?.email });
}

export async function signIn(url, key, email, password) {
  const config = { url: url.trim().replace(/\/+$/, ''), key: key.trim() };
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(config.url)) {
    throw new CloudError('O endereço deve ter o formato https://seu-projeto.supabase.co');
  }
  if (/^sb_secret_/.test(config.key)) throw new CloudError('Essa é a chave secreta. Use a chave "publishable".');
  await auth(config, 'password', { email, password });
  store.cloudConfig.set(config);
}

export function signOut() {
  store.session.set(null);
}

async function headers(config) {
  let current = store.session.get();
  if (current.expires < Date.now() + 60_000) {
    try {
      await auth(config, 'refresh_token', { refresh_token: current.refresh });
    } catch (error) {
      if (error.status >= 400 && error.status < 500) {
        store.session.set(null);
        throw new CloudError('Sua sessão expirou. Entre de novo em Ajustes.');
      }
      throw error;
    }
    current = store.session.get();
  }
  return { apikey: config.key, authorization: `Bearer ${current.access}`, 'content-type': 'application/json' };
}

async function readAll(config, head, path) {
  const rows = [];
  for (let offset = 0; ; offset += PAGE) {
    const page = await call(`${config.url}/rest/v1/${path}&limit=${PAGE}&offset=${offset}`, { headers: head });
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

let running = null;

/** Envia o que mudou aqui e traz o resto. Chamadas simultâneas compartilham a mesma execução. */
export function sync() {
  running ??= run().finally(() => { running = null; });
  return running;
}

async function run() {
  const config = store.cloudConfig.get();
  if (!config || !store.session.get()) return false;
  const head = await headers(config);
  const since = dayKey(Date.now() - HISTORY_DAYS * DAY);

  const [remote, records, daily, assessments] = await Promise.all([
    readAll(config, head, 'triade_entries?select=id,data,updated_ms,deleted&order=id'),
    readAll(config, head, `triade_records?select=id,kind,day,start_at,end_at,value&kind=not.in.(steps,total_calories)&day=gte.${since}&order=id`),
    readAll(config, head, `triade_daily?select=day,steps,kcal&day=gte.${since}&order=day`),
    readAll(config, head, 'triade_assessments?select=checkin_id,checkin_ms,created_at,status,summary,highlights,alerts,plan&order=created_at.desc,checkin_id'),
  ]);

  const newer = store.merge(remote);
  if (newer.length) {
    await call(`${config.url}/rest/v1/triade_entries?on_conflict=user_id,id`, {
      method: 'POST',
      headers: { ...head, prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(newer.map(({ id, data, updated_ms, deleted }) => ({ id, data, updated_ms, deleted }))),
    });
  }
  const byDay = (key) => Object.fromEntries(daily.filter((d) => d[key] != null).map((d) => [d.day, d[key]]));
  store.setDevice({
    records, steps: byDay('steps'), kcal: byDay('kcal'),
    assessments: assessments.map((a) => ({ ...a, at: Date.parse(a.created_at) })),
  });
  store.lastSync.set(Date.now());
  return true;
}
