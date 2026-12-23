import { toast } from './dom.js';
import { icon } from './art.js';
import * as store from './store.js';
import { loadFile } from './training.js';
import { currentPlan, targetKcal, todayProgress, weekSummary } from './plan.js';
import { sync } from './cloud.js';
import { todayView } from './views/today.js';
import { historyView } from './views/history.js';
import { bodyView } from './views/body.js';
import { settingsView } from './views/settings.js';
import { draftSets, openLog } from './views/log.js';
import { openCheckin } from './views/checkin.js';

const VIEWS = { today: todayView, history: historyView, body: bodyView, settings: settingsView };
const main = document.querySelector('main');
const nav = document.querySelector('nav');
const logButton = document.getElementById('log-button');

let data, plan;
let syncing = false;

const current = () => (location.hash.slice(1) in VIEWS ? location.hash.slice(1) : 'today');

function render() {
  const view = current();
  data = store.snapshot();
  const now = Date.now();
  plan = currentPlan(data, now);
  main.replaceChildren(VIEWS[view]({
    data, plan, now, draftSets: draftSets(), rerender: render, checkin,
    edit: (activity) => log({ activity }), onLog: (exercise) => log({ exercise }),
  }));
  logButton.textContent = draftSets() ? 'Continuar treino' : 'Registrar treino';
  for (const link of nav.querySelectorAll('a')) {
    if (link.hash === `#${view}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

/** Sem edição, abre no exercício tocado ou no que falta hoje: força primeiro, depois cardio. */
function log({ activity, exercise } = {}) {
  const { workout, cardio } = todayProgress(plan, data, Date.now());
  const pending = workout && !workout.done;
  openLog({
    activity,
    exercise,
    stat: !pending && cardio.target > cardio.done ? 'cardio' : 'strength',
    exercises: workout?.exercises,
    onSaved: (edited) => {
      toast(edited ? 'Alterações salvas' : 'Treino salvo');
      backgroundSync();
    },
  });
}

function checkin(existing) {
  openCheckin({
    checkin: existing,
    last: existing ? data.checkins[1] : data.checkins[0],
    // No primeiro check-in ainda não havia peso para calcular as calorias: usa o que acabou de ser informado.
    summarize: (kg) => {
      const now = Date.now();
      return weekSummary(data, { ...plan, kcal: plan.kcal ?? targetKcal(data.profile, kg, now) }, now);
    },
    onSaved: () => {
      toast(store.session.get() ? 'Check-in salvo. O Muse avalia na próxima verificação.' : 'Check-in salvo neste celular');
      backgroundSync();
    },
  });
}

async function backgroundSync() {
  syncing = true;
  try {
    await sync();
  } catch (error) {
    if (!store.session.get()) toast(error.message); // sessão expirada exige ação; falta de rede, não
  } finally {
    syncing = false;
  }
}

// Dados chegando em segundo plano não podem apagar um formulário que está sendo preenchido.
store.subscribe(() => { if (!(syncing && main.querySelector('form:focus-within'))) render(); });
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (current() === 'today') render(); // o dia pode ter virado
  backgroundSync();
});
logButton.addEventListener('click', () => log());
document.getElementById('log').addEventListener('close', render); // séries não salvas aparecem em Hoje

/** Com o app aberto na virada do dia, o treino troca sozinho. */
function renderAtMidnight() {
  const now = new Date();
  setTimeout(() => {
    if (current() === 'today') render();
    renderAtMidnight();
  }, new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1) - now);
}

for (const link of nav.querySelectorAll('a')) link.prepend(icon(link.hash.slice(1)));
render();
renderAtMidnight();
if (['localhost', '127.0.0.1'].includes(location.hostname)) loadFile().catch((error) => toast(error.message));
backgroundSync();
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
