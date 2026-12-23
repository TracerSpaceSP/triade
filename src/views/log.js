import { h, toast } from '../dom.js';
import { tally, title } from '../art.js';
import * as store from '../store.js';
import { CARDIO, FOCUS, LIFTS } from '../activities.js';
import { sameName } from '../plan.js';
import { NAMES, localInput, number, parseNumber, unbroken } from '../format.js';

const dialog = document.getElementById('log');
const blank = (stat = 'strength') => ({ id: null, stat, at: null, name: null, minutes: '', km: '', exercises: [], lift: { name: '', kg: '', reps: '' } });

let form = blank();
let afterSave = () => {};
let justAdded = false; // anima só a listra da série recém-feita
let planned = []; // exercícios do plano de hoje; vazio ao editar

const persist = () => { if (!form.id) store.draft.set(form); }; // fechar o app no meio do treino não perde as séries
const setsOf = (name) => form.exercises.find((e) => sameName(e.name, name))?.sets ?? [];
const plannedFor = (name) => planned.find((e) => sameName(e.name, name));
const doneOf = (e) => e.done + setsOf(e.name).length; // já salvas hoje + as deste registro
const pendingOf = (e) => e && doneOf(e) < e.reps.length;
const nextPlanned = () => planned.find(pendingOf);

/** Posição da próxima série e o que foi feito nessa mesma série da última vez. */
function reference(name) {
  const target = plannedFor(name);
  const index = target ? doneOf(target) : setsOf(name).length;
  const history = store.liftHistory().get(name);
  const last = target?.done ? null : history?.[index] ?? history?.at(-1); // com séries já salvas hoje, "última vez" seria hoje
  return { target, index, last, recent: setsOf(name).at(-1) ?? history?.at(-1) };
}

/** Prepara a próxima série: carga da mesma série da última vez, senão a que acabou de ser usada. */
function loadLift(name) {
  const { target, index, last, recent } = reference(name);
  const kg = last?.kg ?? recent?.kg;
  form.lift = {
    name,
    kg: kg == null ? '' : String(kg).replace('.', ','),
    reps: String(last?.reps ?? (parseInt(target?.reps[index], 10) || '')),
  };
  persist();
}

function draw(focusId) {
  dialog.replaceChildren(content());
  if (focusId) dialog.querySelector(`#${focusId}`)?.focus();
}

const bind = (target, key) => (event) => { target[key] = event.target.value; persist(); };

function stepper(id, label, key, step) {
  const input = h('input', { id, value: form.lift[key], inputmode: step % 1 ? 'decimal' : 'numeric', autocomplete: 'off', oninput: bind(form.lift, key) });
  const move = (delta) => () => {
    const next = Math.max(0, (parseNumber(input.value) ?? 0) + delta);
    input.value = form.lift[key] = String(next).replace('.', ',');
    persist();
  };
  return h('div', { class: 'field' }, h('label', { for: id }, label),
    h('div', { class: 'stepper' },
      h('button', { type: 'button', 'aria-label': `Diminuir ${label}`, onclick: move(-step) }, '−'),
      input,
      h('button', { type: 'button', 'aria-label': `Aumentar ${label}`, onclick: move(step) }, '+')));
}

/** No bi-set, vai para o par que está atrás; senão, segue o exercício até completar. */
function advance(target) {
  if (!target) return;
  const pair = target.pair && plannedFor(target.pair);
  const candidates = [target, pair].filter(pendingOf).sort((a, b) => doneOf(a) - doneOf(b) || planned.indexOf(a) - planned.indexOf(b));
  const next = candidates[0] ?? nextPlanned();
  if (next) loadLift(next.name);
}

function addSet() {
  const name = form.lift.name.trim();
  const reps = parseNumber(form.lift.reps);
  const kg = parseNumber(form.lift.kg) ?? 0;
  if (!name) return toast('Escolha o exercício');
  if (!reps || !Number.isInteger(reps)) return toast('Informe as repetições');
  let exercise = form.exercises.find((e) => sameName(e.name, name));
  if (!exercise) form.exercises.push(exercise = { name, sets: [] });
  exercise.sets.push({ kg, reps });
  advance(plannedFor(name));
  persist();
  justAdded = true;
  draw('add-set');
  justAdded = false;
}

function removeSet(exercise, index) {
  exercise.sets.splice(index, 1);
  form.exercises = form.exercises.filter((e) => e.sets.length);
  persist();
  draw('add-set');
}

function exerciseField(target) {
  const choose = (event) => {
    if (event.target.value) loadLift(event.target.value);
    else { form.lift = { name: '', kg: '', reps: '' }; persist(); }
    draw(event.target.value ? 'planned' : 'lift');
  };
  const history = store.liftHistory();
  const pick = (event) => {
    if (!history.has(event.target.value)) return;
    loadLift(event.target.value);
    draw('reps');
  };
  return [
    planned.length > 0 && h('div', { class: 'field' }, h('label', { for: 'planned' }, 'Exercício'),
      h('select', { id: 'planned', onchange: choose },
        planned.map((e) => h('option', { value: e.name, selected: e === target }, `${e.name} (${Math.min(doneOf(e), e.reps.length)} de ${e.reps.length})`)),
        h('option', { value: '', selected: !target }, 'Outro exercício'))),
    !target && h('div', { class: 'field' }, h('label', { for: 'lift' }, planned.length ? 'Nome do exercício' : 'Exercício'),
      h('input', { id: 'lift', list: 'lifts', value: form.lift.name, autocomplete: 'off', placeholder: 'Supino reto', oninput: bind(form.lift, 'name'), onchange: pick }),
      h('datalist', { id: 'lifts' }, [...new Set([...history.keys(), ...LIFTS])].map((n) => h('option', { value: n })))),
  ];
}

function targetInfo({ target, index, last }) {
  if (!target && !last) return null;
  const detail = target && [target.how, target.rest && `Descanso ${target.rest}`].filter(Boolean).join('. ');
  return h('div', { class: 'target', 'aria-live': 'polite' },
    target && h('header', {}, h('p', { class: 'count' }, index < target.reps.length
      ? `Série ${index + 1} de ${target.reps.length}: ${unbroken(target.reps[index])}` : 'Séries completas'), tally(target.reps, index, justAdded)),
    detail && h('p', { class: 'note' }, `${detail}.`),
    last && h('p', { class: 'note' }, `Da última vez: ${last.kg ? `${number(last.kg, 2)} kg, ` : ''}${last.reps} reps.`));
}

function strengthFields() {
  const info = reference(form.lift.name);
  const total = store.setCount(form);
  return [
    exerciseField(info.target),
    targetInfo(info),
    h('div', { class: 'pair' }, stepper('kg', 'Carga (kg)', 'kg', 2.5), stepper('reps', 'Repetições', 'reps', 1)),
    h('button', { type: 'button', id: 'add-set', class: 'add-set', onclick: addSet }, 'Adicionar série'),
    total > 0 && h('p', { class: 'count' }, total === 1 ? '1 série neste registro' : `${total} séries neste registro`),
    form.exercises.map((e) => h('div', { class: 'sets' }, h('h3', {}, e.name),
      h('ul', {}, e.sets.map((s, i) => h('li', {}, h('button', {
        type: 'button', 'aria-label': `Remover série de ${e.name}: ${number(s.kg, 2)} kg, ${s.reps} repetições`, onclick: () => removeSet(e, i),
      }, s.kg ? `${number(s.kg, 2)} × ${s.reps}` : `${s.reps} reps`, h('span', { 'aria-hidden': 'true' }, ' ✕'))))))),
  ];
}

function timedFields(names) {
  form.name = names.includes(form.name) ? form.name : names[0];
  return [
    h('div', { class: 'field' }, h('label', { for: 'activity' }, 'Atividade'),
      h('select', { id: 'activity', onchange: bind(form, 'name') }, names.map((n) => h('option', { value: n, selected: n === form.name }, n)))),
    h('div', { class: 'pair' },
      h('div', { class: 'field' }, h('label', { for: 'minutes' }, 'Minutos'),
        h('input', { id: 'minutes', inputmode: 'numeric', autocomplete: 'off', value: form.minutes, oninput: bind(form, 'minutes') })),
      form.stat === 'cardio' && h('div', { class: 'field' }, h('label', { for: 'km' }, 'Distância (km), opcional'),
        h('input', { id: 'km', inputmode: 'decimal', autocomplete: 'off', value: form.km, oninput: bind(form, 'km') }))),
  ];
}

function save(event) {
  event.preventDefault();
  const at = form.at ? new Date(form.at).getTime() : Date.now();
  if (Number.isNaN(at)) return toast('Informe quando o treino terminou');
  if (at > Date.now() + 60_000) return toast('O horário está no futuro');

  const data = { type: 'workout', stat: form.stat, at };
  if (form.stat === 'strength') {
    if (!store.setCount(form)) return toast('Adicione pelo menos uma série');
    Object.assign(data, { name: 'Musculação', exercises: form.exercises });
  } else {
    const minutes = parseNumber(form.minutes);
    if (!minutes || minutes > 1440) return toast('Informe os minutos');
    Object.assign(data, { name: form.name, minutes });
    if (form.stat === 'cardio') data.km = parseNumber(form.km);
  }

  if (form.id) store.put(form.id, data);
  else {
    store.add(data);
    store.draft.set(null);
  }
  dialog.close();
  afterSave(Boolean(form.id));
}

function content() {
  const kind = (stat) => h('label', {},
    h('input', { type: 'radio', name: 'stat', value: stat, checked: stat === form.stat, onchange: () => { form.stat = stat; persist(); draw(); } }), NAMES[stat]);
  return h('form', { onsubmit: save, novalidate: true },
    h('header', {}, title(form.id ? 'Editar treino' : 'Registrar treino'),
      h('button', { type: 'button', class: 'quiet', onclick: () => dialog.close() }, 'Fechar')),
    h('fieldset', { class: 'kinds' }, h('legend', { class: 'visually-hidden' }, 'Tipo de treino'), Object.keys(NAMES).map(kind)),
    form.stat === 'strength' ? strengthFields() : timedFields(form.stat === 'cardio' ? Object.keys(CARDIO) : FOCUS),
    h('div', { class: 'field' }, h('label', { for: 'at' }, 'Quando terminou'),
      h('input', { id: 'at', type: 'datetime-local', value: form.at ?? localInput(Date.now()), max: localInput(Date.now()), onchange: bind(form, 'at') })),
    h('button', { type: 'submit', class: 'primary' }, form.id ? 'Salvar alterações' : 'Salvar treino'));
}

export const draftSets = () => store.draft.get()?.exercises.reduce((n, e) => n + e.sets.length, 0) ?? 0;

export function openLog({ activity, exercise, stat, exercises = [], onSaved }) {
  afterSave = onSaved;
  planned = activity ? [] : exercises;
  if (activity) {
    const w = structuredClone(activity.workout);
    form = { ...blank(w.stat), id: activity.id, at: localInput(w.at), name: w.name, minutes: String(w.minutes ?? ''), km: w.km ? String(w.km).replace('.', ',') : '', exercises: w.exercises ?? [] };
  } else {
    const draft = store.draft.get();
    form = draft?.exercises.length || draft?.minutes ? draft : blank(stat); // aberto e fechado sem nada não vira rascunho
    if (exercise) form.stat = 'strength';
    const name = exercise ?? (form.lift.name || nextPlanned()?.name);
    if (name && name !== form.lift.name) loadLift(name);
  }
  draw();
  dialog.showModal();
}
