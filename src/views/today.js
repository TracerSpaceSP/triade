import { h } from '../dom.js';
import { display, tally, title, wave } from '../art.js';
import { checkinStatus, describeReps, nextWorkout, todayProgress, weekPlan } from '../plan.js';
import { dayName, fullDate, number, unbroken } from '../format.js';

function meter(label, done, target) {
  const share = Math.min(100, Math.round((done / target) * 100));
  const fill = h('span', {});
  fill.style.width = `${share}%`;
  return h('div', { class: 'meter', role: 'progressbar', 'aria-label': label, 'aria-valuenow': share, 'aria-valuemin': 0, 'aria-valuemax': 100 }, fill);
}

const metric = (name, value, unit, note, bar) => h('div', { class: 'metric' },
  h('h2', {}, name), display('p', value), h('p', { class: 'unit' }, unit), bar, note && h('p', { class: 'note' }, note));

function stepsMetric({ target, done }) {
  if (done === null) return metric('Passos', number(target), 'para hoje');
  const bar = meter('Passos', done, target);
  const note = `${number(done)} feitos`;
  return done >= target ? metric('Passos', 'Feito', `meta de ${number(target)}`, note, bar)
    : metric('Passos', number(target - done), 'faltam', note, bar);
}

function cardioMetric({ target, done }) {
  if (!target) return metric('Cardio', String(done), done ? 'min além do plano' : 'min hoje');
  const bar = meter('Cardio', done, target);
  return done >= target ? metric('Cardio', 'Feito', `${done} de ${target} min`, null, bar)
    : metric('Cardio', String(target - done), done ? 'min faltam' : 'min para hoje', done ? `${done} min feitos` : null, bar);
}

function kcalMetric({ target, spent }, profile) {
  const note = spent === null ? null : `${number(spent)} gastas`;
  if (target) return metric('Calorias', number(target), 'para comer', note);
  return metric('Calorias', '–', profile ? h('a', { href: '#body' }, 'Informe o peso') : h('a', { href: '#settings' }, 'Preencha o perfil'), note);
}

function exerciseRow(e, onLog) {
  const total = e.reps.length;
  const detail = [e.how, e.rest && `Descanso ${e.rest}`].filter(Boolean).join('. ');
  return h('li', { class: e.done >= total ? 'done' : null },
    h('button', { type: 'button', onclick: () => onLog(e.name) },
      h('strong', {}, e.name),
      tally(e.reps, e.done),
      h('span', { class: 'reps' }, unbroken(describeReps(e.reps))),
      detail && h('span', { class: 'note' }, `${detail}.`)));
}

function hero(workout, next, now) {
  const text = (cls, focus, detail) => h('div', { class: cls }, h('p', { class: 'focus' }, focus), h('p', {}, detail));
  if (workout) return h('div', { class: 'hero' }, title(workout.name, { drop: 74 }), text('hero-text', workout.focus, `${workout.sets} séries`));
  return h('div', { class: 'hero' }, title('Descanso'), next && text('hero-text below', `${next.name} ${dayName(next.at, now)}`, next.focus));
}

/** Painel do treino: a onda com todas as séries e o exercício da vez. No descanso, mostra o próximo treino. */
function sessionPanel(workout, next) {
  if (!workout && !next) return null;
  const { exercises } = workout ?? next;
  const current = workout?.done ? null : exercises.find((e) => (e.done ?? 0) < e.reps.length);
  const sets = exercises.reduce((n, e) => n + e.reps.length, 0);
  const done = exercises.reduce((n, e) => n + Math.min(e.done ?? 0, e.reps.length), 0);
  const tag = !workout ? 'Próximo treino' : workout.done ? 'Treino completo' : current.name;
  return h('div', { class: workout?.done ? 'session complete' : 'session' },
    h('p', { class: 'pill' }, tag),
    wave(exercises, { current: workout && current, label: workout ? `${done} de ${sets} séries feitas` : `${sets} séries` }));
}

const DAY_NAMES = { mon: 'Segunda', tue: 'Terça', wed: 'Quarta', thu: 'Quinta', fri: 'Sexta', sat: 'Sábado', sun: 'Domingo' };

function weekSection(training, now) {
  return [h('h2', {}, 'Semana'), h('ul', { class: 'week' }, weekPlan(training, now).map(({ day, today, workout }) => {
    const label = [h('strong', {}, DAY_NAMES[day]), h('span', {}, workout ? `${workout.name}: ${workout.focus.toLowerCase()}` : 'Descanso'), today && h('span', { class: 'pill' }, 'Hoje')];
    return h('li', { 'aria-current': today && 'date' }, !workout ? h('p', {}, label)
      : h('details', {}, h('summary', {}, label), h('ol', {}, workout.exercises.map((e) => h('li', {}, e.name, h('span', { class: 'note' }, unbroken(describeReps(e.reps))))))));
  }))];
}

export function todayView({ data, plan, draftSets, now, onLog }) {
  const { workout, steps, cardio, kcal } = todayProgress(plan, data, now);
  const next = workout ? null : nextWorkout(data.training, now);
  const origin = plan.source === 'muse' ? `Metas do Muse, ${dayName(plan.at, now)}.` : 'Metas iniciais do app. O Muse ajusta depois do seu check-in.';

  return h('section', { class: 'today' },
    h('p', { class: 'date' }, fullDate(now)),
    !data.training ? h('div', { class: 'missing' }, title('Hoje'),
      h('p', {}, 'Seu treino ainda não está neste aparelho. Ele chega sozinho quando você conectar o Supabase, ou ao restaurar um backup.'),
      h('a', { class: 'button', href: '#settings' }, 'Abrir Ajustes'))
      : [hero(workout, next, now), sessionPanel(workout, next)],
    checkinStatus(data.checkins, now).due && h('a', { class: 'notice', href: '#body' },
      data.checkins.length ? 'Fazer o check-in da semana' : 'Fazer o primeiro check-in'),
    h('div', { class: 'metrics' }, stepsMetric(steps), cardioMetric(cardio), kcalMetric(kcal, data.profile)),
    workout && h('div', { class: 'plan' },
      workout.byDevice && h('p', { class: 'note' }, 'Treino registrado pelo relógio.'),
      draftSets > 0 && h('p', { class: 'note' }, `Em andamento: ${draftSets} ${draftSets === 1 ? 'série ainda não salva' : 'séries ainda não salvas'}.`),
      h('ul', { 'aria-label': 'Exercícios de hoje' }, workout.exercises.map((e) => exerciseRow(e, onLog)))),
    data.training && weekSection(data.training, now),
    h('p', { class: 'note origin' }, origin, steps.done === null && ' Passos feitos e calorias gastas aparecem quando você ligar o Samsung Health em Ajustes.'));
}
