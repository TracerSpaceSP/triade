import { dayKey } from './format.js';
import { fromRecords } from './hc.js';
import { CARDIO } from './activities.js';

const PREFIX = 'triade.';
const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key)) ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (key, value) =>
  value == null ? localStorage.removeItem(PREFIX + key) : localStorage.setItem(PREFIX + key, JSON.stringify(value));

// entries: tudo que é criado no app. { id: { id, data, updated_ms, deleted } }
let entries = read('entries', {});
// device: cópia local do que vem da nuvem (Health Connect e avaliações do Muse).
const EMPTY = { records: [], steps: {}, kcal: {}, assessments: [] };
let device = { ...EMPTY, ...read('device', {}) };

const listeners = new Set();
export const subscribe = (fn) => listeners.add(fn);
const changed = () => listeners.forEach((fn) => fn());

export const getEntries = () => entries;

export function put(id, data) {
  entries = { ...entries, [id]: { id, data, updated_ms: Date.now(), deleted: false } };
  write('entries', entries);
  changed();
}

export const add = (data) => {
  const id = crypto.randomUUID();
  put(id, data);
  return id;
};

export function setDeleted(id, deleted) {
  entries = { ...entries, [id]: { ...entries[id], deleted, updated_ms: Date.now() } };
  write('entries', entries);
  changed();
}

/** Junta entradas de outra origem; a edição mais recente vence. Devolve as que só existem aqui ou são mais novas aqui. */
export function merge(remote) {
  const next = { ...entries };
  const known = new Map(remote.map((e) => [e.id, e]));
  for (const e of remote) {
    if (!next[e.id] || next[e.id].updated_ms < e.updated_ms) next[e.id] = e;
  }
  const newer = Object.values(entries).filter((e) => (known.get(e.id)?.updated_ms ?? -1) < e.updated_ms);
  entries = next;
  write('entries', entries);
  changed();
  return newer;
}

export function setDevice(next) {
  device = next;
  write('device', device);
  changed();
}

const live = (type) => Object.values(entries).filter((e) => !e.deleted && e.data.type === type);

export const settings = () => entries.settings?.data ?? { type: 'settings', profile: null };

export const setCount = (workout) => workout.exercises.reduce((n, e) => n + e.sets.length, 0);

function toActivity({ id, data }) {
  const base = { id, source: 'manual', stat: data.stat, name: data.name, end: data.at, day: dayKey(data.at), workout: data };
  if (data.stat === 'strength') return { ...base, sets: setCount(data) };
  if (data.stat === 'cardio') return { ...base, minutes: data.minutes, km: data.km, intensity: CARDIO[data.name] ?? 1 };
  return { ...base, minutes: data.minutes };
}

/** Tudo que as telas precisam, com registro manual e aparelho já unidos. */
export function snapshot() {
  const fromDevice = fromRecords(device.records);
  const checkins = live('checkin').map((e) => ({ id: e.id, updated_ms: e.updated_ms, ...e.data })).sort((a, b) => b.at - a.at);
  return {
    activities: [...live('workout').map(toActivity), ...fromDevice.activities],
    checkins,
    weights: [...checkins, ...live('weight').map((e) => e.data), ...fromDevice.weights].map(({ kg, at }) => ({ kg, at })).sort((a, b) => b.at - a.at),
    sleep: fromDevice.sleep,
    steps: device.steps,
    kcal: device.kcal,
    assessments: device.assessments,
    profile: settings().profile,
    training: entries.training?.data ?? null,
  };
}

/** Exercícios já feitos e as séries da última vez, em ordem: na pirâmide, cada série tem a sua carga. */
export function liftHistory() {
  const last = new Map();
  for (const { data } of live('workout').sort((a, b) => a.data.at - b.data.at)) {
    for (const e of data.exercises ?? []) if (e.sets.length) last.set(e.name, e.sets);
  }
  return last;
}

export const checkinDraft = { get: () => read('checkinDraft', null), set: (value) => write('checkinDraft', value) };
export const draft = { get: () => read('draft', null), set: (value) => write('draft', value) };
export const cloudConfig = { get: () => read('cloud', null), set: (value) => write('cloud', value) };
export const session = { get: () => read('session', null), set: (value) => write('session', value) };
export const lastSync = { get: () => read('lastSync', null), set: (value) => write('lastSync', value) };

export const exportBackup = () => JSON.stringify({ app: 'triade', version: 1, entries: Object.values(entries) }, null, 2);

export function importBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('O arquivo não é um backup válido.');
  }
  const valid = (e) => typeof e?.id === 'string' && Number.isFinite(e.updated_ms) && typeof e.data?.type === 'string';
  if (data?.app !== 'triade' || !Array.isArray(data.entries) || !data.entries.every(valid)) {
    throw new Error('O arquivo não é um backup do Tríade.');
  }
  merge(data.entries);
  return data.entries.length;
}
