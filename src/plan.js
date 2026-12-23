// O que fazer hoje. O treino é fixo e vem em data.training; metas de passos, calorias e cardio vêm da última
// avaliação do Muse ou, antes dela, dos valores iniciais abaixo.
import { DAY, dayKey } from './format.js';

export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const CHECKIN_DAYS = 7;

/** A planilha não define passos nem cardio. Cardio longe do treino de pernas e fora dos dias de descanso. */
export const STARTER = { steps: 8000, cardio: { mon: 30, tue: 0, wed: 0, thu: 0, fri: 30, sat: 30, sun: 0 } };

const GOAL_FACTOR = { lose: 0.85, keep: 1, gain: 1.1 };
const ACTIVITY_FACTOR = 1.45; // rotina leve com treino na maior parte dos dias

/** Calorias por dia (Mifflin-St Jeor); null enquanto faltar perfil ou peso. */
export function targetKcal(profile, kg, now) {
  if (!profile || !kg) return null;
  const age = new Date(now).getFullYear() - profile.birthYear;
  const basal = 10 * kg + 6.25 * profile.height - 5 * age + (profile.sex === 'male' ? 5 : -161);
  const kcal = basal * ACTIVITY_FACTOR * GOAL_FACTOR[profile.goal];
  return Math.max(profile.sex === 'male' ? 1500 : 1200, Math.round(kcal / 50) * 50);
}

export function currentPlan({ assessments, profile, weights }, now) {
  const [latest] = assessments;
  if (latest) return { ...latest.plan, source: 'muse', at: latest.at };
  return { ...STARTER, kcal: targetKcal(profile, weights[0]?.kg, now), source: 'starter' };
}

const weekday = (ms) => DAYS[(new Date(ms).getDay() + 6) % 7];

/** De segunda a domingo: o treino de cada dia e qual deles é hoje. */
export const weekPlan = ({ week, workouts }, now) => DAYS.map((day) => ({ day, today: day === weekday(now), workout: workouts[week[day]] ?? null }));
const workoutOn = (training, ms) => training?.workouts[training.week[weekday(ms)]] ?? null;

/** Primeiro dia com treino depois de hoje. */
export function nextWorkout(training, now) {
  const d = new Date(now);
  for (let i = 1; i <= 7; i++) {
    const at = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i, 12).getTime();
    const workout = workoutOn(training, at);
    if (workout) return { at, ...workout };
  }
  return null;
}

/** Soma por fonte e fica com a maior: o mesmo treino pode vir do registro manual e do relógio. */
function bySource(activities, amount) {
  const total = { manual: 0, device: 0 };
  for (const a of activities) total[a.source] += amount(a);
  return Math.max(total.manual, total.device);
}

const cardioMinutes = (list) => Math.round(bySource(list, (a) => a.minutes * (a.intensity ?? 1)));
const sum = (list, amount) => list.reduce((n, item) => n + amount(item), 0);
export const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function todayProgress(plan, data, now) {
  const today = dayKey(now);
  const activities = data.activities.filter((a) => a.day === today && a.end <= now);
  const strength = activities.filter((a) => a.stat === 'strength');
  const planned = workoutOn(data.training, now);

  let workout = null;
  if (planned) {
    const logged = strength.flatMap((a) => a.workout?.exercises ?? []);
    const exercises = planned.exercises.map((e) => ({
      ...e, done: sum(logged.filter((l) => sameName(l.name, e.name)), (l) => l.sets.length),
    }));
    const sets = sum(planned.exercises, (e) => e.reps.length);
    const byDevice = strength.some((a) => a.source === 'device' && a.minutes >= 30);
    workout = { ...planned, exercises, sets, byDevice, done: byDevice || sum(logged, (l) => l.sets.length) >= sets };
  }

  return {
    workout,
    cardio: { target: plan.cardio[weekday(now)], done: cardioMinutes(activities.filter((a) => a.stat === 'cardio')) },
    steps: { target: plan.steps, done: data.steps[today] ?? null },
    kcal: { target: plan.kcal, spent: data.kcal[today] ?? null },
  };
}

/** Séries iguais em sequência viram uma: "2 × 15-20, 2 × 8-12, 6-10 + 3 drops". */
export function describeReps(reps) {
  const groups = [];
  for (const r of reps) {
    if (groups.at(-1)?.reps === r) groups.at(-1).count += 1;
    else groups.push({ reps: r, count: 1 });
  }
  return groups.map((g) => (g.count > 1 ? `${g.count} × ${g.reps}` : g.reps)).join(', ');
}

/** O check-in vence 7 dias depois do último, contando dias de calendário. */
export function checkinStatus(checkins, now) {
  const [last] = checkins;
  if (!last) return { due: true, next: null };
  const d = new Date(last.at);
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + CHECKIN_DAYS).getTime();
  return { due: now >= next, next };
}

const average = (values, digits = 0) => {
  if (!values.length) return null;
  return Number((sum(values, (v) => v) / values.length).toFixed(digits));
};

/** Treino fixo da semana, enxuto, para o Muse comparar o previsto com o feito. */
const trainingWeek = ({ week, workouts }) => DAYS.filter((day) => week[day]).map((day) => {
  const { name, focus, exercises } = workouts[week[day]];
  return { day, name: `${name}, ${focus}`, sets: sum(exercises, (e) => e.reps.length), exercises: exercises.map((e) => e.name) };
});

/** Resumo dos últimos 7 dias, calculado aqui para o Muse interpretar em vez de somar. */
export function weekSummary(data, plan, now) {
  const days = Array.from({ length: 7 }, (_, i) => dayKey(now - i * DAY));
  const recent = data.activities.filter((a) => days.includes(a.day) && a.end <= now);
  const strength = recent.filter((a) => a.stat === 'strength');
  const pick = (source) => days.map((d) => source[d]).filter((v) => v != null);

  const best = new Map();
  for (const exercise of strength.flatMap((a) => a.workout?.exercises ?? [])) {
    for (const set of exercise.sets) {
      const top = best.get(exercise.name);
      if (!top || set.kg > top.kg || (set.kg === top.kg && set.reps > top.reps)) best.set(exercise.name, set);
    }
  }
  return {
    steps_avg: average(pick(data.steps)),
    kcal_spent_avg: average(pick(data.kcal)),
    sleep_hours_avg: average(pick(data.sleep), 1),
    cardio_minutes: sum(days, (d) => cardioMinutes(recent.filter((a) => a.stat === 'cardio' && a.day === d))),
    strength_days: new Set(strength.map((a) => a.day)).size,
    strength_sets: sum(strength, (a) => a.sets ?? 0),
    best_sets: [...best].map(([name, set]) => ({ name, kg: set.kg, reps: set.reps })),
    targets: { steps: plan.steps, kcal: plan.kcal, cardio: plan.cardio },
    training: data.training && trainingWeek(data.training),
  };
}
