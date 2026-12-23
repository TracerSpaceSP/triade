// Treino inventado, com a mesma forma de treino.json. A planilha real não entra no repositório.
const ex = (name, n, reps = '8-12') => ({ name, reps: Array(n).fill(reps), rest: '60 s' });

export const training = {
  type: 'training',
  week: { mon: 'A', tue: 'B', wed: 'C', thu: null, fri: 'D', sat: 'E', sun: null },
  workouts: {
    A: { name: 'Treino A', focus: 'Peito', exercises: [ex('Supino reto', 3)] },
    B: { name: 'Treino B', focus: 'Costas', exercises: [ex('Remada curvada', 4)] },
    C: { name: 'Treino C', focus: 'Pernas', exercises: [ex('Agachamento', 4, '6-10'), ex('Leg press', 5)] },
    D: { name: 'Treino D', focus: 'Ombros', exercises: [ex('Desenvolvimento', 3)] },
    E: { name: 'Treino E', focus: 'Braços', exercises: [ex('Rosca direta', 3)] },
  },
};
