import { h, toast } from '../dom.js';
import { title } from '../art.js';
import * as store from '../store.js';
import { signIn, signOut, sync } from '../cloud.js';
import { MUSE_PROMPT } from '../muse.js';
import { dayKey, moment, number, parseNumber } from '../format.js';

const field = (id, label, props) => h('div', { class: 'field' }, h('label', { for: id }, label), h('input', { id, name: id, ...props }));

function profileForm(profile) {
  const save = (event) => {
    event.preventDefault();
    const form = new FormData(event.target);
    const height = parseNumber(form.get('height'));
    const birthYear = parseNumber(form.get('birthYear'));
    const thisYear = new Date().getFullYear();
    if (!height || height < 120 || height > 230) return toast('Informe a altura entre 120 e 230 cm');
    if (!Number.isInteger(birthYear) || birthYear < thisYear - 100 || birthYear > thisYear - 14) return toast('Confira o ano de nascimento');
    store.put('settings', { ...store.settings(), profile: { height, birthYear, sex: form.get('sex'), goal: form.get('goal') } });
    toast('Perfil salvo');
  };
  const select = (id, label, options) => h('div', { class: 'field' }, h('label', { for: id }, label),
    h('select', { id, name: id }, Object.entries(options).map(([value, name]) => h('option', { value, selected: profile?.[id] === value }, name))));
  return h('form', { onsubmit: save, novalidate: true },
    h('p', {}, 'Usado para calcular suas calorias e enviado ao Muse junto com o check-in.'),
    h('div', { class: 'pair' },
      field('height', 'Altura (cm)', { inputmode: 'numeric', autocomplete: 'off', value: profile?.height }),
      field('birthYear', 'Ano de nascimento', { inputmode: 'numeric', autocomplete: 'off', value: profile?.birthYear }),
      select('sex', 'Sexo, para a fórmula', { male: 'Masculino', female: 'Feminino' }),
      select('goal', 'Objetivo', { lose: 'Perder gordura', keep: 'Manter', gain: 'Ganhar massa' })),
    h('button', { type: 'submit' }, 'Salvar perfil'));
}

async function copyPrompt() {
  try {
    await navigator.clipboard.writeText(MUSE_PROMPT);
    toast('Instruções copiadas. Cole numa conversa com o Muse.');
  } catch {
    toast('O navegador bloqueou a cópia. Abra o texto abaixo e copie à mão.');
  }
}

function cloudSection(rerender) {
  const session = store.session.get();
  const config = store.cloudConfig.get();

  if (session) {
    const last = store.lastSync.get();
    return h('div', {},
      h('p', {}, `Conectado como ${session.email ?? 'sua conta'}. `, last ? `Última sincronização: ${moment(last)}.` : 'Ainda não sincronizou.'),
      h('div', { class: 'row-actions' },
        h('button', {
          type: 'button', onclick: async (event) => {
            const button = event.currentTarget;
            button.disabled = true;
            try { await sync(); toast('Sincronizado'); } catch (error) { toast(error.message); }
            rerender();
          },
        }, 'Sincronizar agora'),
        h('button', { type: 'button', class: 'quiet', onclick: () => { signOut(); toast('Você saiu. Os dados continuam neste celular.'); rerender(); } }, 'Sair')));
  }

  const submit = async (event) => {
    event.preventDefault();
    const form = new FormData(event.target);
    const button = event.target.querySelector('button');
    button.disabled = true;
    try {
      await signIn(form.get('url'), form.get('key'), form.get('email'), form.get('password'));
      await sync();
      toast('Conectado');
      rerender();
    } catch (error) {
      toast(error.message);
      button.disabled = false;
      if (store.session.get()) rerender();
    }
  };
  return h('form', { onsubmit: submit },
    h('p', {}, 'Traz passos, calorias, sono e exercícios do Samsung Health, guarda seus treinos e leva seus check-ins ao Muse. Sem isso, o app funciona só com o que você registra aqui.'),
    field('url', 'Endereço do projeto Supabase', { type: 'url', required: true, placeholder: 'https://seu-projeto.supabase.co', value: config?.url }),
    field('key', 'Chave publishable', { required: true, autocomplete: 'off', placeholder: 'sb_publishable_…', value: config?.key }),
    field('email', 'E-mail', { type: 'email', required: true, autocomplete: 'username' }),
    field('password', 'Senha', { type: 'password', required: true, autocomplete: 'current-password' }),
    h('button', { type: 'submit' }, 'Conectar'));
}

function download() {
  const url = URL.createObjectURL(new Blob([store.exportBackup()], { type: 'application/json' }));
  h('a', { href: url, download: `triade-backup-${dayKey(Date.now())}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

async function restore(event) {
  const [file] = event.target.files;
  if (!file) return;
  try {
    const count = store.importBackup(await file.text());
    toast(`Backup restaurado: ${number(count)} itens`);
  } catch (error) {
    toast(error.message);
  }
  event.target.value = '';
}

export function settingsView({ data, rerender }) {
  return h('section', { class: 'settings' },
    title('Ajustes'),
    h('h2', {}, 'Perfil'), profileForm(data.profile),
    h('h2', {}, 'Samsung Health e nuvem'), cloudSection(rerender),
    h('h2', {}, 'Muse'),
    h('p', {}, 'O Muse lê seu check-in no Supabase, avalia sua condição e ajusta passos, calorias e cardio. Seu treino de força não muda. Cole estas instruções nele uma vez.'),
    h('div', { class: 'row-actions' }, h('button', { type: 'button', onclick: copyPrompt }, 'Copiar instruções')),
    h('details', {}, h('summary', {}, 'Ver o texto'), h('pre', {}, MUSE_PROMPT)),
    h('h2', {}, 'Backup'),
    h('p', {}, 'O arquivo contém seus treinos e check-ins. Guarde em um lugar privado.'),
    h('div', { class: 'row-actions' },
      h('button', { type: 'button', onclick: download }, 'Baixar backup'),
      h('label', { class: 'button quiet' }, 'Restaurar backup',
        h('input', { type: 'file', accept: 'application/json,.json', class: 'visually-hidden', onchange: restore }))));
}
