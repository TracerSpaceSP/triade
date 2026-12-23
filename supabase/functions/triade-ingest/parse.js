// Converte o JSON do HC Webhook em linhas da tabela triade_records.
// Formato: https://github.com/mcnaveen/health-connect-webhook/blob/main/docs/webhook.md

export const KINDS = ['steps', 'total_calories', 'sleep', 'exercise', 'weight', 'mindfulness'];

/** Dia local do registro: usa o fuso que veio no texto; em UTC, converte para o fuso padrão. */
export function localDay(iso, zone) {
  if (!/(Z|[+-]00:?00)$/.test(iso)) return iso.slice(0, 10);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date(iso));
}

const READERS = {
  steps: (r) => ({ start: r.start_time, end: r.end_time, value: { count: r.count } }),
  total_calories: (r) => ({ start: r.start_time, end: r.end_time, value: { kcal: r.calories } }),
  sleep: (r) => ({
    start: new Date(Date.parse(r.session_end_time) - r.duration_seconds * 1000).toISOString(),
    end: r.session_end_time,
    dayFrom: r.session_end_time, // a noite conta para o dia em que você acorda
    value: { seconds: r.duration_seconds },
  }),
  exercise: (r) => ({
    start: r.start_time, end: r.end_time,
    value: { type: String(r.type), seconds: r.duration_seconds, meters: r.distance_meters, bpm: r.avg_heart_rate_bpm },
  }),
  weight: (r) => ({ start: r.time, end: r.time, value: { kg: r.kilograms } }),
  mindfulness: (r) => ({ start: r.start_time, end: r.end_time, value: { seconds: r.duration_seconds } }),
};

const REQUIRED = { steps: 'count', total_calories: 'kcal', sleep: 'seconds', exercise: 'seconds', weight: 'kg', mindfulness: 'seconds' };

export function parsePayload(payload, zone = 'America/Sao_Paulo') {
  const rows = new Map(); // o Postgres recusa a mesma chave duas vezes no mesmo upsert
  let skipped = 0;

  for (const kind of KINDS) {
    for (const raw of Array.isArray(payload?.[kind]) ? payload[kind] : []) {
      try {
        const { start, end, dayFrom, value } = READERS[kind](raw);
        const amount = value[REQUIRED[kind]];
        if (!Number.isFinite(amount) || amount < 0) throw new Error('valor ausente');
        if (Number.isNaN(Date.parse(start)) || Number.isNaN(Date.parse(end))) throw new Error('data inválida');
        const id = raw.metadata?.id ? String(raw.metadata.id) : `${kind}:${new Date(start).toISOString()}`;
        rows.set(id, { id, kind, day: localDay(dayFrom ?? start, zone), start_at: start, end_at: end, value });
      } catch {
        skipped += 1;
      }
    }
  }

  const deleted = (Array.isArray(payload?.deleted) ? payload.deleted : [])
    .filter((d) => KINDS.includes(d?.type) && d.id)
    .map((d) => String(d.id));

  return { rows: [...rows.values()], deleted, skipped };
}
