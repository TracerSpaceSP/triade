import { h, toast } from '../dom.js';
import { icon, title, wave } from '../art.js';
import { setDeleted } from '../store.js';
import { NAMES, clock, dayFromKey, fullDate, number } from '../format.js';

const VISIBLE_DAYS = 60;
const EXAMPLE = [['20', '15', '12', '10'], ['12', '12', '12'], ['15', '12', '10'], ['12', '12', '12', '12'], ['20', '15', '10'], ['15', '15', '15']].map((reps) => ({ reps }));

/** Séries iguais em sequência viram uma: "4 × 8 com 62,5 kg". */
function describeSets(sets) {
  const groups = [];
  for (const s of sets) {
    const last = groups.at(-1);
    if (last && last.kg === s.kg && last.reps === s.reps) last.count += 1;
    else groups.push({ ...s, count: 1 });
  }
  return groups.map((g) => `${g.count} × ${g.reps}${g.kg ? ` com ${number(g.kg, 2)} kg` : ''}`).join(', ');
}

function detail(a) {
  if (a.stat === 'strength' && a.workout) {
    return a.workout.exercises.map((e) => h('li', {}, `${e.name}: ${describeSets(e.sets)}`));
  }
  const parts = [`${number(a.minutes)} min`];
  if (a.km) parts.push(`${number(a.km, 2)} km`);
  if (a.bpm) parts.push(`${number(a.bpm)} bpm em média`);
  return h('li', {}, parts.join(', '));
}

function remove(a) {
  setDeleted(a.id, true);
  toast('Treino apagado');
}

export function historyView({ data, edit }) {
  const days = Map.groupBy([...data.activities].sort((a, b) => b.end - a.end), (a) => a.day);
  const shown = [...days].slice(0, VISIBLE_DAYS);

  return h('section', {},
    title('Histórico'),
    !shown.length && h('div', { class: 'start wide' },
      h('p', { class: 'empty' }, 'Nenhum treino ainda. Registre o primeiro e ele aparece aqui, com séries e cargas.'), wave(EXAMPLE, { label: 'Exemplo de um treino em séries' })),
    shown.map(([day, list]) => h('div', { class: 'day' },
      h('h2', {}, fullDate(dayFromKey(day))),
      list.map((a) => h('article', { class: 'workout' }, icon(a.stat),
        h('header', {}, h('h3', {}, a.name ?? NAMES[a.stat]), h('span', {}, clock(a.end))),
        h('ul', {}, detail(a)),
        a.source === 'manual'
          ? h('div', { class: 'row-actions' },
              h('button', { type: 'button', class: 'quiet', onclick: () => edit(a) }, 'Editar'),
              h('button', { type: 'button', class: 'quiet', onclick: () => remove(a) }, 'Apagar'))
          : h('p', { class: 'note' }, 'Do Health Connect'))))),
    days.size > VISIBLE_DAYS && h('p', { class: 'note' }, `Mostrando os últimos ${VISIBLE_DAYS} dias com treino.`));
}
