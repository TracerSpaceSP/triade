export const DAY = 86_400_000;

/** Dia no horário do aparelho: "2026-12-23". */
export function dayKey(ms) {
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const NAMES = { strength: 'Força', cardio: 'Cardio', focus: 'Foco' };

const fmt = (options) => new Intl.DateTimeFormat('pt-BR', options);
const longDate = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
const shortDate = fmt({ day: 'numeric', month: 'short' });
const weekday = fmt({ weekday: 'long' });
const time = fmt({ hour: '2-digit', minute: '2-digit' });

const capital = (s) => s[0].toUpperCase() + s.slice(1);

export const number = (n, digits = 0) => n.toLocaleString('pt-BR', { maximumFractionDigits: digits });
export const fullDate = (ms) => capital(longDate.format(ms));
export const clock = (ms) => time.format(ms);
export const dayFromKey = (key) => new Date(`${key}T12:00:00`).getTime();

export function dayName(ms, now = Date.now()) {
  const key = dayKey(ms);
  if (key === dayKey(now)) return 'hoje';
  if (key === dayKey(now + DAY)) return 'amanhã';
  if (key === dayKey(now - DAY)) return 'ontem';
  return ms > now && ms - now < 6 * DAY ? weekday.format(ms) : shortDate.format(ms).replace(/\.$/, '');
}

export const moment = (ms, now) => `${dayName(ms, now)}, ${clock(ms)}`;

export function hoursMinutes(hours) {
  const total = Math.round(hours * 60);
  return `${Math.floor(total / 60)} h ${String(total % 60).padStart(2, '0')}`;
}

/** Aceita "82,5" e "82.5"; devolve null para vazio ou inválido. */
export function parseNumber(text) {
  const clean = String(text).trim().replace(',', '.');
  if (!clean) return null;
  const n = Number(clean);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Impede a quebra de linha dentro de uma faixa como "15-20". */
export const unbroken = (text) => text.replaceAll('-', '\u2011');

/** Valor para <input type="datetime-local"> no horário do aparelho. */
export const localInput = (ms) => `${dayKey(ms)}T${clock(ms)}`;
