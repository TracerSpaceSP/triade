// O treino de força da semana. A planilha é de um programa pago e fica fora do git, em treino.json.
// No computador o arquivo manda; no celular ele chega pela sincronização ou pelo backup.
import * as store from './store.js';
import { DAYS } from './plan.js';

/** Primeiro problema do arquivo, em português, ou null. */
export function trainingError(file) {
  const { week, workouts } = file ?? {};
  if (!week || !workouts) return 'faltam "week" e "workouts"';
  for (const day of DAYS) {
    if (!(day in week)) return `falta o dia "${day}" em "week"`;
    if (week[day] !== null && !Object.hasOwn(workouts, week[day])) return `"${day}" aponta para o treino "${week[day]}", que não existe`;
  }
  for (const [id, { name, focus, exercises }] of Object.entries(workouts)) {
    if (!name || !focus || !exercises?.length) return `treino ${id}: faltam "name", "focus" ou "exercises"`;
    for (const e of exercises) {
      if (!e.name || !e.reps?.length || !e.reps.every((r) => typeof r === 'string')) return `treino ${id}: exercício sem "name" ou "reps"`;
    }
    if (new Set(exercises.map((e) => e.name.toLowerCase())).size < exercises.length) return `treino ${id}: há exercícios com o mesmo nome`;
  }
  return null;
}

/** O banco devolve as chaves em outra ordem; comparar sem ordená-las regravaria o treino a cada abertura. */
const canonical = (value) => JSON.stringify(value, (_, v) =>
  (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));

/** Grava o conteúdo de treino.json se ele mudou. */
export function saveTraining(file) {
  const error = trainingError(file);
  if (error) throw new Error(`treino.json: ${error}`);
  const data = { type: 'training', week: file.week, workouts: file.workouts };
  if (canonical(data) !== canonical(store.getEntries().training?.data)) store.put('training', data);
}

export async function loadFile() {
  const res = await fetch('treino.json').catch(() => null);
  if (!res?.ok) return;
  let file;
  try { file = await res.json(); } catch { throw new Error('treino.json: não é um JSON válido'); }
  saveTraining(file);
}
