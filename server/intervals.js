// [movimiento, segundos por serie, series, descanso, objetivo de repeticiones, alternativa]
import { seed } from './catalog.js'
const plans = {
  base: [
    ['Marcha suave y movilidad de hombros', 240],
    ['Sentarse y levantarse de la silla', 60, 4, 60, 8, 'Marcha de pie sin silla'],
    ['Flexiones de pared', 60, 4, 60, 8, 'Movimientos suaves de hombros sin carga'],
    ['Caminata suave', 120],
  ],
  piernas: [
    ['Caminata y sentadilla sin carga', 480],
    ['Sentadilla con mancuerna ligera', 120, 3, 120, 8, 'Sentadilla sin peso'],
    ['Puente de glúteos', 120, 3, 120, 8, 'Extensión de cadera de pie sin peso'],
    ['Subida a banco bajo', 120, 2, 120, 8, 'Marcha en el sitio'],
    ['Recuperación sin carga', 360],
  ],
  superior: [
    ['Movilidad de hombros', 300],
    ['Remo con apoyo por lado', 150, 2, 90, 8, 'Retracción escapular sin carga'],
    ['Flexiones de pared', 120, 2, 90, 8, 'Empuje de manos sin material'],
    ['Curl de bíceps', 120, 2, 90, 8, 'Flexión de codos sin carga'],
    ['Respiración tranquila', 450],
  ],
  pasos: [
    ['Caminar a ritmo cómodo', 300],
    ...Array.from({ length: 5 }, () => [
      ['Paso vivo', 120],
      ['Paso suave', 60],
    ]).flat(),
    ['Marcha lenta', 300],
  ],
  ritmo: [
    ['Caminar', 300],
    ...Array.from({ length: 5 }, () => [
      ['Trote cómodo', 120, 1, 0, 0, 'Caminata rápida'],
      ['Caminata', 120],
    ]).flat(),
    ['Reducir el ritmo', 300],
  ],
  core: [
    ['Movilidad en cuadrupedia', 180],
    ['Brazo y pierna opuestos', 60, 4, 45, 8, 'Alterna solo los brazos'],
    ['Plancha corta', 20, 5, 40, 0, 'Plancha con rodillas apoyadas'],
    ['Respiración en el suelo', 85],
  ],
  movilidad: [
    ['Círculos de hombros y tobillos', 180],
    ['Flexión y extensión suave en cuadrupedia', 180, 1, 0, 0, 'Movilidad de espalda en silla'],
    ['Inclinaciones laterales sentada', 240],
  ],
  circuito: [
    ['Caminata en cinta', 360],
    ...Array.from({ length: 3 }, () => [
      ['Sentadilla', 120, 1, 0, 8, 'Sentadilla sin carga'],
      ['Remo con apoyo', 120, 1, 0, 8, 'Retracción escapular'],
      ['Flexión inclinada', 120, 1, 0, 8, 'Flexión de pared'],
      ['Recuperación', 120],
    ]).flat(),
    ['Marcha suave', 300],
  ],
  parque: [
    ['Caminata y movilidad', 240],
    ['Sentadilla a banco', 60, 3, 45, 8, 'Sentadilla parcial sin banco'],
    ['Elevación de talones', 60, 3, 45, 8],
    ['Flexiones de pared', 60, 3, 45, 8, 'Empuje entre manos'],
    ['Marcha suave', 150],
  ],
  pausa: [
    ['Ajusta la postura en la silla', 60],
    ['Movilidad de manos y hombros', 120],
    ['Círculos de tobillo', 120],
    ['Elevación de talones', 40, 3, 30, 8],
  ],
}
export function intervals(w) {
  if (w.blocks) return w.blocks
  const lines = w.instructions
    .split('\n')
    .filter((x) => x.trim())
    .slice(0, Math.min(99, w.minutes * 60))
  const original = seed.workouts.find((x) => x.id === w.id)
  const usePreset = original?.instructions === w.instructions && original?.minutes === w.minutes
  return (
    (usePreset && Object.hasOwn(plans, w.id) && plans[w.id]) ||
    lines.map((s, i) => [
      s,
      Math.floor((w.minutes * 60) / lines.length) + (i < (w.minutes * 60) % lines.length ? 1 : 0),
    ])
  ).map(([title, seconds, sets = 1, rest = 0, reps = 0, alt = '']) => ({
    title,
    seconds,
    sets,
    rest,
    reps,
    alt,
  }))
}
