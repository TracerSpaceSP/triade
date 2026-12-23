import { h, toast } from '../dom.js';
import { title } from '../art.js';
import * as store from '../store.js';
import { number, parseNumber } from '../format.js';

const dialog = document.getElementById('checkin');

const MEASURES = [['waist', 'Cintura'], ['hip', 'Quadril'], ['chest', 'Peito'], ['arm', 'Braço'], ['thigh', 'Coxa']];
const SCALES = [
  ['energy', 'Energia para treinar', 'Muito baixa', 'Muito alta'],
  ['sleep', 'Qualidade do sono', 'Péssima', 'Ótima'],
  ['stress', 'Estresse', 'Nenhum', 'Extremo'],
  ['hunger', 'Fome entre as refeições', 'Nenhuma', 'Constante'],
];

const text = (n) => (n == null ? '' : String(n).replace('.', ','));

function scale([key, label, low, high], value) {
  return h('fieldset', { class: 'scale' }, h('legend', {}, label),
    h('div', { class: 'scale-options' }, [1, 2, 3, 4, 5].map((n) =>
      h('label', {}, h('input', { type: 'radio', name: key, value: n, checked: String(n) === String(value) }), String(n)))),
    h('div', { class: 'scale-ends note' }, h('span', {}, low), h('span', {}, high)));
}

/** Lê e valida; devolve a primeira mensagem de erro em vez dos dados quando algo falta. */
function readForm(form) {
  const raw = Object.fromEntries(new FormData(form));
  const kg = parseNumber(raw.kg);
  if (kg === null || kg < 20 || kg > 400) return { error: 'Informe um peso entre 20 e 400 kg' };
  const data = { kg };
  for (const [key, label] of MEASURES) {
    const cm = parseNumber(raw[key]);
    if (raw[key].trim() && (cm === null || cm < 10 || cm > 250)) return { error: `${label}: informe um valor entre 10 e 250 cm` };
    data[key] = cm;
  }
  for (const [key, label] of SCALES) {
    if (!raw[key]) return { error: `Marque de 1 a 5: ${label.toLowerCase()}` };
    data[key] = Number(raw[key]);
  }
  if (raw.diet_days === '') return { error: 'Informe em quantos dias você seguiu as calorias' };
  data.diet_days = Number(raw.diet_days);
  data.pain = raw.pain.trim();
  data.notes = raw.notes.trim();
  return { data };
}

/** checkin: editar um existente. last: valores anteriores, usados como referência nos campos. */
export function openCheckin({ checkin, last, summarize, onSaved }) {
  const values = checkin
    ? { ...checkin, ...Object.fromEntries(['kg', ...MEASURES.map(([k]) => k)].map((k) => [k, text(checkin[k])])) }
    : store.checkinDraft.get() ?? {};
  const reference = (key) => (last?.[key] ? `Último: ${number(last[key], 1)}` : '');
  const measure = (key, label, required) => h('div', { class: 'field' }, h('label', { for: `c-${key}` }, label),
    h('input', { id: `c-${key}`, name: key, inputmode: 'decimal', autocomplete: 'off', value: values[key] ?? '', placeholder: reference(key), required }));
  const area = (key, label) => h('div', { class: 'field' }, h('label', { for: `c-${key}` }, label),
    h('textarea', { id: `c-${key}`, name: key, rows: 2, maxlength: 500 }, values[key] ?? ''));

  const submit = (event) => {
    event.preventDefault();
    const { data, error } = readForm(event.target);
    if (error) return toast(error);
    if (checkin) {
      store.put(checkin.id, { type: 'checkin', at: checkin.at, week: checkin.week, ...data });
    } else {
      store.add({ type: 'checkin', at: Date.now(), week: summarize(data.kg), ...data });
      store.checkinDraft.set(null);
    }
    dialog.close();
    onSaved();
  };
  const persist = (event) => { if (!checkin) store.checkinDraft.set(Object.fromEntries(new FormData(event.currentTarget))); };

  dialog.replaceChildren(h('form', { onsubmit: submit, oninput: persist, novalidate: true },
    h('header', {}, title(checkin ? 'Editar check-in' : 'Check-in da semana'),
      h('button', { type: 'button', class: 'quiet', onclick: () => dialog.close() }, 'Fechar')),
    measure('kg', 'Peso (kg)', true),
    h('div', {}, h('h2', {}, 'Medidas em cm'), h('p', { class: 'note' }, 'Opcionais. Meça sempre no mesmo ponto e horário.')),
    h('div', { class: 'pair' }, MEASURES.map(([key, label]) => measure(key, label))),
    h('h2', {}, 'Como foi a semana'),
    SCALES.map((s) => scale(s, values[s[0]])),
    h('div', { class: 'field' }, h('label', { for: 'c-diet' }, 'Em quantos dias você seguiu as calorias?'),
      h('select', { id: 'c-diet', name: 'diet_days' }, h('option', { value: '' }, 'Escolha'), Array.from({ length: 8 }, (_, n) =>
        h('option', { value: n, selected: String(n) === String(values.diet_days ?? '') }, n === 1 ? '1 dia' : `${n} dias`)))),
    area('pain', 'Dor ou lesão'),
    area('notes', 'Algo mais que influenciou a semana'),
    h('button', { type: 'submit', class: 'primary' }, checkin ? 'Salvar alterações' : 'Salvar check-in')));
  dialog.showModal();
}
