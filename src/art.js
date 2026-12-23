// Letreiro, onda de séries, anilha e ícones do Tríade. Desenho próprio, sem fonte nem imagem externa.
// As cores vêm do CSS (currentColor e variáveis) e do gradiente #glow, definido em index.html.
import { h, svg } from './dom.js';

const draw = (props, markup) => {
  const node = svg('svg', props);
  node.innerHTML = markup; // só recebe conteúdo montado neste arquivo
  return node;
};

// Letras condensadas de traço constante: H é a altura, então a letra estica sem engordar.
// Cada uma devolve [largura, traços, preenchimentos].
const S = 14; // espessura
const L = S / 2;
const bowlTop = (r = 33) => `M7 21 A${(r - 7) / 2} 14 0 0 1 ${r} 21`;
const bowlEnd = (H, r = 33) => `V${H - 21} A${(r - 7) / 2} 14 0 0 1 7 ${H - 21}`;
const stem = (H) => `M7 0 V${H} `;
const LETTERS = {
  ' ': () => [15],
  '-': (H) => [28, `M4 ${H * 0.54} H24`],
  '.': (H) => [14, '', `M0 ${H - S} h14 v14 h-14Z`],
  A: (H) => [45, '', `M0 ${H} L14 0 H31 L45 ${H} H31 L29 ${H * 0.81} H16 L14 ${H}Z M18 ${H * 0.68} H27 L22.5 ${H * 0.2}Z`],
  B: (H) => [40, `${stem(H)} M7 7 H19 A12 13 0 0 1 31 20 V${H * 0.48 - 12} A12 12 0 0 1 19 ${H * 0.48} H7 M19 ${H * 0.48} H20 A13 13 0 0 1 33 ${H * 0.48 + 13} V${H - 20} A13 13 0 0 1 20 ${H - L} H7`],
  C: (H) => [40, `M33 ${Math.min(H * 0.37, 40)} V21 A13 14 0 0 0 7 21 V${H - 21} A13 14 0 0 0 33 ${H - 21} V${Math.max(H * 0.63, H - 40)}`],
  D: (H) => [40, `${stem(H)} M7 7 H18 A15 15 0 0 1 33 22 V${H - 22} A15 15 0 0 1 18 ${H - L} H7`],
  E: (H) => [33, `${stem(H)} M7 7 H33 M7 ${H * 0.49} H29 M7 ${H - L} H33`],
  F: (H) => [32, `${stem(H)} M7 7 H32 M7 ${H * 0.5} H28`],
  G: (H) => [40, `M33 ${H * 0.35} V21 A13 14 0 0 0 7 21 V${H - 21} A13 14 0 0 0 33 ${H - 21} V${H * 0.56} H19`],
  H: (H) => [41, `${stem(H)} M34 0 V${H} M7 ${H * 0.49} H34`],
  I: (H) => [14, stem(H)],
  J: (H) => [32, `M25 0 V${H - 20} A9 13 0 0 1 7 ${H - 20} V${H * 0.67}`],
  K: (H) => [43, stem(H), `M14 ${H * 0.56} L27.5 0 H42 L28.5 ${H * 0.42} L43 ${H} H28 L19.5 ${H * 0.63} L14 ${H * 0.76}Z`],
  L: (H) => [32, `${stem(H)} M7 ${H - L} H32`],
  M: (H) => [55, '', `M0 ${H} V0 H19 L27.5 ${H * 0.64} L36 0 H55 V${H} H42 V${H * 0.24} L32 ${H} H23 L13 ${H * 0.24} V${H}Z`],
  N: (H) => [42, '', `M0 ${H} V0 H14 L28.5 ${H * 0.6} V0 H42 V${H} H29 L13.5 ${H * 0.37} V${H}Z`],
  O: (H) => [40, `${bowlTop()} ${bowlEnd(H)}Z`],
  P: (H) => [39, `${stem(H)} M7 7 H19 A13 14 0 0 1 32 21 V${H * 0.55 - 14} A13 14 0 0 1 19 ${H * 0.55} H7`],
  R: (H) => [40, `${stem(H)} M7 7 H19 A13 14 0 0 1 32 21 V${H * 0.5 - 13} A13 13 0 0 1 19 ${H * 0.5} H7 M19 ${H * 0.5} A13 13 0 0 1 32 ${H * 0.5 + 13} V${H - 10} L33 ${H}`],
  S: (H) => [38, `M31 ${H * 0.34} V21 A12 14 0 0 0 7 21 V${H * 0.27} C7 ${H * 0.47} 31 ${H * 0.51} 31 ${H * 0.72} V${H - 21} A12 14 0 0 1 7 ${H - 21} V${H * 0.66}`],
  T: (H) => [36, `M0 7 H36 M18 0 V${H}`],
  U: (H) => [40, `M7 0 V${H - 21} A13 14 0 0 0 33 ${H - 21} V0`],
  1: (H) => [25, '', `M11 ${H} V${H * 0.23} H0 V${H * 0.12} C9 ${H * 0.12} 12 ${H * 0.07} 14 0 H25 V${H}Z`],
  2: (H) => [40, `M7 ${H * 0.35} V21 A13 14 0 0 1 33 21 V${H * 0.28} C33 ${H * 0.52} 7 ${H * 0.62} 7 ${H - L} H35`],
  3: (H) => [40, `M7 ${H * 0.32} V21 A13 14 0 0 1 33 21 V${H * 0.48 - 12} A12 12 0 0 1 21 ${H * 0.48} H15 M21 ${H * 0.48} A12 12 0 0 1 33 ${H * 0.48 + 12} V${H - 21} A13 14 0 0 1 7 ${H - 21} V${H * 0.68}`],
  4: (H) => [42, '', `M20 0 H36 V${H * 0.66} H42 V${H * 0.8} H36 V${H} H22 V${H * 0.8} H0 V${H * 0.67}Z M22 ${H * 0.66} V${H * 0.26} L12 ${H * 0.66}Z`],
  5: (H) => [40, `M34 7 H9 V${H * 0.54} M16 ${H * 0.45} H20 A13 13 0 0 1 33 ${H * 0.45 + 13} V${H - 21} A13 14 0 0 1 7 ${H - 21} V${H * 0.7}`],
  6: (H) => [40, `M33 ${H * 0.31} V21 A13 14 0 0 0 7 21 V${H - 21} A13 14 0 0 0 33 ${H - 21} V${H * 0.45 + 14} A13 14 0 0 0 7 ${H * 0.45 + 14}`],
  7: (H) => [36, '', `M0 0 H36 V14 L21 ${H} H6 L21 14 H0Z`],
  8: (H) => [40, `${bowlTop()} V${H * 0.48 - 13} A13 13 0 0 1 7 ${H * 0.48 - 13}Z M7 ${H * 0.48 + 13} A13 13 0 0 1 33 ${H * 0.48 + 13} ${bowlEnd(H)}Z`],
  9: (H) => [40, `M7 ${H * 0.69} V${H - 21} A13 14 0 0 0 33 ${H - 21} V21 A13 14 0 0 0 7 21 V${H * 0.55 - 14} A13 14 0 0 0 33 ${H * 0.55 - 14}`],
};
LETTERS[0] = LETTERS.O;
LETTERS['–'] = LETTERS['-'];
const ACUTE = { Ó: 'O', Á: 'A', É: 'E', Í: 'I', Ú: 'U' };

/** Texto em letreiro, com o texto real para leitores de tela. drop estica a última letra para baixo. */
export function display(tag, text, { drop = 0 } = {}) {
  const chars = [...text.toUpperCase()];
  if (!chars.every((c) => (ACUTE[c] ?? c) in LETTERS)) return h(tag, {}, text);
  let x = 0;
  const parts = chars.map((c, i) => {
    const [width, strokes = '', fill = ''] = LETTERS[ACUTE[c] ?? c](i === chars.length - 1 ? 100 + drop : 100);
    const accent = c in ACUTE ? `M${width / 2 - 3} -6 L${width / 2 + 2} -21 H${width / 2 + 17} L${width / 2 + 7} -6Z` : '';
    const glyph = `<g transform="translate(${x} 0)"><path class="line" d="${strokes}"/><path class="fill" d="${fill}${accent}"/></g>`;
    x += width + 5;
    return glyph;
  });
  const top = chars.some((c) => c in ACUTE) ? 21 : 0;
  const node = draw({ viewBox: `0 ${-top} ${x - 5} ${100 + top + drop}`, class: 'display', 'aria-hidden': 'true' }, parts.join(''));
  node.style.setProperty('--ratio', (x - 5) / 100);
  return h(tag, {}, node, h('span', { class: 'visually-hidden' }, text));
}
export const title = (text, options) => display('h1', text, options);

/** Anilha em perspectiva: face na cor do texto, borda em gradiente. */
function plate(cx, cy, r, angle) {
  const b = r * 0.52, d = r * 0.3, ha = r * 0.56, hb = b * 0.5;
  const x = ha * Math.sqrt(1 - (d / 2 / hb) ** 2);
  const ellipse = (a, c) => `M${-a} 0 A${a} ${c} 0 0 1 ${a} 0 A${a} ${c} 0 0 1 ${-a} 0Z`;
  return `<g transform="translate(${cx} ${cy}) rotate(${angle})">
    <path class="glow" d="M${-r} 0 A${r} ${b} 0 0 1 ${r} 0 V${d} A${r} ${b} 0 0 1 ${-r} ${d}Z"/>
    <path class="hole" d="M${-x} ${d / 2} A${ha} ${hb} 0 0 1 ${x} ${d / 2} A${ha} ${hb} 0 0 1 ${-x} ${d / 2}Z"/>
    <path class="fill" d="${ellipse(r, b)} ${ellipse(ha, hb)}"/></g>`;
}

const topReps = (reps) => Math.max(...(reps.match(/\d+/g) ?? ['10']).slice(0, 2).map(Number)); // "6-10 + 3 drops" vale 10
const share = (reps) => 0.25 + 0.75 * Math.min(1, topReps(reps) / 20);

/** O treino inteiro: uma listra por série, altura pela faixa de repetições, um exercício para cada lado do eixo. */
export function wave(exercises, { current = null, label }) {
  const W = 320, MID = 46, AMP = 44, GAP = 0.9; // GAP: respiro entre exercícios, em listras
  const total = exercises.reduce((n, e) => n + e.reps.length, 0);
  const step = W / (total + GAP * (exercises.length - 1));
  let x = step / 2;
  let marker = '';
  const bars = exercises.map((e, i) => {
    const side = i % 2 ? -1 : 1;
    const start = x;
    const lines = e.reps.map((reps, n) => {
      const line = `<path class="${n < (e.done ?? 0) ? 'set done' : 'set'}" d="M${x.toFixed(1)} ${MID} v${(side * AMP * share(reps)).toFixed(1)}"/>`;
      x += step;
      return line;
    }).join('');
    if (e === current) {
      const center = (start + x - step) / 2;
      marker = `<path class="guide" d="M${center} -6 V98"/>${plate(Math.min(W - 20, Math.max(20, center)), MID - side * 21, 20, i % 2 ? -34 : 34)}`; // do lado vazio do eixo
    }
    x += step * GAP;
    return lines;
  }).join('');
  return draw({ viewBox: '0 -6 320 104', class: 'wave', role: 'img', 'aria-label': label }, bars + marker);
}

/** Séries de um exercício. fresh anima a última feita. */
export function tally(reps, done, fresh = false) {
  const lines = reps.map((r, i) => {
    const state = i >= done ? 'set' : fresh && i === done - 1 ? 'set done fresh' : 'set done';
    return `<path class="${state}" d="M${i * 7 + 2} 26 v${(-26 * share(r)).toFixed(1)}"/>`;
  }).join('');
  return draw({ viewBox: `0 0 ${reps.length * 7 - 3} 26`, class: 'tally', role: 'img', 'aria-label': `${Math.min(done, reps.length)} de ${reps.length} séries` }, lines);
}

const node = (x, y) => `<path class="node" d="M${x - 2.5} ${y - 2.5} h5 v5 h-5Z"/>`;
const ICONS = {
  today: plate(14, 12.5, 11.5, -28),
  history: '<path class="glow" d="M3 14 h22 v10 h-22Z"/><path class="line" d="M4.5 24 V12 M9.3 24 V4 M14 24 V9 M18.7 24 V15 M23.5 24 V7"/>',
  body: '<path class="glow" d="M14 3 A11 11 0 0 0 14 25Z"/><path class="fill" d="M14 3 A11 11 0 0 1 14 25Z"/><path class="line" d="M14 3 A11 11 0 0 0 14 25"/>',
  settings: `<path class="glow" d="M3 6 h14 v6 h-14Z M11 16 h14 v6 h-14Z"/><path class="line" d="M3 9 H25 M3 19 H25"/>${node(17, 9)}${node(11, 19)}`,
  cardio: `<path class="glow" d="M3 21 C8 21 8 6 13.5 6 C19 6 19 21 25 21Z"/><path class="line" d="M3 21 C8 21 8 6 13.5 6 C19 6 19 21 25 21"/>${node(13.5, 6)}${node(25, 21)}`,
};
ICONS.strength = ICONS.today;
ICONS.focus = ICONS.body;
export const icon = (name) => draw({ viewBox: '0 0 28 28', class: 'icon', 'aria-hidden': 'true' }, ICONS[name]);

/** Trena para a tela Corpo sem check-in. */
export function tape() {
  const ticks = Array.from({ length: 9 }, (_, i) => `M${72 + i * 13} 118 v${i % 2 ? 7 : 12}`).join(' ');
  return draw({ viewBox: '0 0 200 150', class: 'tape', 'aria-hidden': 'true' }, `
    <circle class="glow" cx="66" cy="76" r="60"/>
    <path class="fill" d="M66 34 A42 42 0 0 1 66 118Z"/>
    <path class="thin" d="M66 34 A42 42 0 0 0 66 118 M66 16 V136"/>
    <circle class="hole" cx="66" cy="76" r="13"/>
    <path class="hole" d="M66 118 H190 V138 H66Z"/>
    <path class="thin" d="M66 118 H190 V138 H66 M${ticks.slice(1)}"/>
    <path class="fill" d="M184 113 h6 v30 h-6Z"/>
    <path class="thin" d="M142 40 H190 M190 40 V104"/>${node(142, 40)}${node(190, 40)}${node(190, 104)}`);
}
