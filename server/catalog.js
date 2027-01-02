import { materialLink } from '../src/materialLink.js'
import { z } from 'zod'
import { id, line, photo } from './config.js'
import { fail } from './store.js'
const label = z.string().trim().min(2).max(90)
const text = z.string().trim().min(5).max(8000)
export const defaults = {
  headlineTwo: 'La fuerza se construye.',
  subtitleTwo: 'Encuentra un programa que crezca contigo.',
  headlineThree: 'A tu ritmo, en tu espacio.',
  subtitleThree: 'Haz de cada momento una oportunidad para moverte.',
  modalities: 'Entrena a tu manera',
  featuredTitle: 'Programas destacados',
  workoutsTitle: 'Entrenamientos',
  workoutsCopy: 'Elige dónde entrenar y cuánto tiempo dedicarte.',
  programsTitle: 'Programas',
  programsCopy: 'Elige un objetivo y sigue tu plan semana a semana.',
  recipesTitle: 'Nutrición',
  recipesCopy: 'Recetas sencillas e ideas para comer con variedad.',
  habits: 'Hábitos y bienestar',
  progressTitle: 'Mi progreso',
  greeting: 'Hola',
  progressDone: 'Hoy cumpliste. Tu evolución continúa.',
  trainButton: 'Entrenar hoy',
  awards: 'Mis logros',
  chatTitle: 'Tu asistente',
  chatCopy: 'Entrenamiento, nutrición y motivación.',
  chatPrompt: '¿Cómo te sientes hoy?',
  prompt1: 'Tengo poco tiempo',
  prompt2: 'Quiero entrenar en casa',
  prompt3: 'Dame una receta rápida',
  prompt4: 'Necesito motivación',
}
const basics = {
  id,
  title: label,
  image: photo,
  description: text,
  published: z.boolean(),
  premium: z.boolean(),
  featured: z.boolean().default(false),
  instructions: text,
}
const materials = z
  .array(
    z
      .object({
        title: z.string().trim().min(1).max(100),
        type: z.enum(['PDF', 'Imagen', 'Canva', 'YouTube']),
        href: z.string().max(500),
      })
      .refine((m) =>
        ['PDF', 'Imagen'].includes(m.type)
          ? /^\/api\/materials\/[a-f0-9]{64}$/.test(m.href)
          : materialLink(m.href)?.type === m.type,
      ),
  )
  .max(10)
  .optional()
export const schemas = {
  workouts: z.object({
    ...basics,
    materials,
    blocks: z
      .array(
        z.object({
          title: z.string().trim().min(1).max(180),
          seconds: z.int().min(1).max(7200),
          sets: z.int().min(1).max(20),
          rest: z.int().min(0).max(7200),
          reps: z.int().min(0).max(500),
          alt: line,
        }),
      )
      .min(1)
      .max(99)
      .optional(),
    place: z.enum(['Casa', 'Gimnasio', 'Aire libre']),
    minutes: z.number().int().min(1).max(120),
    level: label,
    goal: label,
    equipment: label,
    calories: line,
    advice: text,
    video: z.string().regex(/^([a-f0-9]{32})?$/),
  }),
  programs: z.object({
    ...basics,
    materials,
    category: label,
    level: label,
    weeks: z.number().int().min(1).max(52),
    sessions: z.array(id).min(1).max(28),
    caution: line,
  }),
  recipes: z.object({
    ...basics,
    category: label,
    tags: z.array(label).min(1).max(10),
    minutes: z.number().int().positive().max(600),
    ingredients: text,
  }),
  articles: z.object({ ...basics, category: label }),
  plans: z.object({
    id: z.enum(['evolutivo', 'constante', 'imparable']),
    title: label,
    description: line,
    price: z.number().min(1).max(10000).multipleOf(0.01),
    devices: z.number().int().min(1).max(50),
    months: z.union([z.literal(2), z.literal(6), z.literal(0)]),
    published: z.boolean(),
  }),
  coupons: z.object({
    id,
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9-]{3,25}$/),
    percent: z.number().int().min(1).max(90),
    until: z.iso.date(),
    published: z.boolean(),
  }),
  settings: z.object({
    ...Object.fromEntries(
      Object.entries(defaults).map(([k, v]) => [k, z.string().trim().min(1).max(120).default(v)]),
    ),
    slideTwo: photo,
    slideThree: photo,
    modeHome: photo,
    modeGym: photo,
    modeOutdoor: photo,
    planImage: photo,
    headline: label,
    subtitle: line,
    hero: photo,
    portrait: photo,
    accountImage: photo,
    message: line,
    encouragement: label,
    trainer: label,
  }),
}
const img = (n) => '/img/' + n + '.webp'
const workouts = [
  [
    'base',
    'Activa todo tu cuerpo',
    4056723,
    'Casa',
    20,
    'Principiante',
    'Fuerza',
    'Una silla estable',
    'Una primera sesión para conocer los movimientos básicos y encontrar tu ritmo.',
    'Marcha suave en el sitio y mueve los hombros.\nAlterna sentarte y levantarte de una silla con flexiones de pared.\nDescansa entre series y termina caminando despacio.',
    'Apoya toda la planta del pie y mantén una respiración fluida.',
  ],
  [
    'core',
    'Core en control',
    2294354,
    'Casa',
    15,
    'Intermedio',
    'Estabilidad',
    'Colchoneta',
    'Una secuencia corta para trabajar abdomen, espalda y control postural.',
    'Comienza en cuadrupedia con movilidad suave.\nExtiende brazo y pierna opuestos de forma alterna.\nAlterna planchas cortas con pausas y termina tumbada respirando con calma.',
    'Mantén la columna neutra. Puedes apoyar las rodillas en la plancha.',
  ],
  [
    'piernas',
    'Fuerza de piernas y glúteos',
    1552249,
    'Gimnasio',
    40,
    'Intermedio',
    'Ganancia muscular',
    'Mancuernas y banco',
    'Desarrolla fuerza en el tren inferior con movimientos lentos y controlados.',
    'Calienta caminando y practica la sentadilla sin carga.\nHaz tres series de ocho sentadillas con una mancuerna ligera frente al pecho.\nAlterna puentes de glúteos y subidas al banco bajo con descansos completos.\nFinaliza sin carga.',
    'Prioriza una técnica estable antes de subir el peso.',
  ],
  [
    'pasos',
    'Camina a tu ritmo',
    3621183,
    'Aire libre',
    25,
    'Principiante',
    'Resistencia',
    'Calzado cómodo',
    'Intervalos de caminata para sumar movimiento al día, sin saltos.',
    'Camina cinco minutos a ritmo cómodo.\nAlterna dos minutos de paso vivo con uno suave, cinco veces.\nTermina con cinco minutos de marcha lenta.',
    'Elige un camino llano donde puedas mantener una conversación.',
  ],
  [
    'movilidad',
    'Movilidad al despertar',
    3823039,
    'Casa',
    10,
    'Principiante',
    'Movilidad',
    'Colchoneta',
    'Suelta tensión y explora tu rango de movimiento con suavidad.',
    'Empieza con círculos de hombros y tobillos.\nEn cuadrupedia alterna flexión y extensión suave de la espalda.\nPasa a una posición sentada y termina con inclinaciones laterales cortas.',
    'No fuerces la amplitud. Detente si sientes dolor.',
  ],
  [
    'superior',
    'Tren superior con mancuernas',
    3757376,
    'Gimnasio',
    30,
    'Principiante',
    'Fuerza',
    'Mancuernas ligeras',
    'Un trabajo equilibrado de espalda, brazos y hombros.',
    'Moviliza los hombros sin peso.\nRealiza dos series de ocho remos con apoyo en un banco por lado.\nAlterna flexiones de pared y curl de bíceps con descanso entre series.\nFinaliza sin carga y respira.',
    'Evita balancear el tronco y pide ayuda para ajustar el banco.',
  ],
  [
    'ritmo',
    'Intervalos frente al mar',
    'portada',
    'Aire libre',
    30,
    'Intermedio',
    'Resistencia',
    'Calzado de running',
    'Combina carrera y recuperación en un recorrido que disfrutes.',
    'Camina durante cinco minutos.\nAlterna dos minutos de trote y dos caminando, cinco veces.\nReduce el ritmo durante los cinco minutos finales.',
    'Busca una superficie regular y evita las horas de más calor.',
  ],
  [
    'circuito',
    'Circuito de cuerpo completo',
    4944975,
    'Gimnasio',
    35,
    'Intermedio',
    'Fuerza',
    'Banco y mancuernas',
    'Un circuito de fuerza para entrenar los principales grupos musculares.',
    'Calienta en la cinta a ritmo suave.\nCombina sentadilla, remo con apoyo y flexión inclinada. Haz ocho repeticiones controladas por ejercicio.\nDescansa entre vueltas y repite hasta tres veces.\nCamina suave para terminar.',
    'Selecciona un peso que te deje margen al terminar cada serie.',
  ],
  [
    'parque',
    'Fuerza en el parque',
    4148939,
    'Aire libre',
    20,
    'Principiante',
    'Fuerza',
    'Banco fijo',
    'Aprovecha el entorno para activar piernas y brazos con tu propio peso.',
    'Comienza caminando y moviliza caderas y hombros.\nAlterna sentadillas a banco, elevaciones de talones y flexiones de pared.\nDescansa entre rondas y termina caminando suave.',
    'Comprueba la estabilidad de los apoyos.',
  ],
  [
    'pausa',
    'Pausa activa en silla',
    3822906,
    'Casa',
    8,
    'Principiante',
    'Movilidad',
    'Silla firme sin ruedas',
    'Una pausa de movimiento suave para interrumpir el tiempo sentado.',
    'Siéntate con ambos pies apoyados.\nAbre y cierra las manos, haz círculos pequeños con los hombros y mueve los tobillos.\nAlterna elevaciones de talones con pausas, respirando sin esfuerzo.',
    'Mantén la espalda apoyada y limita el recorrido a lo que te resulte cómodo.',
  ],
].map(
  ([id, title, n, place, minutes, level, goal, equipment, description, instructions, advice]) => ({
    id,
    title,
    image: img(n),
    place,
    minutes,
    level,
    goal,
    equipment,
    description,
    instructions,
    advice,
    published: true,
    premium: true,
    calories: '',
    video: '',
  }),
)
const programs = [
  [
    'inicio',
    'Tu primer paso',
    'Principiantes',
    4056723,
    4,
    'base pasos movilidad',
    'Crea una rutina sostenible con sesiones breves y días de recuperación.',
  ],
  [
    'fuerza',
    'Fuerza esencial',
    'Fuerza',
    1552249,
    6,
    'piernas superior circuito',
    'Construye una base sólida combinando tren inferior, superior y cuerpo completo.',
  ],
  [
    'correr',
    'Más kilómetros',
    'Resistencia',
    'portada',
    4,
    'pasos ritmo parque',
    'Gana confianza en cada salida alternando marcha y carrera.',
  ],
  [
    'casa',
    'En casa contigo',
    'Entrenamiento en casa',
    4056726,
    4,
    'base core movilidad',
    'Convierte un rincón de tu casa en tu espacio de entrenamiento.',
  ],
  [
    'movil',
    'Muévete mejor',
    'Movilidad',
    6454155,
    3,
    'pausa movilidad',
    'Recupera el hábito de moverte a lo largo del día.',
  ],
  [
    'masa',
    'Construye músculo',
    'Ganancia de masa muscular',
    4944975,
    8,
    'superior piernas circuito',
    'Practica fuerza con descansos y una progresión gradual de las cargas.',
  ],
  [
    'aire',
    'Respira afuera',
    'Entrenamiento al aire libre',
    3621183,
    4,
    'pasos parque',
    'Trabaja resistencia y fuerza bajo el cielo abierto.',
  ],
  [
    'gym',
    'Conoce el gimnasio',
    'Entrenamiento en gimnasio',
    3757376,
    3,
    'superior pasos',
    'Familiarízate con las mancuernas y recupera con caminatas.',
  ],
  [
    'balance',
    'Movimiento y equilibrio',
    'Pérdida de grasa',
    3764011,
    6,
    'base pasos parque',
    'Combina actividad aeróbica y fuerza para acompañar tus hábitos de alimentación.',
  ],
  [
    'tono',
    'Control y tono',
    'Tonificación',
    416778,
    4,
    'core base parque',
    'Entrena la estabilidad y el control del cuerpo en distintos espacios.',
  ],
  [
    'peso',
    'Fuerza y energía',
    'Ganancia de peso',
    3757375,
    6,
    'superior piernas',
    'Entrenamiento de fuerza como complemento a un plan nutricional profesional.',
  ],
  [
    'bajo',
    'Paso a paso',
    'Entrenamiento para personas con obesidad',
    3621184,
    3,
    'pausa pasos',
    'Explora opciones sin impacto con apoyo y descansos libres.',
  ],
  [
    'mayores',
    'Movimiento a tu alcance',
    'Tercera edad',
    4056727,
    3,
    'pausa pasos',
    'Opciones de movilidad sentada y caminata con acompañamiento.',
  ],
  [
    'embarazo',
    'Movimiento prenatal',
    'Embarazo',
    3822906,
    2,
    'pausa pasos',
    'Opciones suaves para revisar con tu equipo obstétrico antes de comenzar.',
  ],
].map(([id, title, category, n, weeks, ids, description], i) => {
  const sessions = ids.split(' ')
  return {
    id,
    title,
    category,
    image: img(n),
    weeks,
    sessions,
    description,
    published: true,
    premium: true,
    level: sessions.some((id) => workouts.find((w) => w.id === id).level === 'Intermedio')
      ? 'Intermedio'
      : 'Principiante',
    caution:
      i >= 11
        ? 'Consulta con un profesional de salud antes de iniciar. Revisa cada actividad con él y adapta la duración a tu situación.'
        : '',
    instructions:
      'Distribuye las sesiones en el orden indicado, dejando días de descanso. Repite la secuencia cada semana. Reduce la duración si lo necesitas y detente ante dolor o mareo.',
  }
})
const recipes = [
  [
    'frutos',
    'Bowl de frutos rojos',
    1099681,
    'Desayuno',
    8,
    'Alto contenido proteico,Recetas rápidas,Ganancia muscular',
    'Yogur cremoso, fruta fresca y el crujido de la granola.',
    '200 g de yogur griego natural\n½ taza de frutos rojos\n2 cucharadas de granola\n½ banana',
    'Lava y seca la fruta. Sirve el yogur en un bol y termina con la banana en rodajas, los frutos rojos y la granola.',
  ],
  [
    'pollo',
    'Ensalada de pollo y aguacate',
    2097090,
    'Almuerzo',
    20,
    'Alto contenido proteico,Alimentación equilibrada,Pérdida de grasa',
    'Una ensalada fresca y saciante para el mediodía.',
    '120 g de pollo cocido\n2 tazas de hojas verdes\n½ aguacate\nLimón y aceite de oliva',
    'Lava y seca las hojas. Corta el pollo y el aguacate en tiras. Mezcla con las hojas y aliña justo antes de servir.',
  ],
  [
    'crema',
    'Crema de calabaza',
    1437590,
    'Cena',
    30,
    'Recetas económicas,Alimentación equilibrada',
    'Una cena suave con jengibre y semillas tostadas.',
    '250 g de calabaza\n½ cebolla\n250 ml de caldo vegetal\nJengibre, aceite y semillas',
    'Sofríe la cebolla en aceite. Agrega la calabaza en cubos, el jengibre y el caldo. Cuece hasta ablandar, deja templar y tritura. Termina con semillas.',
  ],
  [
    'batido',
    'Batido de moras',
    434295,
    'Snack',
    5,
    'Recetas rápidas,Alimentación equilibrada',
    'Una merienda fría de tres ingredientes.',
    '½ taza de moras lavadas\n1 banana pequeña\n1 taza de leche o bebida de avena',
    'Pela y trocea la banana. Licúa la fruta y la bebida fría hasta conseguir una textura suave.',
  ],
  [
    'tostada',
    'Tostada de huevo y aguacate',
    566566,
    'Desayuno',
    12,
    'Recetas rápidas,Recetas económicas',
    'Un desayuno sencillo sobre pan integral.',
    '1 huevo\n1 rebanada de pan integral\n¼ de aguacate\nLimón',
    'Cuece el huevo hasta que esté firme. Tuesta el pan, agrega el aguacate con limón y termina con el huevo en rodajas.',
  ],
  [
    'pasta',
    'Pasta con espinacas',
    1279330,
    'Cena',
    25,
    'Ganancia muscular,Recetas económicas',
    'Pasta con verduras y un toque de aceite de oliva.',
    '80 g de pasta\n1 taza de espinacas\n½ taza de garbanzos cocidos\nAjo y aceite de oliva',
    'Cuece la pasta según el envase. Saltea las espinacas lavadas con ajo y aceite. Incorpora los garbanzos y la pasta escurrida. Mezcla y sirve.',
  ],
].map(([id, title, n, category, minutes, tags, description, ingredients, instructions], i) => ({
  id,
  title,
  image: img(n),
  category,
  minutes,
  tags: tags.split(','),
  description,
  ingredients,
  instructions,
  published: true,
  premium: i !== 0,
}))
export const seed = {
  workouts: workouts.map((w) => ({ ...w, featured: false })),
  programs: programs.map((p, i) => ({ ...p, featured: i < 3 })),
  recipes: recipes.map((r) => ({ ...r, featured: false })),
  articles: [
    {
      id: 'agua',
      featured: false,
      title: 'Hidratación y entrenamiento',
      image: img(1458671),
      category: 'Hidratación',
      description: 'Una botella a mano puede ayudarte a beber con regularidad.',
      instructions:
        'Bebe agua a lo largo del día y tenla a mano durante el entrenamiento. El calor, la intensidad y la duración cambian tus necesidades. Si tienes restricciones de líquidos, sigue las indicaciones de tu equipo médico.',
      premium: false,
      published: true,
    },
    {
      id: 'plato',
      featured: false,
      title: 'Un plato con variedad',
      image: img(1640777),
      category: 'Alimentación',
      description: 'Combina colores y texturas a lo largo de la semana.',
      instructions:
        'Prueba a combinar vegetales, una fuente de proteína y cereales integrales. Incluye grasas como el aceite de oliva. Para objetivos clínicos consulta con un profesional de nutrición.',
      premium: false,
      published: true,
    },
  ],
  plans: [
    {
      id: 'evolutivo',
      title: 'Evolutivo',
      description: 'Da tus primeros pasos y encuentra tu ritmo.',
      months: 2,
      price: 49,
      devices: 2,
      published: true,
    },
    {
      id: 'constante',
      title: 'Constante',
      description: 'Convierte tu entrenamiento en un hábito.',
      months: 6,
      price: 119,
      devices: 4,
      published: true,
    },
    {
      id: 'imparable',
      title: 'Imparable',
      description: 'Acceso de largo plazo con un solo pago.',
      months: 0,
      price: 500,
      devices: 7,
      published: true,
    },
  ],
  coupons: [],
  settings: {
    ...defaults,
    slideTwo: img(4753893),
    slideThree: img(3823039),
    modeHome: img(4056723),
    modeGym: img('allyson-gym'),
    modeOutdoor: img(3621183),
    planImage: img(3621184),
    headline: 'Tu evolución empieza hoy.',
    subtitle: 'Entrenamientos, nutrición y seguimiento en un solo lugar.',
    hero: img('allyson-portada'),
    portrait: img('allyson-filosofia'),
    accountImage: img('allyson-cuenta'),
    message: '',
    encouragement: 'No necesitas hacerlo perfecto. Necesitas continuar.',
    trainer: 'Allyson Ariza',
  },
}
export const resources = ['workouts', 'programs', 'recipes', 'articles']
function group(row) {
  return !row.published ? 2 : row.featured ? 0 : 1
}
function arrange(rows) {
  rows.sort((a, b) => group(a) - group(b))
}
export function upgradeResources(c) {
  let changed = false
  const legacy = !c.programs.some((p) => 'featured' in p)
  for (const type of resources) {
    if (!c[type].some((row) => row.featured === undefined)) continue
    arrange(c[type])
    c[type].forEach((row, index) => {
      row.featured ??= legacy && type === 'programs' && row.published && index < 3
    })
    changed = true
  }
  return changed
}
export function organize(c, type, input) {
  if (!resources.includes(type)) fail(404, 'Sección desconocida.')
  const { resource, version, change } = z
    .object({
      resource: id,
      version: z.int().positive(),
      change: z.enum(['up', 'down', 'feature', 'unfeature']),
    })
    .parse(input)
  if (version !== c.version) fail(409, 'El catálogo cambió. Actualiza la lista para continuar.')
  const rows = c[type]
  const i = rows.findIndex((r) => r.id === resource)
  const row = rows[i]
  if (!row?.published) fail(400, 'Publica el recurso antes de organizarlo.')
  if (change === 'up' || change === 'down') {
    const j = i + (change === 'up' ? -1 : 1)
    if (!rows[j] || group(row) !== group(rows[j]))
      fail(400, 'Solo puedes mover dentro del mismo grupo.')
    rows[i] = rows[j]
    rows[j] = row
  } else {
    row.featured = change === 'feature'
    arrange(rows)
  }
  return c
}
export const getCatalog = (db) => db.read('site', 'catalog')
export function publicCatalog(c, member = false) {
  const out = { settings: c.settings }
  for (const type of ['workouts', 'recipes', 'programs', 'articles', 'plans']) {
    out[type] = c[type]
      .filter((row) => row.published)
      .map(({ video, materials, blocks, instructions, ingredients, advice, sessions, ...row }) => ({
        ...row,
        ...(!row.premium && { instructions, ingredients }),
        ...(sessions && {
          sessionCount: sessions.length,
          ...((member || !row.premium) && { sessions }),
        }),
        ...(type === 'workouts' && { hasVideo: !!video }),
      }))
  }
  return out
}
export function save(c, type, body) {
  if (!Object.hasOwn(schemas, type)) fail(404, 'Sección desconocida.')
  const item = schemas[type].parse(body)
  if (type === 'workouts' && item.blocks) {
    const total = item.blocks.reduce(
      (sum, b) => sum + b.seconds * b.sets + b.rest * (b.sets - 1),
      0,
    )
    if (total !== item.minutes * 60)
      fail(400, 'La duración de los bloques debe coincidir con los minutos de la sesión.')
    if (item.blocks.reduce((sum, b) => sum + b.sets, 0) > 200)
      fail(400, 'Máximo de 200 series por sesión.')
  }
  if (type === 'settings') c.settings = item
  else {
    const rows = c[type],
      index = rows.findIndex((x) => x.id === item.id)
    if (type === 'plans' && rows[index]?.months !== item.months) fail(400, 'Duración inválida.')
    if (type === 'coupons' && rows.some((r) => r.id !== item.id && r.code === item.code))
      fail(400, 'Ese código ya existe.')
    if (index < 0) rows.unshift(item)
    else rows[index] = item
    if (resources.includes(type)) {
      if (!item.published) item.featured = false
      arrange(rows)
    }
  }
  for (const p of c.programs.filter((p) => p.published)) {
    if (
      /embarazo|tercera edad|obesidad|prenatal/i.test(p.category + ' ' + p.title) &&
      !p.caution.trim()
    )
      fail(400, 'Este programa necesita una advertencia de salud antes de publicarse.')
    if (!p.sessions.every((id) => c.workouts.some((w) => w.id === id && w.published)))
      fail(409, 'Revisa las sesiones de «' + p.title + '» antes de publicar el cambio.')
  }
  return c
}
