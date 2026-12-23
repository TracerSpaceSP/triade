// Traduz os registros do Health Connect (como chegam pela ponte) para atividades do app.
// Códigos: androidx.health.connect.client.records.ExerciseSessionRecord

const S = (name) => ({ stat: 'strength', name });
const C = (name, intensity = 1) => ({ stat: 'cardio', name, intensity });
const F = (name) => ({ stat: 'focus', name });

export const EXERCISES = {
  2: C('Badminton'), 5: C('Basquete'), 8: C('Bicicleta'), 9: C('Bicicleta ergométrica'),
  10: C('Boot camp'), 11: C('Boxe'), 13: S('Calistenia'), 16: C('Dança'), 25: C('Elíptico'),
  26: C('Aula coletiva'), 32: F('Golfe'), 33: F('Respiração guiada'), 34: S('Ginástica'),
  35: C('Handebol'), 36: C('HIIT', 1.5), 37: C('Trilha'), 39: C('Patinação no gelo'),
  44: C('Artes marciais'), 46: C('Canoagem'), 48: S('Pilates'), 50: C('Raquetebol'),
  51: S('Escalada'), 53: C('Remo'), 54: C('Remo ergométrico'), 56: C('Corrida'),
  57: C('Esteira'), 60: C('Patins'), 61: C('Esqui'), 62: C('Snowboard'), 64: C('Futebol'),
  66: C('Squash'), 68: C('Escada'), 69: C('Escada ergométrica'), 70: S('Musculação'),
  72: C('Surfe'), 73: C('Natação em águas abertas'), 74: C('Natação'), 75: C('Tênis de mesa', 0.5),
  76: C('Tênis'), 78: C('Vôlei'), 79: C('Caminhada', 0.5), 80: C('Polo aquático'),
  81: S('Levantamento de peso'), 83: F('Ioga'),
};

/** records: [{ id, kind, day, start_at, end_at, value }] */
export function fromRecords(records) {
  const activities = [];
  const sleep = {};
  const weights = [];

  for (const r of records) {
    const end = Date.parse(r.end_at);
    const minutes = (r.value.seconds ?? 0) / 60;
    if (r.kind === 'exercise') {
      const type = EXERCISES[r.value.type];
      if (!type) continue;
      activities.push({
        id: r.id, source: 'device', stat: type.stat, name: type.name, intensity: type.intensity,
        minutes, km: r.value.meters ? r.value.meters / 1000 : null, bpm: r.value.bpm ?? null, day: r.day, end,
      });
    } else if (r.kind === 'mindfulness') {
      activities.push({ id: r.id, source: 'device', stat: 'focus', name: 'Meditação', minutes, day: r.day, end });
    } else if (r.kind === 'sleep') {
      // Relógio e celular podem gravar a mesma noite: fica a sessão mais longa.
      sleep[r.day] = Math.max(sleep[r.day] ?? 0, minutes / 60);
    } else if (r.kind === 'weight') {
      weights.push({ id: r.id, source: 'device', kg: r.value.kg, at: end });
    }
  }
  return { activities, sleep, weights };
}
