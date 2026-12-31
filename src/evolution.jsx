import React, { useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  Camera,
  Trash2,
  LockKeyhole,
  CalendarDays,
  Check,
} from 'lucide-react'
import { api, useApp, useTask, Field, Button, Link, Modal, Chips, date, Empty } from './ui'
const days = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
const metrics = { kg: 'Peso', waist: 'Cintura', hip: 'Cadera', arm: 'Brazo' }
const number = (label, k, max = 650) => (
  <Field key={k} name={k} type="number" label={label} min={0.1} max={max} step="0.1" />
)
const numbers = (form, keys) =>
  Object.fromEntries(keys.filter((k) => form.get(k)).map((k) => [k, Number(form.get(k))]))
function Questionnaire({ close }) {
  const { user: u, setUser, notify } = useApp(),
    { busy, error, run } = useTask()
  const [consent, allow] = useState(!!u.private.consented)
  const p = u.plan
  function save(e) {
    e.preventDefault()
    const f = new FormData(e.target)
    run(async () => {
      const selected = f.getAll('days').map(Number)
      if (!selected.length) throw Error('Elige al menos un día.')
      setUser(
        await api('profile', {
          ...Object.fromEntries([...f].filter(([k]) => !['age', 'height', 'kg'].includes(k))),
          ...numbers(f, ['age', 'height', 'kg', 'monthly']),
          consent,
          days: selected,
        }),
      )
      notify('Tu semana está lista en Mi progreso')
      close()
    })
  }
  return (
    <form onSubmit={save} className="stack">
      <small className="tag">Tu punto de partida</small>
      <h2>Diseña tu semana</h2>
      <Field
        label="¿Qué quieres conseguir?"
        name="goal"
        defaultValue={u.goal}
        required
        maxLength={180}
      />
      <div className="pair">
        <Field
          label="Nivel"
          name="level"
          defaultValue={p?.level}
          options={['Principiante', 'Intermedio', 'Avanzado']}
        />
        <Field
          label="Lugar"
          name="place"
          defaultValue={u.place}
          options={['Casa', 'Gimnasio', 'Aire libre']}
        />
      </div>
      <Field
        label="Equipo disponible"
        name="gear"
        defaultValue={p?.gear}
        placeholder="Silla, banco, mancuernas…"
        maxLength={180}
      />
      <div>
        <b>Días disponibles</b>
        <div className="week picker">
          {days.map((d, i) => (
            <label key={d}>
              <input
                type="checkbox"
                value={i}
                name="days"
                defaultChecked={(p?.days || [0, 2, 4]).includes(i)}
              />
              <span>{d}</span>
            </label>
          ))}
        </div>
      </div>
      <Field
        label="Meta mensual de sesiones"
        name="monthly"
        type="number"
        min={1}
        max={31}
        defaultValue={p?.monthly || 12}
        required
      />
      <Field
        label="Preferencias de alimentación"
        name="preferences"
        maxLength={180}
        defaultValue={u.preferences}
        placeholder="Recetas rápidas, desayunos…"
      />
      <label className="check">
        <input
          type="checkbox"
          checked={consent}
          disabled={!!u.private.consented}
          onChange={(e) => allow(e.target.checked)}
        />
        Autorizo guardar mis datos físicos y fotos opcionales para seguir mi evolución. Puedo
        retirarlos desde Mi cuenta.
      </label>
      {consent && (
        <>
          <div className="pair">
            <Field
              label="Edad (años)"
              name="age"
              type="number"
              min="1"
              max="120"
              defaultValue={u.private.age}
            />
            <Field
              label="Altura (cm)"
              name="height"
              type="number"
              step="0.1"
              min="50"
              max="260"
              defaultValue={u.private.height}
            />
          </div>
          {number('Nuevo peso (kg)', 'kg')}
          <Field
            label="Limitaciones físicas (opcional)"
            name="limits"
            maxLength={180}
            defaultValue={u.private.limits}
          />
          <small>
            Con limitaciones, consulta tu rutina con un profesional. Las medidas, fotos y
            limitaciones quedan fuera de la IA.
          </small>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <Button className="coral" disabled={busy}>
        Guardar mi plan
      </Button>
    </form>
  )
}
export function Personalize({
  account = false,
  cursor = new Date(),
  pick = (cursor.getDay() + 6) % 7,
  choose,
  swipe,
  jump,
}) {
  const { user: u, catalog } = useApp()
  const [open, show] = useState(false)
  const p = u.plan
  const monday = new Date(cursor)
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
  const dates = days.map((_, i) => {
    const d = new Date(monday)
    d.setDate(d.getDate() + i)
    return d.toLocaleDateString('sv-SE')
  })
  const today = new Date().toLocaleDateString('sv-SE')
  const month = u.work.filter((w) => w.date.startsWith(dates[pick].slice(0, 7))).length
  const week = u.work.filter((w) => dates.includes(w.date))
  const options = catalog.workouts.filter(
    (w) => w.place === u.place && (p?.level !== 'Principiante' || w.level === 'Principiante'),
  )
  const score = (w) =>
    Number(w.level === p?.level) +
    Number(
      p?.gear
        .toLowerCase()
        .split(/[, ]+/)
        .some((t) => t.length > 3 && w.equipment.toLowerCase().includes(t)),
    )
  const suggested = options.sort((a, b) => score(b) - score(a))[
    p?.days.indexOf(pick) % options.length
  ]
  return (
    <section className="panel stack personal">
      <div className="row between">
        <div>
          <small className="tag">{p ? 'Plan personal' : 'Primeros pasos'}</small>
          <h3>
            {p
              ? account
                ? p.days.length + ' días por semana'
                : 'Tu semana'
              : 'Personaliza tu entrenamiento'}
          </h3>
        </div>
        <Button className={p ? 'line' : 'coral'} onClick={() => show(true)}>
          {p ? 'Editar plan' : 'Comenzar cuestionario'}
        </Button>
      </div>
      {account && p && (
        <Link className="inline" to="/progreso">
          Ver calendario y evolución <ArrowUpRight size={16} />
        </Link>
      )}
      {!account && p && (
        <>
          <div className="between week-nav">
            <button aria-label="Retroceder una semana" onClick={() => jump(-1)}>
              <ChevronLeft size={18} />
            </button>
            <b>
              {cursor.toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' })}
            </b>
            <button aria-label="Avanzar una semana" onClick={() => jump(1)}>
              <ChevronRight size={18} />
            </button>
          </div>
          <div className="week" {...swipe}>
            {days.map((d, i) => (
              <button
                key={d}
                aria-pressed={i === pick}
                className={p.days.includes(i) ? 'scheduled' : ''}
                onClick={() => choose(i)}
              >
                <small>{d}</small>
                <b>{Number(dates[i].slice(-2))}</b>
                {week.some((w) => w.date === dates[i]) ? <Check size={16} /> : <i />}
              </button>
            ))}
          </div>
          {week.some((w) => w.date === dates[pick]) ? (
            week
              .filter((w) => w.date === dates[pick])
              .map((w) => (
                <p key={w.requestId}>
                  Completado · {w.title} · {w.minutes} min
                </p>
              ))
          ) : dates[pick] < today ? (
            <p>Sin sesiones registradas</p>
          ) : u.private.limits ? (
            <p className="info">
              Antes de elegir una rutina, revisa tus limitaciones con un profesional de salud.
            </p>
          ) : suggested ? (
            <Link to={'/entrenamientos/' + suggested.id} className="listrow">
              <img src={suggested.image} alt="" />
              <div>
                {suggested.title}
                <small>
                  {suggested.equipment} · {suggested.minutes} min · {suggested.level}
                </small>
              </div>
              <ArrowUpRight />
            </Link>
          ) : (
            <p>
              {p.days.includes(pick)
                ? 'Sin sesiones compatibles. Revisa tu plan.'
                : 'Día de descanso'}
            </p>
          )}
          <div className="pair">
            {[
              [week.length, p.days.length, 'Semana'],
              [month, p.monthly, 'Mes'],
            ].map(([n, max, t]) => (
              <div key={t}>
                <small>
                  {t} · {n} de {max} sesiones
                </small>
                <progress aria-label={t} max={max} value={n} />
              </div>
            ))}
          </div>
        </>
      )}
      {u.drafts.map((d) => {
        const w = catalog.workouts.find((w) => w.id === d.workout)
        return (
          w && (
            <Link className="inline" key={d.workout} to={'/sesion/' + d.workout}>
              Retomar {w.title} · bloque {d.index + 1} <ArrowUpRight size={16} />
            </Link>
          )
        )
      })}
      {open && (
        <Modal close={() => show(false)}>
          <Questionnaire close={() => show(false)} />
        </Modal>
      )}
    </section>
  )
}
export function Evolution() {
  const { user, setUser } = useApp()
  const { run, busy, error } = useTask()
  const [metric, select] = useState('kg'),
    [add, show] = useState(false),
    [pair, compare] = useState([])
  const h = user.private
  if (!h.consented)
    return (
      <p className="info personal">
        <LockKeyhole />
        Para llevar un registro opcional de medidas y fotos, activa el consentimiento en tu plan
        personal.
      </p>
    )
  const samples = h.measurements
    .filter((x) => x[metric])
    .slice(0, 12)
    .reverse()
  const values = samples.map((x) => x[metric])
  const unit = metric === 'kg' ? 'kg' : 'cm'
  const min = Math.min(...values),
    max = Math.max(...values)
  function remove(id) {
    if (confirm('¿Eliminar este registro definitivamente?'))
      run(async () => setUser(await api('private/' + id, null, 'DELETE')))
  }
  const points = values.map((v, i) => [
    values.length === 1 ? 200 : 15 + (i * 370) / (values.length - 1),
    max === min ? 56 : 100 - (84 * (v - min)) / (max - min),
  ])
  return (
    <section className="columns personal">
      <div className="panel stack">
        <div className="row between">
          <h3>Evolución física</h3>
          <button className="text-link" onClick={() => show(true)}>
            Añadir medida
          </button>
        </div>
        <Chips
          options={Object.values(metrics)}
          value={metrics[metric]}
          set={(v) => select(Object.keys(metrics).find((k) => metrics[k] === v))}
        />
        {!values.length ? (
          <Empty>Aún no tienes registros para esta medida.</Empty>
        ) : (
          <>
            <div className="row between">
              <h2>
                {values.at(-1)} {unit}
              </h2>
              <small>
                {(values.at(-1) - values[0]).toFixed(1)} {unit} desde el inicio del gráfico
              </small>
            </div>
            <svg
              viewBox="0 0 400 120"
              className="trend"
              role="img"
              aria-label={metrics[metric] + ' en ' + unit + ': ' + values.join(', ')}
            >
              {[16, 58, 100].map((y) => (
                <path d={'M0 ' + y + 'H400'} key={y} stroke="#e4e4e7" />
              ))}
              <polyline
                points={points.map((p) => p.join(',')).join(' ')}
                stroke="#fc5f2b"
                fill="none"
                strokeWidth="3"
              />
              {points.map(([x, y], i) => (
                <circle key={i} cx={x} cy={y} r="5" fill="#fc5f2b">
                  <title>
                    {date(samples[i].at)} · {values[i]} {unit}
                  </title>
                </circle>
              ))}
            </svg>
            <div className="row between">
              <small>{date(samples[0].at)}</small>
              <small>{date(samples.at(-1).at)}</small>
            </div>
          </>
        )}
        <details>
          <summary>Historial de medidas</summary>
          {h.measurements.map((m) => (
            <div className="listrow" key={m.id}>
              <div>
                {date(m.at)}
                <small>
                  {Object.entries(metrics)
                    .filter(([k]) => m[k])
                    .map(([k, n]) => n + ' ' + m[k] + (k === 'kg' ? ' kg' : ' cm'))
                    .join(' · ')}
                </small>
              </div>
              <button aria-label="Eliminar medición completa" onClick={() => remove(m.id)}>
                <Trash2 size={17} />
              </button>
            </div>
          ))}
        </details>
      </div>
      <div className="panel stack">
        <div className="row between">
          <h3>Fotos privadas</h3>
          <LockKeyhole size={20} />
        </div>
        <small>
          Guarda hasta ocho fotos y elige dos fechas para compararlas. Solo tú puedes verlas desde
          tu cuenta.
        </small>
        {h.photos.some((p) => p.example) && (
          <small>Demo · Fotos de catálogo para probar la comparación.</small>
        )}
        {h.photos.length ? (
          <div className="pair">
            {[0, 1].slice(0, h.photos.length).map((i) => {
              const photo =
                h.photos.find((p) => p.id === pair[i]) || h.photos[i ? 0 : h.photos.length - 1]
              return (
                <div className="stack" key={i}>
                  <img
                    className="compare"
                    alt={'Registro ' + date(photo.at)}
                    src={'/api/progress-photo/' + photo.id}
                  />
                  <select
                    aria-label={'Foto ' + (i + 1)}
                    value={photo.id}
                    onChange={(e) => {
                      const a = [...pair]
                      a[i] = e.target.value
                      compare(a)
                    }}
                  >
                    {h.photos.map((p, j) => (
                      <option key={p.id} value={p.id}>
                        {date(p.at)} · {h.photos.length - j}
                      </option>
                    ))}
                  </select>
                  <button onClick={() => remove(photo.id)}>Eliminar foto</button>
                </div>
              )
            })}
          </div>
        ) : (
          <Empty>Tu comparativa aparecerá aquí.</Empty>
        )}
        <label className="btn line upload">
          <Camera />
          Añadir foto
          <input
            disabled={busy}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const f = e.target.files[0]
              if (f) run(async () => setUser(await api('progress-photo', f)))
            }}
          />
        </label>
        {error && !add && <p role="alert">{error}</p>}
      </div>
      {add && (
        <Modal close={() => show(false)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              const data = numbers(new FormData(e.target), Object.keys(metrics))
              run(async () => {
                if (!Object.keys(data).length) throw Error('Introduce una medida.')
                setUser(await api('measurements', data))
                select(Object.keys(data)[0])
                show(false)
              })
            }}
          >
            <h2>Nueva medición</h2>
            {Object.entries(metrics).map(([k, n]) =>
              number(n + (k === 'kg' ? ' (kg)' : ' (cm)'), k),
            )}
            {error && <p role="alert">{error}</p>}
            <Button disabled={busy}>Guardar medición</Button>
          </form>
        </Modal>
      )}
    </section>
  )
}
export function Privacy() {
  const { user, setUser, go } = useApp(),
    { busy, error, run } = useTask()
  const [open, show] = useState(false)
  return (
    <section className="panel stack block">
      <h3>Privacidad</h3>
      {user.private.consented && (
        <button
          className="text-link"
          onClick={() => {
            if (confirm('¿Retirar el consentimiento y borrar las fotos y todos los datos físicos?'))
              run(async () => setUser(await api('private/all', null, 'DELETE')))
          }}
        >
          Retirar consentimiento y borrar datos físicos
        </button>
      )}
      <Link to="/privacidad">Consultar el uso de mis datos ↗</Link>
      {!user.admin && !user.editor && (
        <button className="text-link" onClick={() => show(true)}>
          Eliminar mi cuenta
        </button>
      )}
      {!open && error && <p role="alert">{error}</p>}
      {open && (
        <Modal close={() => show(false)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              const password = e.target.password.value
              run(async () => {
                await api('delete-account', { password })
                setUser(null)
                go('/')
              })
            }}
          >
            <h2>Eliminar cuenta</h2>
            <p>
              Perderás el acceso y los registros de forma permanente. Se conserva la facturación y
              un identificador que impide volver a registrar el mismo correo. No se genera una
              devolución automática.
            </p>
            <Field label="Confirma tu contraseña" name="password" type="password" required />
            <label className="check">
              <input required type="checkbox" />
              Entiendo que es irreversible.
            </label>
            {error && <p role="alert">{error}</p>}
            <Button disabled={busy}>Eliminar definitivamente</Button>
          </form>
        </Modal>
      )}
    </section>
  )
}
