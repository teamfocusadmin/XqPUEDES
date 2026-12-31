import { RevealGrid, scrollBehavior } from './motion'
import React, { useState, useEffect } from 'react'
import {
  Star,
  ArrowRight,
  ArrowUpRight,
  ArrowDown,
  ArrowLeft,
  House,
  Dumbbell,
  Sun,
  LockKeyhole,
  Clock3,
  ChartNoAxesColumn,
  Play,
  Search,
  Check,
  ChevronRight,
  ChevronLeft,
  CalendarDays,
  Flame,
  Info,
  Plus,
  Minus,
  Utensils,
} from 'lucide-react'
import {
  useApp,
  api,
  Link,
  Button,
  Title,
  Chips,
  Gate,
  Spinner,
  pathOf,
  two,
  Empty,
  useTask,
  Modal,
} from './ui'
const places = ['Casa', 'Gimnasio', 'Aire libre']
const modes = [
  ['En casa', House, 'modeHome'],
  ['En el gimnasio', Dumbbell, 'modeGym'],
  ['Al aire libre', Sun, 'modeOutdoor'],
]
const heading = {
  workouts: 'Entrenamientos',
  programs: 'Programas',
  recipes: 'Nutrición',
  articles: 'Nutrición',
}
const lists = {
  workouts: '/entrenamientos',
  programs: '/programas',
  recipes: '/nutricion',
  articles: '/nutricion',
}
function Hero() {
  const {
    catalog: { settings: s },
    user,
  } = useApp()
  const [idx, slide] = useState(0)
  const [film, watch] = useState(null)
  const [paused, pause] = useState(false)
  const touch = React.useRef(null)
  const clips = ['casa', 'gimnasio', 'exterior']
  const slides = [
    [s.hero, s.headline, s.subtitle],
    [s.slideTwo, 'La fuerza se construye.', 'Encuentra un programa que crezca contigo.'],
    [
      s.slideThree,
      'A tu ritmo, en tu espacio.',
      'Haz de cada momento una oportunidad para moverte.',
    ],
  ]
  const [, title, subtitle] = slides[idx]
  useEffect(() => {
    if (
      film !== null ||
      paused ||
      document.hidden ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return
    const timer = setTimeout(() => slide((current) => (current + 1) % slides.length), 4000)
    return () => clearTimeout(timer)
  }, [idx, film, paused])
  useEffect(() => {
    const resume = () => pause(document.hidden)
    document.addEventListener('visibilitychange', resume)
    return () => document.removeEventListener('visibilitychange', resume)
  }, [])
  return (
    <section
      className={'hero h' + idx}
      aria-label="Presentación"
      onTouchStart={(e) => {
        touch.current =
          e.touches.length === 1 && film === null && !e.target.closest('button,a,dialog')
            ? e.touches[0]
            : null
      }}
      onTouchEnd={(e) => {
        if (!touch.current) return
        const dx = e.changedTouches[0].clientX - touch.current.clientX
        const dy = e.changedTouches[0].clientY - touch.current.clientY
        touch.current = null
        if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.6)
          slide((idx + (dx < 0 ? 1 : 2)) % 3)
      }}
    >
      {slides.map(([url], i) => (
        <img
          key={i}
          className={'cover scene scene-' + i + (idx === i ? ' showing' : '')}
          src={url}
          fetchPriority={idx === i ? 'high' : 'low'}
          alt=""
        />
      ))}
      <div className="hero-copy" key={idx} aria-live="polite">
        <span className="eyebrow">
          <i aria-hidden="true" />
          Entrena con {s.trainer}
        </span>
        <h1>{title}</h1>
        <p>{subtitle}</p>
        <div className="row hero-buttons">
          <Button className="coral" to={user?.active ? '/entrenamientos' : '/membresias'} arrow>
            Comenzar mi evolución
          </Button>
          <Button className="glass" to="/programas">
            Ver programas
          </Button>
        </div>
      </div>
      <div className="hero-bottom wrap">
        <div className="row pages">
          <span>{two(idx + 1)}</span>
          <div>
            {slides.map((_, i) => (
              <button
                aria-pressed={i === idx}
                className={i === idx ? 'on' : ''}
                key={i}
                onClick={() => slide(i)}
                aria-label={'Ver portada ' + (i + 1)}
              />
            ))}
          </div>
          <span>03</span>
        </div>
        <button
          className="down"
          aria-label="Descubrir modalidades"
          onClick={() =>
            document.querySelector('#modalidades').scrollIntoView({ behavior: scrollBehavior() })
          }
        >
          <ArrowDown size={22} />
        </button>
        <button
          className="film-link"
          onClick={() => watch(0)}
          aria-label="Ver avance de las modalidades"
        >
          <span>
            <Play size={15} fill="currentColor" />
          </span>
          <b>Ver avance</b>
        </button>
        <div className="row hero-arrows">
          <button
            className="circle"
            aria-label="Portada anterior"
            onClick={() => slide((idx + 2) % 3)}
          >
            <ArrowLeft />
          </button>
          <button
            className="circle"
            aria-label="Portada siguiente"
            onClick={() => slide((idx + 1) % 3)}
          >
            <ArrowRight />
          </button>
        </div>
      </div>
      {film !== null && (
        <Modal close={() => watch(null)}>
          <div className="stack preview-reel">
            <small className="tag">Avance · {film + 1} / 3</small>
            <h2>Entrena a tu manera</h2>
            <video
              key={film}
              controls
              muted
              autoPlay
              playsInline
              src={'/avances/' + clips[film] + '.mp4'}
              onEnded={() => {
                if (film < 2) watch(film + 1)
              }}
            />
            <Chips
              options={places}
              value={places[film]}
              set={(v) => watch(places.indexOf(v))}
              label="Modalidades"
            />
            <Button to={'/entrenamientos?lugar=' + encodeURIComponent(places[film])} arrow>
              Ver entrenamientos
            </Button>
          </div>
        </Modal>
      )}
    </section>
  )
}
function FAQ({ title, children }) {
  return (
    <details>
      <summary>
        {title}
        <Plus />
        <Minus />
      </summary>
      <p>{children}</p>
    </details>
  )
}
export function Home() {
  const { catalog: c, user } = useApp()
  const featured = c.programs.filter((p) => p.featured).slice(0, 3)
  return (
    <>
      <Hero />
      <div className="wrap home">
        {c.settings.message && <p className="info">{c.settings.message}</p>}
        <section id="modalidades">
          <div className="section-heading">
            <h2>Entrena a tu manera</h2>
            <Link to="/entrenamientos" className="inline">
              Ver entrenamientos <ArrowUpRight size={19} />
            </Link>
          </div>
          <RevealGrid className="modes">
            {modes.map(([title, Icon, img], i) => (
              <Link
                to={'/entrenamientos?lugar=' + encodeURIComponent(places[i])}
                className="mode"
                key={title}
              >
                <img src={c.settings[img]} alt="" className="cover" />
                <div className="iconDisk">
                  <Icon size={23} />
                </div>
                <div className="row between">
                  <h3>{title}</h3>
                  <ArrowUpRight size={26} />
                </div>
              </Link>
            ))}
          </RevealGrid>
        </section>
        <section className="manifesto">
          <img src={c.settings.portrait} alt={c.settings.trainer} loading="lazy" />
          <small className="tag">La filosofía de {c.settings.trainer}</small>
          <h2>
            Tu transformación comienza cuando decides <em>volver a intentarlo.</em>
          </h2>
          <p>{c.settings.encouragement}</p>
        </section>
        {!!featured.length && (
          <section>
            <div className="section-heading">
              <h2>Programas destacados</h2>
              <Link className="inline" to="/programas">
                Ver todos <ArrowUpRight size={19} />
              </Link>
            </div>
            <Grid items={featured} type="programs" />
          </section>
        )}
        <section className="split-banner">
          <img className="cover" src={c.settings.planImage} loading="lazy" alt="" />
          <div>
            <small>MEMBRESÍAS</small>
            <h2>Un compromiso contigo.</h2>
            <p>
              Elige tu plan y accede a los entrenamientos, la guía de nutrición y el seguimiento de
              tu progreso.
            </p>
            <Button className="white" to={user?.active ? '/cuenta' : '/membresias'} arrow>
              {user?.active ? 'Mi cuenta' : 'Ver membresías'}
            </Button>
          </div>
        </section>
        <section className="faq">
          <h2>Preguntas frecuentes</h2>
          <FAQ title="¿Puedo empezar sin experiencia?">
            Sí. Filtra los entrenamientos por nivel principiante y elige el espacio que tengas
            disponible. Si tienes dudas sobre tu salud, consulta con un profesional antes de
            comenzar.
          </FAQ>
          <FAQ title="¿Necesito equipamiento?">
            Cada sesión indica los materiales que necesitas. Hay opciones con tu propio peso para
            entrenar en casa y al aire libre.
          </FAQ>
          <FAQ title="¿Cómo funcionan las membresías?">
            Evolutivo cubre dos meses y Constante seis. Ambos se renuevan manualmente. Imparable se
            adquiere mediante un pago único. Puedes revisar tus fechas y gestionar tus equipos en Mi
            cuenta.
          </FAQ>
          <FAQ title="¿Puedo entrenar desde el teléfono?">
            Sí. Inicia sesión en un navegador moderno y abre tu entrenamiento. Para ver los vídeos
            necesitas conexión a internet.
          </FAQ>
        </section>
      </div>
    </>
  )
}
export function Grid({ items, type }) {
  const { user } = useApp()
  if (!items.length) return <Empty>No hay resultados con estos filtros.</Empty>
  return (
    <RevealGrid>
      {items.map((item) => (
        <Link key={item.id} className="card" to={pathOf(type, item.id)}>
          <div className="card-img">
            <img src={item.image} className="cover" loading="lazy" alt="" />
            <span className="badge">{item.place || item.category}</span>
            {item.featured && (
              <span className="featured-mark">
                <Star size={13} fill="currentColor" /> Destacado
              </span>
            )}
            {item.premium && !user?.active && (
              <span className="lock" title="Para miembros">
                <LockKeyhole size={15} />
              </span>
            )}
          </div>
          <div className="row between">
            <h3>{item.title}</h3>
            <ArrowUpRight size={20} />
          </div>
          <div className="meta">
            {item.weeks ? (
              <>
                <CalendarDays />
                {item.weeks} semanas <b /> {item.sessionCount} sesiones por semana
              </>
            ) : item.minutes ? (
              <>
                <Clock3 />
                {item.minutes} min
              </>
            ) : (
              item.description
            )}
            {item.level && (
              <>
                <b />
                <ChartNoAxesColumn />
                {item.level}
              </>
            )}
            {item.tags && (
              <>
                <b />
                {item.tags[0]}
              </>
            )}
          </div>
        </Link>
      ))}
    </RevealGrid>
  )
}
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
export function Explore({ type }) {
  const { catalog: c } = useApp(),
    items = c[type],
    work = type === 'workouts',
    meal = type === 'recipes'
  const [duration, setTime] = useState(0)
  const [q, search] = useState(''),
    [filter, select] = useState(new URLSearchParams(location.search).get('lugar') || 'Todos'),
    [sub, set] = useState('Todos')
  const options = work ? places : [...new Set(items.map((w) => w.category))]
  const extras = meal
    ? [...new Set(items.flatMap((r) => r.tags))]
    : ['Principiante', 'Intermedio', 'Avanzado']
  const results = items.filter(
    (w) =>
      (!duration || w.minutes <= duration) &&
      (filter === 'Todos' || w.place === filter || w.category === filter) &&
      (sub === 'Todos' || w.level === sub || w.tags?.includes(sub)) &&
      norm([w.title, w.category, w.goal, w.level, w.tags, w.equipment].join(' ')).includes(norm(q)),
  )
  return (
    <div className="wrap page">
      <Title
        label={meal ? 'Alimenta tu evolución' : 'Encuentra tu ritmo'}
        title={heading[type]}
        copy={
          work
            ? 'Elige dónde entrenar y cuánto tiempo dedicarte.'
            : meal
              ? 'Recetas sencillas e ideas para comer con variedad.'
              : 'Elige un objetivo y sigue tu plan semana a semana.'
        }
      >
        <div className="search">
          <Search size={18} />
          <input
            type="search"
            value={q}
            onChange={(e) => search(e.target.value)}
            placeholder={'Buscar ' + (meal ? 'recetas' : heading[type].toLowerCase())}
            aria-label="Buscar"
          />
        </div>
      </Title>
      <div className="filters">
        {type === 'programs' ? (
          <select aria-label="Categoría" value={filter} onChange={(e) => select(e.target.value)}>
            <option value="Todos">Todas las categorías</option>
            {options.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        ) : (
          <Chips options={['Todos', ...options]} value={filter} set={select} />
        )}
        <select
          aria-label={meal ? 'Objetivo' : 'Nivel'}
          value={sub}
          onChange={(e) => set(e.target.value)}
        >
          <option value="Todos">{meal ? 'Todos los objetivos' : 'Todos los niveles'}</option>
          {extras.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
        {work && (
          <select
            aria-label="Tiempo disponible"
            value={duration}
            onChange={(e) => setTime(Number(e.target.value))}
          >
            <option value={0}>Cualquier duración</option>
            {[10, 15, 20, 30, 45, 60].map((n) => (
              <option value={n} key={n}>
                Hasta {n} min
              </option>
            ))}
          </select>
        )}
        <span className="count">
          {results.length} {results.length === 1 ? 'resultado' : 'resultados'}
        </span>
      </div>
      <Grid items={results} type={type} />
      {meal && (
        <section className="block">
          <h2>Hábitos y bienestar</h2>
          <Grid items={c.articles} type="articles" />
          <p className="fine">
            Estas ideas son generales. Si tienes alergias o necesidades clínicas, consulta con un
            profesional de nutrición.
          </p>
        </section>
      )}
    </div>
  )
}
export function Detail({ type, id }) {
  const { catalog: c, user, setUser, notify } = useApp()
  const { busy, error, run } = useTask()
  const item = c[type].find((x) => x.id === id),
    [detail, set] = useState(null)
  const [preview, show] = useState(false)
  const access = item && (!item.premium || user?.active)
  useEffect(() => {
    if (access) run(async () => set(await api('content/' + type + '/' + id)))
  }, [access])
  if (!item)
    return (
      <div className="wrap page">
        <Empty to={lists[type]} text="Volver">
          Contenido no disponible.
        </Empty>
      </div>
    )
  const joined = user?.programs.includes(id)
  const sessions =
    access && detail?.sessions?.map((s) => c.workouts.find((w) => w.id === s)).filter(Boolean)
  return (
    <div className="wrap page">
      <Link className="inline back" to={lists[type]}>
        <ChevronLeft size={17} />
        {heading[type]}
      </Link>
      <div className="detail">
        <div className="detail-img">
          <img className="cover" src={item.image} alt="" />
          {item.place && (
            <Button className="glass preview-play" onClick={() => show(true)}>
              <Play size={16} />
              Ver avance · {item.place}
            </Button>
          )}
        </div>
        {preview && (
          <Modal close={() => show(false)}>
            <div className="stack">
              <small className="tag">Avance · {item.place}</small>
              <video
                autoPlay
                muted
                controls
                playsInline
                src={
                  '/avances/' +
                  { Casa: 'casa', 'Aire libre': 'exterior', Gimnasio: 'gimnasio' }[item.place] +
                  '.mp4'
                }
              />
              <p>Conoce la modalidad de entrenamiento. El contenido de cada sesión puede variar.</p>
            </div>
          </Modal>
        )}
        <div>
          <small className="tag">{item.place || item.category}</small>
          <h1>{item.title}</h1>
          <p>{item.description}</p>
          <div className="stats">
            {item.minutes && (
              <span>
                <Clock3 />
                {item.minutes} min
              </span>
            )}
            {item.level && (
              <span>
                <ChartNoAxesColumn />
                {item.level}
              </span>
            )}
            {item.weeks && (
              <span>
                <CalendarDays />
                {item.weeks} semanas
              </span>
            )}
            {item.goal && (
              <span>
                <Dumbbell />
                {item.goal}
              </span>
            )}
            {item.calories && (
              <span>
                <Flame />
                {item.calories} kcal aprox.
              </span>
            )}
            {item.tags?.map((t) => (
              <span key={t}>
                <Utensils />
                {t}
              </span>
            ))}
          </div>
          {item.equipment && <p>1 sesión · {item.equipment}</p>}
          {item.caution && (
            <p className="info">
              <Info />
              {item.caution}
            </p>
          )}
          {!access ? (
            <Gate premium />
          ) : !detail && !error ? (
            <Spinner />
          ) : (
            <>
              {type === 'workouts' && (
                <Button className="coral" to={'/sesion/' + id}>
                  <Play size={17} />
                  Comenzar entrenamiento
                </Button>
              )}
              {sessions && !user?.active && (
                <Button to="/membresias" className="line">
                  Ver membresías para guardar el progreso
                </Button>
              )}
              {sessions && user?.active && (
                <Button
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      setUser(await api('programs/' + id, { join: !joined }))
                      notify(
                        joined
                          ? 'Programa retirado de Mi progreso'
                          : 'Programa añadido a Mi progreso',
                      )
                    })
                  }
                >
                  {joined ? (
                    <>
                      <Check />
                      Dejar programa
                    </>
                  ) : (
                    'Comenzar programa'
                  )}
                </Button>
              )}
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
      </div>
      {detail && access && (
        <div className="prose block">
          {detail.ingredients && (
            <>
              <h2>Ingredientes</h2>
              <p>{detail.ingredients}</p>
            </>
          )}
          <h2>
            {item.ingredients || detail.ingredients
              ? 'Preparación'
              : type === 'articles'
                ? 'Para tener en cuenta'
                : 'Cómo empezar'}
          </h2>
          <p>{detail.instructions}</p>
          {detail.advice && <p className="info">{detail.advice}</p>}
        </div>
      )}
      {sessions && (
        <section className="block">
          <h2>Tu semana de entrenamiento</h2>
          {sessions.map((w, i) => (
            <Link key={i} className="listrow" to={pathOf('workouts', w.id)}>
              <span className="mono">{two(i + 1)}</span>
              <img src={w.image} alt="" />
              <div>
                {w.title}
                <small>
                  {w.minutes} min · {w.place}
                  {w.premium && !user?.active && ' · Solo miembros'}
                </small>
              </div>
              <ChevronRight />
            </Link>
          ))}
        </section>
      )}
    </div>
  )
}
