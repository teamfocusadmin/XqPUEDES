import { Count } from './motion'
import { Evolution, Personalize } from './evolution'
import { Routine } from './routine'
import React, { useState, useEffect, useRef } from 'react'
import {
  Activity,
  Flame,
  Clock3,
  Trophy,
  Sparkles,
  ArrowUp,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Pause,
  Play,
  RotateCcw,
  Check,
  Expand,
  Info,
} from 'lucide-react'
import {
  api,
  useApp,
  Gate,
  Title,
  Button,
  Link,
  Empty,
  date,
  two,
  useTask,
  zone,
  Modal,
  Field,
  Spinner,
} from './ui'
function ProgramProgress({ program: p, user }) {
  const start = user.enrollments?.find((e) => e.id === p.id)?.since || 0
  if (!p.sessions)
    return (
      <Link className="listrow" to={'/programas/' + p.id}>
        {p.title} · Ver programa
      </Link>
    )
  const total = p.sessions.length * p.weeks
  const log = user.work.filter((w) => w.at >= start)
  const count = p.sessions.reduce((sum, id, i) => {
    const occur = p.sessions.filter((v) => v === id).length
    const index = p.sessions.slice(0, i).filter((v) => v === id).length
    const n = log.filter((w) => w.workout === id).length
    return sum + Math.max(0, Math.min(p.weeks, Math.ceil((n - index) / occur)))
  }, 0)
  return (
    <Link className="listrow" to={'/programas/' + p.id}>
      <img alt="" src={p.image} />
      <div>
        {p.title}
        <small>
          {count === total
            ? 'Programa completado'
            : count + ' de ' + total + ' sesiones · ' + p.weeks + ' semanas'}
        </small>
        <progress aria-label={p.title} value={count} max={total} />
      </div>
      <ArrowRight />
    </Link>
  )
}
const awards = ['Primer paso', 'Evolutivo', 'Constante', 'Imparable']
const targets = [1, 5, 20, 50]

export function Progress() {
  const { user, catalog: c } = useApp()
  const [offset, move] = useState(0)
  const work = user?.work || []
  const now = new Date(),
    current = new Date(now.getFullYear(), now.getMonth() + offset, 1)
  const iso = (d) => d.toLocaleDateString('sv-SE')
  const days = new Set(work.map((w) => w.date))
  let streak = 0,
    d = new Date()
  if (!days.has(iso(d))) d.setDate(d.getDate() - 1)
  while (days.has(iso(d))) {
    streak++
    d.setDate(d.getDate() - 1)
  }
  const month = iso(current).slice(0, 7),
    thisMonth = work.filter((w) => w.date.startsWith(month))
  const programs =
    user?.programs.map((pid) => c.programs.find((p) => p.id === pid)).filter(Boolean) || []
  const total = work.reduce((v, w) => v + w.minutes, 0)
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(now)
    date.setDate(now.getDate() - 6 + i)
    const key = iso(date)
    const sessions = work.filter((w) => w.date === key)
    return {
      key,
      day: date.toLocaleDateString('es', { weekday: 'short' }),
      count: sessions.length,
      minutes: sessions.reduce((n, x) => n + x.minutes, 0),
    }
  })
  const [selected, choose] = useState(6)
  const peak = Math.max(1, ...week.map((d) => d.minutes))
  const day = week[selected]
  return (
    <div className="wrap page">
      <Title
        label="Mi progreso"
        title={user ? 'Hola, ' + user.name.split(' ')[0] : 'Mi progreso'}
        copy={
          days.has(iso(now))
            ? 'Hoy cumpliste. Tu evolución continúa.'
            : streak
              ? 'Ya llevas ' + streak + ' días. Sigue a tu ritmo.'
              : c.settings.encouragement
        }
      >
        {user && (
          <Button className="coral" arrow to="/entrenamientos">
            Entrenar hoy
          </Button>
        )}
      </Title>
      <Gate>
        <div className="scoreboard">
          <div className="totals">
            {[
              [Activity, work.length, 'Entrenamientos'],
              [Flame, streak, 'Días consecutivos'],
              [Clock3, total, 'Minutos entrenados'],
            ].map(([Icon, n, label]) => (
              <div className="total" key={label}>
                <Icon size={21} />
                <h2>
                  <Count value={n} />
                </h2>
                <p>{label}</p>
              </div>
            ))}
          </div>
          <div className="activity-chart">
            <div className="between">
              <span>Últimos 7 días</span>
              <small aria-live="polite">
                {day.minutes} min · {day.count} {day.count === 1 ? 'sesión' : 'sesiones'}
              </small>
            </div>
            <div className="week-bars">
              {week.map((d, i) => (
                <button
                  key={d.key}
                  onClick={() => choose(i)}
                  aria-pressed={i === selected}
                  aria-label={d.key + ' · ' + d.minutes + ' minutos'}
                >
                  <i
                    style={{
                      height: Math.max(4, (d.minutes / peak) * 100) + '%',
                      animationDelay: i * 52 + 'ms',
                    }}
                  />
                  <span>{d.day}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
        {user && (
          <>
            <Personalize />
            <Evolution />
          </>
        )}
        <div className="columns">
          <section className="panel stack">
            <div className="row between">
              <h3 className="capitalize">
                {current.toLocaleDateString('es', { month: 'long', year: 'numeric' })}
              </h3>
              <div className="row">
                <button aria-label="Mes anterior" onClick={() => move(offset - 1)}>
                  <ChevronLeft />
                </button>
                <button
                  disabled={!offset}
                  aria-label="Mes siguiente"
                  onClick={() => move(offset + 1)}
                >
                  <ChevronRight />
                </button>
              </div>
            </div>
            <div className="calendar">
              {'LMXJVSD'.split('').map((x) => (
                <small key={x}>{x}</small>
              ))}
              {Array.from({ length: (current.getDay() + 6) % 7 }, (_, i) => (
                <i key={i} />
              ))}
              {Array.from(
                { length: new Date(current.getFullYear(), current.getMonth() + 1, 0).getDate() },
                (_, i) => {
                  const t = month + '-' + two(i + 1)
                  return (
                    <span key={t} className={days.has(t) ? 'done' : iso(now) === t ? 'today' : ''}>
                      {i + 1}
                    </span>
                  )
                },
              )}
            </div>
            <small>
              {thisMonth.length} sesiones · {thisMonth.reduce((a, x) => a + x.minutes, 0)} min este
              mes
            </small>
          </section>
          <div className="stack">
            <section className="panel stack">
              <small className="tag">Mi objetivo</small>
              <h3>{user?.goal}</h3>
              <Link to="/cuenta" className="inline">
                Editar objetivo <ArrowRight size={16} />
              </Link>
            </section>
            <section className="panel stack">
              <h3>Programas activos</h3>
              {programs.length ? (
                programs.map((p) => <ProgramProgress key={p.id} program={p} user={user} />)
              ) : (
                <Empty to="/programas" text="Ver programas">
                  Elige tu primer programa.
                </Empty>
              )}
            </section>
          </div>
        </div>
        <div className="block">
          <h2>Mis logros</h2>
          <div className="badges">
            {awards.map((title, i) => {
              const goal = targets[i]
              return (
                <div className={'panel stack ' + (work.length >= goal ? 'won' : '')} key={title}>
                  <Trophy />
                  <h3>{title}</h3>
                  <small>
                    {Math.min(goal, work.length)} de {goal} sesiones
                  </small>
                </div>
              )
            })}
          </div>
        </div>
        <section className="block">
          <h2>Historial del mes</h2>
          {thisMonth.length ? (
            thisMonth.map((w) => (
              <div key={w.requestId} className="listrow">
                <Check />
                <div>
                  {w.title}
                  <small>{date(w.at)}</small>
                  {w.sets?.length > 0 && (
                    <small>
                      {w.sets.length} series · {w.sets.reduce((sum, x) => sum + x.reps, 0)}{' '}
                      repeticiones · hasta {Math.max(...w.sets.map((x) => x.kg))} kg
                    </small>
                  )}
                </div>
                {w.minutes} min
              </div>
            ))
          ) : (
            <Empty>Registra tu siguiente entrenamiento para verlo aquí.</Empty>
          )}
        </section>
      </Gate>
    </div>
  )
}
function Video({ item }) {
  const { user, notify } = useApp()
  const player = useRef(),
    frame = useRef()
  const [error, setError] = useState(''),
    [retry, inc] = useState(0)
  useEffect(() => {
    let closed = false,
      hls,
      timer
    const v = player.current
    const start = async () => {
      const { url } = await api('play/' + item.id)
      if (closed) return
      const at = v.currentTime,
        playing = !v.paused
      if (!v.canPlayType('application/vnd.apple.mpegurl')) {
        const { default: Hls } = await import('hls.js/light')
        if (closed) return
        if (!Hls.isSupported()) throw Error('Tu navegador no admite esta reproducción.')
        if (!hls) {
          hls = new Hls()
          hls.attachMedia(v)
          hls.on(Hls.Events.ERROR, (_, data) => {
            if (data.fatal) setError('No pudimos cargar el vídeo. Comprueba tu conexión.')
          })
        }
        hls.loadSource(url)
      } else v.src = url
      if (at) v.currentTime = at
      if (playing) v.play().catch(() => {})
      timer = setTimeout(() => start().catch(stop), 540000)
    }
    function stop(e) {
      if (!closed) {
        v.pause()
        setError(e.message)
      }
    }
    start().catch(stop)
    return () => {
      closed = true
      clearTimeout(timer)
      hls?.destroy()
      v.removeAttribute('src')
      v.load()
    }
  }, [retry, item.id])
  return (
    <div
      className="video"
      ref={frame}
      onContextMenu={(e) => {
        e.preventDefault()
        notify('Esta acción no está permitida porque este contenido es exclusivo para miembros.')
      }}
    >
      <video
        poster={item.image}
        ref={player}
        controls
        controlsList="nodownload nofullscreen noremoteplayback"
        disablePictureInPicture
        playsInline
      />
      <span className="watermark">
        #XqPUEDES · {user.email.slice(0, 3)}•• ·{' '}
        {user.sessions.find((s) => s.current)?.id.slice(0, 7)}
      </span>
      {error ? (
        <Button
          onClick={() => {
            setError('')
            inc(retry + 1)
          }}
        >
          {error} Reintentar
        </Button>
      ) : (
        document.fullscreenEnabled && (
          <button
            className="circle"
            aria-label="Pantalla completa"
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : frame.current.requestFullscreen()
            }
          >
            <Expand />
          </button>
        )
      )}
    </div>
  )
}
export function Session({ id }) {
  const { catalog, user, setUser, go, notify } = useApp()
  const w = catalog.workouts.find((x) => x.id === id)
  const [detail, set] = useState(null),
    [modal, show] = useState(false)
  const { run, busy, error } = useTask()
  const draft = user?.drafts?.find((d) => d.workout === id)
  const ticket = useRef(draft?.requestId || crypto.randomUUID())
  const routine = useRef(null)
  const access = w && (!w.premium || user?.active)
  useEffect(() => {
    if (access) run(async () => set(await api('content/workouts/' + id)))
  }, [id, access])
  if (!w)
    return (
      <Empty to="/entrenamientos" text="Ver entrenamientos">
        Sesión no disponible
      </Empty>
    )

  function finish(e) {
    e.preventDefault()
    const minutes = Number(e.target.minutes.value)
    run(async () => {
      const updated = await api('complete', {
        workout: id,
        minutes,
        requestId: ticket.current,
        zone: zone(),
        sets: routine.current?.logs || [],
      })
      const earned = awards[targets.indexOf(updated.work.length)]
      setUser(updated)
      go('/progreso')
      notify(
        earned && updated.work.length > user.work.length
          ? 'Hoy cumpliste. Insignia desbloqueada · ' + earned
          : '¡Hoy cumpliste! Sesión registrada.',
      )
    })
  }
  return (
    <div className="wrap page">
      <Link className="inline back" to={'/entrenamientos/' + id}>
        <ChevronLeft />
        Volver a la ficha
      </Link>
      {!access ? (
        <Gate premium />
      ) : (
        <>
          {error && !modal && <p role="alert">{error}</p>}
          {detail && (
            <>
              <Title
                label={w.place + ' · ' + w.minutes + ' min'}
                title={w.title}
                copy={w.equipment}
              />
              {w.hasVideo &&
                (user?.active ? (
                  <Video item={w} />
                ) : (
                  <p className="info">
                    El vídeo completo es exclusivo para miembros. Puedes seguir la rutina guiada
                    aquí.
                  </p>
                ))}
              <Routine
                key={id}
                ref={routine}
                item={w}
                detail={detail}
                saved={draft}
                requestId={ticket.current}
                complete={() => show(true)}
              />
              <div className="prose block">
                <h2>Tu sesión</h2>
                {detail.instructions.split('\n').map((s, i) => (
                  <p className="step" key={i}>
                    <span className="mono">{two(i + 1)}</span>
                    {s}
                  </p>
                ))}
                <p className="info">
                  <Info />
                  {detail.advice}
                </p>
                {user?.active ? (
                  <Button
                    onClick={() => {
                      routine.current?.pause()
                      show(true)
                    }}
                  >
                    <Check />
                    Registrar entrenamiento
                  </Button>
                ) : (
                  <Button to="/membresias">Ver membresías para guardar el progreso</Button>
                )}
              </div>
              {modal && (
                <Modal close={() => show(false)}>
                  <form className="stack" onSubmit={finish}>
                    <h2>Hoy cumpliste.</h2>
                    <p>Confirma cuánto tiempo entrenaste para guardarlo en tu progreso.</p>
                    <Field
                      label="Minutos entrenados"
                      name="minutes"
                      type="number"
                      required
                      min={1}
                      max={w.minutes}
                      defaultValue={w.minutes}
                    />
                    {error && <p role="alert">{error}</p>}
                    <Button className="coral" disabled={busy}>
                      Guardar en Mi progreso
                    </Button>
                  </form>
                </Modal>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}
export function Chat({ compact = false }) {
  const { user, config, catalog } = useApp()
  const [pending, send] = useState('')
  const [messages, set] = useState([]),
    [query, type] = useState(''),
    [consent, allow] = useState(false)
  const { busy, error, run } = useTask()
  const end = useRef()
  useEffect(() => {
    if ((messages.length || pending) && end.current) {
      const list = end.current.parentElement
      list.scrollTop = list.scrollHeight
    }
  }, [messages, pending])
  function ask(input) {
    if (!input.trim()) return
    run(async () => {
      type('')
      send(input)
      try {
        const reply = await api('chat', {
          input,
          consent,
          history: messages.slice(-4).map((m) => m.input),
        })
        set([...messages, { input, ...reply }])
      } catch (error) {
        type((current) => current || input)
        throw error
      } finally {
        send('')
      }
    })
  }
  return (
    <div className={compact ? 'chat mini-chat' : 'wrap page chat'}>
      {!compact && (
        <Title label="Chat IA" title="Tu asistente" copy="Entrenamiento, nutrición y motivación." />
      )}
      <Gate premium>
        <section className="panel stack">
          <div className="row between">
            <div className="inline">
              <Sparkles />
              {consent ? 'Asistente IA' : 'Guía local'}
            </div>
            <button
              disabled={busy}
              onClick={() => {
                set([])
                type('')
              }}
              aria-label="Borrar conversación"
            >
              <Trash2 size={18} />
            </button>
          </div>
          {config.ai ? (
            <label className="check">
              <input
                type="checkbox"
                disabled={busy}
                checked={consent}
                onChange={(e) => {
                  allow(e.target.checked)
                  set([])
                }}
              />
              Acepto compartir consultas, preferencias, equipo, programas y actividad reciente con
              OpenAI para personalizar las respuestas. <Link to="/privacidad">Privacidad</Link>
            </label>
          ) : (
            <small>
              Guía local basada en el catálogo. La conexión con IA aún no está habilitada.
            </small>
          )}
          <div className="conversation stack" role="log" aria-label="Mensajes">
            {!messages.length && !pending && (
              <h3>Hola, {user?.name.split(' ')[0]}. ¿Cómo te sientes hoy?</h3>
            )}
            {!messages.length && !pending && (
              <div className="chips">
                {[
                  'Tengo poco tiempo',
                  'Quiero entrenar en casa',
                  'Dame una receta rápida',
                  'Necesito motivación',
                ].map((s) => (
                  <button key={s} disabled={busy} onClick={() => ask(s)}>
                    {s}
                  </button>
                ))}
              </div>
            )}
            {messages.map((m, i) => (
              <React.Fragment key={i}>
                <p className="bubble mine">{m.input}</p>
                <div className="bubble">
                  <small>{m.mode}</small>
                  <p>{m.text}</p>
                  {m.id && (
                    <Link
                      className="inline"
                      to={(m.type === 'recipes' ? '/recetas/' : '/entrenamientos/') + m.id}
                    >
                      {catalog[m.type].find((x) => x.id === m.id)?.title}
                      <ArrowRight size={16} />
                    </Link>
                  )}
                </div>
              </React.Fragment>
            ))}
            {pending && <p className="bubble mine">{pending}</p>}
            {busy && (
              <span role="status" className="typing" aria-label="Preparando respuesta">
                <i />
                <i />
                <i />
              </span>
            )}
            <div ref={end} />
          </div>
          {error && <p role="alert">{error}</p>}
          <form
            className="composer"
            onSubmit={(e) => {
              e.preventDefault()
              ask(query)
            }}
          >
            <input
              placeholder="Escribe tu pregunta…"
              aria-label="Pregunta"
              maxLength={800}
              value={query}
              onChange={(e) => type(e.target.value)}
            />
            <button disabled={busy || !query.trim()} className="circle" aria-label="Enviar">
              <ArrowUp />
            </button>
          </form>
          <small>
            Orientación general. No sustituye una consulta profesional. Ante una urgencia, busca
            atención médica inmediata. Evita compartir información sensible.
          </small>
        </section>
      </Gate>
    </div>
  )
}
