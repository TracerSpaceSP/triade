import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STARTER, checkinStatus, currentPlan, describeReps, nextWorkout, targetKcal, todayProgress, weekPlan, weekSummary } from '../src/plan.js';
import { training } from './fixture.mjs';
import { DAY, dayKey } from '../src/format.js';

const at = (day, hour = 20) => new Date(2026, 11, day, hour, 0).getTime();
const WED = at(23); // treino C, sem cardio
const THU = at(24); // descanso
const FRI = at(25); // treino D, 30 min de cardio
const base = { activities: [], steps: {}, kcal: {}, sleep: {}, weights: [], assessments: [], checkins: [], profile: null, training };
const plan = (extra = {}, now = WED) => currentPlan({ ...base, ...extra }, now);
const today = (extra, now = WED) => todayProgress(plan({}, now), { ...base, ...extra }, now);
const lift = (end, exercises) => ({ stat: 'strength', source: 'manual', end, day: dayKey(end), sets: exercises.reduce((n, e) => n + e.sets.length, 0), workout: { exercises } });
const cardio = (end, minutes, source = 'manual', intensity = 1) => ({ stat: 'cardio', source, end, day: dayKey(end), minutes, intensity });
const sets = (n, kg = 60, reps = 8) => Array.from({ length: n }, () => ({ kg, reps }));

test('cada dia da semana mostra o seu treino', () => {
  const names = [21, 22, 23, 24, 25, 26, 27, 28].map((d) => today({}, at(d)).workout?.name ?? 'Descanso'); // de segunda a segunda
  assert.deepEqual(names, ['Treino A', 'Treino B', 'Treino C', 'Descanso', 'Treino D', 'Treino E', 'Descanso', 'Treino A']);
  assert.equal(today({}, at(23, 23)).workout.name, 'Treino C'); // até o fim do dia
  assert.equal(today({}, at(24, 0)).workout, null); // e troca à meia-noite
  const week = weekPlan(training, WED);
  assert.deepEqual(week.map((d) => d.workout?.name ?? null), ['Treino A', 'Treino B', 'Treino C', null, 'Treino D', 'Treino E', null]);
  assert.deepEqual(week.filter((d) => d.today).map((d) => d.day), ['wed']);
});

test('sem treino carregado, passos e cardio continuam', () => {
  const day = today({ training: null, steps: { [dayKey(WED)]: 10 } });
  assert.equal(day.workout, null);
  assert.equal(day.steps.done, 10);
  assert.equal(nextWorkout(null, WED), null);
  assert.equal(weekSummary({ ...base, training: null }, plan(), WED).training, null);
});

test('calorias seguem Mifflin-St Jeor, objetivo e piso; sem perfil não inventa', () => {
  const profile = { height: 178, birthYear: 1996, sex: 'male', goal: 'keep' };
  // 10*82 + 6,25*178 - 5*30 + 5 = 1787,5 × 1,45 = 2591,9
  assert.equal(targetKcal(profile, 82, WED), 2600);
  assert.equal(targetKcal({ ...profile, goal: 'lose' }, 82, WED), 2200);
  assert.equal(targetKcal({ height: 150, birthYear: 1950, sex: 'female', goal: 'lose' }, 45, WED), 1200);
  assert.equal(targetKcal(null, 82, WED), null);
  assert.equal(targetKcal(profile, undefined, WED), null);
});

test('o Muse muda as metas, nunca o treino', () => {
  const muse = { at: WED, plan: { steps: 9500, kcal: 2100, cardio: { ...STARTER.cardio, wed: 20 } } };
  const current = plan({ assessments: [muse] });
  assert.equal(current.source, 'muse');
  const day = todayProgress(current, base, WED);
  assert.equal(day.steps.target, 9500);
  assert.equal(day.cardio.target, 20);
  assert.equal(day.workout.name, 'Treino C');
  assert.equal(plan().source, 'starter');
});

test('conta séries por exercício e conclui pelo total', () => {
  const partial = today({ activities: [lift(WED - 1, [{ name: 'agachamento ', sets: sets(2) }])] });
  assert.equal(partial.workout.exercises[0].done, 2);
  assert.equal(partial.workout.sets, 9);
  assert.equal(partial.workout.done, false);
  assert.equal(today({ activities: [lift(WED - 1, [{ name: 'Outro', sets: sets(9) }])] }).workout.done, true);
});

test('treino do relógio conclui o dia; treino de ontem não conta', () => {
  const watch = { stat: 'strength', source: 'device', end: WED - 1, day: dayKey(WED), minutes: 45 };
  assert.equal(today({ activities: [watch] }).workout.done, true);
  assert.equal(today({ activities: [lift(WED - DAY, [{ name: 'Leg press', sets: sets(9) }])] }).workout.done, false);
});

test('descanso não tem treino e aponta o próximo', () => {
  assert.equal(today({}, THU).workout, null);
  assert.equal(nextWorkout(training, THU).name, 'Treino D');
  assert.equal(dayKey(nextWorkout(training, at(26)).at), '2026-12-28'); // sábado pula o domingo
  assert.equal(nextWorkout(training, at(27)).name, 'Treino A');
});

test('cardio usa a maior fonte e pesa a intensidade', () => {
  const activities = [cardio(FRI - 2, 20), cardio(FRI - 1, 22, 'device'), cardio(FRI - 3, 20, 'manual', 0.5)];
  assert.deepEqual(today({ activities }, FRI).cardio, { target: 30, done: 30 });
  assert.equal(today({}).cardio.target, 0);
});

test('passos e calorias sem dado ficam nulos, não zero', () => {
  assert.equal(today({}).steps.done, null);
  assert.equal(today({ steps: { [dayKey(WED)]: 0 } }).steps.done, 0);
  assert.equal(today({ kcal: { [dayKey(WED)]: 1850 } }).kcal.spent, 1850);
});

test('séries iguais em sequência são agrupadas', () => {
  assert.equal(describeReps(['15-20', '15-20', '8-12', '8-12', '6-10 + 3 drops']), '2 × 15-20, 2 × 8-12, 6-10 + 3 drops');
  assert.equal(describeReps(['máximo', 'máximo', 'máximo']), '3 × máximo');
});

test('check-in vence em 7 dias de calendário, em qualquer horário', () => {
  assert.equal(checkinStatus([], WED).due, true);
  const late = at(16, 23);
  assert.equal(checkinStatus([{ at: late }], new Date(2026, 11, 22, 23, 59).getTime()).due, false);
  assert.equal(checkinStatus([{ at: late }], at(23, 0)).due, true);
});

test('resumo da semana ignora dias sem dado e o que passou de 7 dias', () => {
  const data = {
    ...base,
    activities: [
      lift(WED - 1, [{ name: 'Leg press', sets: [{ kg: 60, reps: 8 }, { kg: 62.5, reps: 6 }] }]),
      lift(WED - 9 * DAY, [{ name: 'Leg press', sets: sets(5, 100) }]),
      cardio(WED - DAY, 30), cardio(WED - DAY, 32, 'device'),
    ],
    steps: { [dayKey(WED)]: 6000, [dayKey(WED - DAY)]: 9000, [dayKey(WED - 8 * DAY)]: 99999 },
    sleep: { [dayKey(WED)]: 6.25 },
  };
  const { training: week, ...summary } = weekSummary(data, plan(), WED);
  assert.deepEqual(summary, {
    steps_avg: 7500, kcal_spent_avg: null, sleep_hours_avg: 6.3, cardio_minutes: 32, strength_days: 1, strength_sets: 2,
    best_sets: [{ name: 'Leg press', kg: 62.5, reps: 6 }], targets: { ...STARTER, kcal: null },
  });
  assert.deepEqual(week.map((t) => [t.day, t.sets]), [['mon', 3], ['tue', 4], ['wed', 9], ['fri', 3], ['sat', 3]]);
  assert.deepEqual(week[2], { day: 'wed', name: 'Treino C, Pernas', sets: 9, exercises: ['Agachamento', 'Leg press'] });
});
