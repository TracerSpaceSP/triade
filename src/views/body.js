import { h } from '../dom.js';
import { tape, title } from '../art.js';
import { session } from '../store.js';
import { checkinStatus } from '../plan.js';
import { dayFromKey, dayName, hoursMinutes, number } from '../format.js';

const STATUS = { improving: 'Evoluindo', stable: 'Estável', attention: 'Pede atenção' };

const signed = (now, before, unit) => {
  if (now == null || before == null) return '';
  const diff = Number((now - before).toFixed(1));
  return diff === 0 ? 'igual' : `${diff > 0 ? '+' : '−'}${number(Math.abs(diff), 1)} ${unit}`;
};

function assessmentBlock(data, now) {
  const [last] = data.checkins;
  if (!last) return null;
  const [latest] = data.assessments;
  const waiting = latest?.checkin_id !== last.id || latest.checkin_ms < last.updated_ms;
  const pending = !waiting ? null
    : session.get() ? `O Muse ainda não avaliou o check-in de ${dayName(last.at, now)}.`
    : 'Conecte o Supabase em Ajustes para o Muse receber este check-in.';
  const list = (title, items) => items.length > 0 && [h('h3', {}, title), h('ul', { class: 'bullets' }, items.map((i) => h('li', {}, i)))];

  return h('div', {},
    h('h2', {}, 'Avaliação do Muse'),
    pending && h('p', { class: 'empty' }, pending),
    latest && h('article', { class: 'assessment' },
      h('header', {}, h('strong', {}, STATUS[latest.status]), h('span', { class: 'note' }, dayName(latest.at, now))),
      h('p', {}, latest.summary),
      list('O que mudou', latest.highlights),
      list('Atenção', latest.alerts)));
}

function checkinTable(checkins, now, edit) {
  if (!checkins.length) return null;
  return [
    h('h2', {}, 'Check-ins'),
    h('table', {},
      h('thead', {}, h('tr', {}, ['Data', 'Peso', 'Cintura'].map((t) => h('th', { scope: 'col' }, t)))),
      h('tbody', {}, checkins.slice(0, 26).map((c, i) => {
        const before = checkins[i + 1];
        const cell = (value, unit, previous) => h('td', {}, value == null ? '–' : `${number(value, 1)} ${unit}`,
          h('span', { class: 'note' }, signed(value, previous, unit)));
        return h('tr', {},
          h('th', { scope: 'row' }, i === 0
            ? h('button', { type: 'button', class: 'quiet', 'aria-label': `Editar check-in de ${dayName(c.at, now)}`, onclick: () => edit(c) }, dayName(c.at, now))
            : dayName(c.at, now)),
          cell(c.kg, 'kg', before?.kg), cell(c.waist, 'cm', before?.waist));
      }))),
  ];
}

export function bodyView({ data, now, checkin }) {
  const { due, next } = checkinStatus(data.checkins, now);
  const nights = Object.entries(data.sleep).sort(([a], [b]) => b.localeCompare(a)).slice(0, 7);

  return h('section', {},
    title('Corpo'),
    h('div', { class: 'checkin-call' },
      !data.checkins.length ? h('div', { class: 'start' },
        h('p', {}, 'Uma vez por semana, registre peso, medidas e como você se sentiu. O Muse avalia e ajusta suas metas.'), tape())
        : h('p', {}, due ? 'O check-in desta semana está disponível.' : `Próximo check-in: ${dayName(next, now)}.`),
      (due || !data.checkins.length) && h('button', { type: 'button', onclick: () => checkin() }, 'Fazer check-in')),
    assessmentBlock(data, now),
    checkinTable(data.checkins, now, checkin),
    nights.length > 0 && [
      h('h2', {}, 'Sono'),
      h('ul', { class: 'table' }, nights.map(([day, hours]) => h('li', {},
        h('span', {}, dayName(dayFromKey(day), now)), h('strong', {}, hoursMinutes(hours)),
        h('span', { class: 'note' }, hours < 6 ? 'Curto' : hours >= 7 ? 'Bom' : 'Regular')))),
    ]);
}
