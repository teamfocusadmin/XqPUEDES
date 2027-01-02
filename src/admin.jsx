import { MaterialEditor } from './materials'
import { Plans, Dossier, waiting, paymentLabel } from './subscriptions'
import { Studio } from './studio'
import { Resources, Publication } from './resources'
import './admin.css'
import { Reports, Refund } from './reports'
import React, { useEffect, useState } from 'react'
import { Plus, Pencil, Upload, Search } from 'lucide-react'
import {
  api,
  types,
  useApp,
  Title,
  Button,
  Chips,
  Field,
  Modal,
  Spinner,
  Empty,
  useTask,
  usd,
  date,
} from './ui'
const menu = {
  reports: 'Resumen',
  studio: 'Contenido',
  audit: 'Actividad',
  users: 'Usuarios',
  payments: 'Pagos',
  contact: 'Pagos y soporte',
  plans: 'Membresías',
  coupons: 'Promociones',
  workouts: 'Entrenamientos',
  programs: 'Programas',
  recipes: 'Recetas',
  articles: 'Artículos',
  settings: 'Inicio y mensajes',
}
const actions = {
  trial: 'Creación de cuenta de prueba',
  studio: 'Publicación de páginas',
  approve: 'Aprobación de pago',
  reject: 'Rechazo de activación',
  change: 'Cambio de plan',
  cancel: 'Finalizó una membresía',
  extend: 'Ampliación de membresía',
  editor: 'Acceso de edición',
  member: 'Retirada de edición',
  refund: 'Solicitud de devolución',
  content: 'Edición de contenido',
  order: 'Orden y destacados',
  image: 'Carga de imagen',
  video: 'Carga de vídeo',
  disable: 'Suspensión de cuenta',
  enable: 'Activación de cuenta',
  logout: 'Cierre de sesiones',
  invite: 'Invitación',
}
const labels = {
  title: 'Título',
  description: 'Descripción',
  instructions: 'Contenido e instrucciones',
  level: 'Nivel',
  goal: 'Objetivo',
  category: 'Categoría',
  minutes: 'Duración en minutos',
  equipment: 'Equipamiento',
  place: 'Modalidad',
  calories: 'Calorías aproximadas (opcional)',
  advice: 'Recomendaciones',
  weeks: 'Semanas',
  caution: 'Aviso de salud',
  ingredients: 'Ingredientes',
  tags: 'Filtros separados por comas',
  published: 'Publicado',
  premium: 'Exclusivo para miembros',
  price: 'Precio en USD',
  devices: 'Máximo de equipos',
  code: 'Código',
  percent: 'Descuento (%)',
  until: 'Último día (UTC)',
  trainer: 'Entrenadora',
  headline: 'Titular de inicio',
  subtitle: 'Subtítulo',
  message: 'Mensaje del sistema',
  encouragement: 'Frase motivacional',
}
const images = {
  hero: 'Portada',
  slideTwo: 'Segunda portada',
  slideThree: 'Tercera portada',
  modeHome: 'En casa',
  modeGym: 'En gimnasio',
  modeOutdoor: 'Al aire libre',
  planImage: 'Membresías',
  portrait: 'Filosofía',
  accountImage: 'Acceso a la cuenta',
  image: 'Imagen de la ficha',
}
const options = {
  place: ['Casa', 'Gimnasio', 'Aire libre'],
  level: ['Principiante', 'Intermedio', 'Avanzado'],
}
const base = {
  title: '',
  description: '',
  instructions: '',
  image: '/img/portada.webp',
  premium: true,
  published: false,
}
const empty = {
  coupons: { code: '', percent: 10, until: '', published: false },
  workouts: {
    ...base,
    place: 'Casa',
    level: 'Principiante',
    goal: '',
    equipment: '',
    minutes: 20,
    advice: '',
    calories: '',
    video: '',
  },
  recipes: { ...base, category: 'Desayuno', ingredients: '', minutes: 15, tags: [] },
  articles: { ...base, category: '' },
  programs: { ...base, category: '', level: 'Principiante', weeks: 4, caution: '', sessions: [] },
}
function BlockEditor({ draft, update }) {
  const blocks = draft.blocks || []
  const total = blocks.reduce((n, b) => n + b.seconds * b.sets + (b.sets - 1) * b.rest, 0)
  const diff = draft.minutes * 60 - total
  function change(i, k, v) {
    update(
      'blocks',
      blocks.map((b, j) => (i === j ? { ...b, [k]: v } : b)),
    )
  }
  function move(i, step) {
    const list = blocks.slice()
    list.splice(i + step, 0, ...list.splice(i, 1))
    update('blocks', list)
  }
  return (
    <details className="block-editor">
      <summary>Rutina guiada · {blocks.length ? blocks.length + ' bloques' : 'Automática'}</summary>
      <div className="stack">
        {blocks.length ? (
          <small>
            La duración incluye el descanso entre series. Revisa las instrucciones si cambias un
            ejercicio.
          </small>
        ) : (
          <small>
            Sin bloques propios, el temporizador reparte el tiempo entre las líneas de instrucciones
            o usa la rutina original del catálogo.
          </small>
        )}
        {blocks.map((b, i) => (
          <div key={i} className="panel stack">
            <div className="row between">
              <b>Bloque {i + 1}</b>
              <div className="row">
                {i > 0 && (
                  <button type="button" onClick={() => move(i, -1)}>
                    Subir
                  </button>
                )}
                {i < blocks.length - 1 && (
                  <button type="button" onClick={() => move(i, 1)}>
                    Bajar
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    update(
                      'blocks',
                      blocks.length === 1 ? undefined : blocks.filter((_, j) => j !== i),
                    )
                  }
                >
                  Quitar
                </button>
              </div>
            </div>
            <Field
              label="Ejercicio"
              required
              maxLength={180}
              value={b.title}
              onChange={(e) => change(i, 'title', e.target.value)}
            />
            <div className="pair">
              {[
                ['sets', 'Series', 1, 20],
                ['seconds', 'Segundos por serie', 1, 7200],
                ['rest', 'Descanso (s)', 0, 7200],
                ['reps', 'Repeticiones', 0, 500],
              ].map(([key, label, min, max]) => (
                <Field
                  key={key}
                  label={label}
                  required
                  type="number"
                  min={min}
                  max={max}
                  value={b[key]}
                  onChange={(e) =>
                    change(i, key, e.target.value === '' ? '' : Number(e.target.value))
                  }
                />
              ))}
            </div>
            <Field
              label="Alternativa sin equipo (opcional)"
              maxLength={180}
              value={b.alt}
              onChange={(e) => change(i, 'alt', e.target.value)}
            />
          </div>
        ))}
        {blocks.length < 99 && (
          <Button
            type="button"
            className="line"
            onClick={() =>
              update('blocks', [
                ...blocks,
                {
                  title: '',
                  sets: 1,
                  seconds: Math.max(1, Math.min(diff || 60, 7200)),
                  rest: 0,
                  reps: 0,
                  alt: '',
                },
              ])
            }
          >
            <Plus size={16} />
            Añadir bloque
          </Button>
        )}
        {!!blocks.length && (
          <div className="stack">
            <b>
              {Math.floor(total / 60)} min {total % 60} s de {draft.minutes} min
            </b>
            {!!diff && (
              <small>
                {diff > 0 ? 'Faltan' : 'Sobran'} {Math.abs(diff)} segundos. Ajusta la duración o los
                bloques.
              </small>
            )}
            {!!diff && total > 0 && total <= 7200 && total % 60 === 0 && (
              <Button type="button" className="line" onClick={() => update('minutes', total / 60)}>
                Usar duración de {total / 60} min
              </Button>
            )}
          </div>
        )}
      </div>
    </details>
  )
}

function Editor({ type, item, site, done }) {
  const [draft, set] = useState(() => ({
    ...item,
    id: item.id || crypto.randomUUID(),
    ...(item.tags && { tags: item.tags.join(', ') }),
  }))
  const { busy, run, error } = useTask()
  const update = (k, v) => set((d) => ({ ...d, [k]: v }))
  function save(e) {
    e.preventDefault()
    run(async () => {
      const data = { ...draft, version: site.version }
      if (type === 'recipes')
        data.tags = data.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      await api('admin/content/' + type, data, 'PUT')
      await done()
    })
  }
  async function upload(file, k) {
    if (k !== 'video') return update(k, (await api('admin/image', file)).image)
    if (file.size > 200000000)
      throw Error(
        'Para archivos de más de 200 MB usa la carga reanudable de Stream y pega el ID del vídeo privado.',
      )
    const { uploadURL, uid } = await api('admin/video', {})
    const body = new FormData()
    body.append('file', file)
    const r = await fetch(uploadURL, { method: 'POST', body })
    if (!r.ok) throw Error('No se pudo subir el vídeo.')
    update(k, uid)
  }
  return (
    <form className="stack" onSubmit={save}>
      <h2>{menu[type]}</h2>
      {types[type] && <Publication type={type} draft={draft} set={set} site={site} />}
      {Object.keys(item).map((k) => {
        if (types[type] && ['premium', 'published', 'featured'].includes(k)) return null
        if (k === 'sessions')
          return (
            <div key={k} className="stack">
              <b>Sesiones de la semana</b>
              {draft.sessions.map((id, i) => (
                <div key={i} className="session-line">
                  <span>
                    {i + 1}. {site.workouts.find((w) => w.id === id)?.title}
                  </span>
                  {[-1, 1].map((step) => (
                    <button
                      key={step}
                      type="button"
                      disabled={!draft.sessions[i + step]}
                      aria-label={(step === -1 ? 'Subir' : 'Bajar') + ' sesión ' + (i + 1)}
                      onClick={() => {
                        const sessions = draft.sessions.slice()
                        sessions.splice(i + step, 0, ...sessions.splice(i, 1))
                        update(k, sessions)
                      }}
                    >
                      {step === -1 ? '↑' : '↓'}
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-label={'Quitar sesión ' + (i + 1)}
                    onClick={() =>
                      update(
                        k,
                        draft.sessions.filter((_, j) => j !== i),
                      )
                    }
                  >
                    ×
                  </button>
                </div>
              ))}
              <select
                value=""
                aria-label="Añadir entrenamiento"
                onChange={(e) => update(k, [...draft.sessions, e.target.value])}
              >
                <option value="" disabled>
                  Añadir entrenamiento
                </option>
                {site.workouts
                  .filter((w) => w.published)
                  .map((w) => (
                    <option value={w.id} key={w.id}>
                      {w.title}
                    </option>
                  ))}
              </select>
            </div>
          )
        if (images[k] || k === 'video')
          return (
            <div key={k} className="stack">
              <b>{images[k]}</b>
              {k === 'video' && (
                <small>
                  Sube un archivo de hasta 200 MB o pega el ID privado de Cloudflare Stream. La
                  carga requiere conectar el servicio. Guarda la ficha al terminar.
                </small>
              )}
              {k !== 'video' ? (
                <img className="preview" src={draft[k]} alt="Vista previa" />
              ) : (
                <Field
                  label="ID de vídeo privado en Cloudflare Stream"
                  value={draft[k]}
                  onChange={(e) => update(k, e.target.value)}
                  placeholder="Opcional · 32 caracteres"
                />
              )}
              <label className="btn line upload">
                <Upload size={17} />
                Subir {k === 'video' ? 'vídeo' : 'imagen'}
                <input
                  disabled={busy}
                  type="file"
                  accept={k === 'video' ? 'video/*' : 'image/jpeg,image/png,image/webp'}
                  onChange={(e) => {
                    const f = e.target.files[0]
                    if (f) run(() => upload(f, k))
                  }}
                />
              </label>
            </div>
          )
        if (!labels[k]) return null
        if (typeof item[k] === 'boolean')
          return (
            <label key={k} className="check">
              <input
                type="checkbox"
                checked={draft[k]}
                onChange={(e) => update(k, e.target.checked)}
              />
              {labels[k]}
            </label>
          )
        const numeric = typeof item[k] === 'number'
        return (
          <Field
            key={k}
            label={labels[k]}
            type={numeric ? 'number' : k === 'until' ? 'date' : 'text'}
            area={['instructions', 'description', 'advice', 'ingredients'].includes(k)}
            options={options[k]}
            value={draft[k]}
            min={numeric ? 1 : undefined}
            step={k === 'price' ? '.01' : undefined}
            required={!['calories', 'message', 'caution', 'subtitle'].includes(k)}
            onChange={(e) => update(k, numeric ? Number(e.target.value) : e.target.value)}
          />
        )
      })}
      {['workouts', 'programs'].includes(type) && (
        <MaterialEditor items={draft.materials} update={update} busy={busy} run={run} />
      )}
      {type === 'workouts' && <BlockEditor draft={draft} update={update} />}
      {error && <p role="alert">{error}</p>}
      <Button disabled={busy} className="coral">
        {busy ? 'Procesando…' : 'Guardar cambios'}
      </Button>
    </form>
  )
}
function Trial({ reload }) {
  const { run, busy, error } = useTask()
  const [value, set] = useState(null)
  return (
    <>
      <Button
        disabled={busy}
        onClick={() =>
          run(async () => {
            set(await api('admin/trial', {}))
            await reload()
          })
        }
      >
        Crear cuenta de prueba
      </Button>
      {error && <p role="alert">{error}</p>}
      {value && (
        <Modal close={() => set(null)}>
          <div className="stack">
            <h3>Acceso de prueba</h3>
            <p>
              Guarda estos datos ahora. Abre una ventana privada, entra en Mi cuenta y elige una
              membresía para simular el pago.
            </p>
            <Field
              label="Correo de prueba"
              value={value.email}
              readOnly
              onFocus={(e) => e.target.select()}
            />
            <Field
              label="Contraseña temporal"
              value={value.password}
              readOnly
              onFocus={(e) => e.target.select()}
            />
            <small>
              La contraseña solo se muestra una vez. Esta cuenta no realiza cobros reales.
            </small>
          </div>
        </Modal>
      )}
    </>
  )
}
function Manage({ user, done, data, showPayment }) {
  const { run, busy, error } = useTask()
  if (!user.uid)
    return (
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          const data = Object.fromEntries(new FormData(e.target))
          run(async () => {
            await api('admin/invite', data)
            await done()
          })
        }}
      >
        <h2>Invitar a la plataforma</h2>
        <Field label="Nombre" name="name" required />
        <Field label="Correo" type="email" name="email" required />
        {error && <p role="alert">{error}</p>}
        <Button disabled={busy}>Enviar invitación</Button>
      </form>
    )
  return (
    <div className="stack">
      <h2>{user.name}</h2>
      <p>
        {user.email} · {user.verified ? 'Verificado' : 'Por verificar'} · {user.sessions} sesiones
      </p>
      <h3>{user.membership?.title || 'Sin membresía'}</h3>
      {user.membership && (
        <p>
          {date(user.membership.start)} — {date(user.membership.end)}
        </p>
      )}
      <Dossier user={user} done={done} data={data} showPayment={showPayment} />
      {!user.admin &&
        [
          [
            user.disabled ? 'enable' : 'disable',
            user.disabled ? 'Habilitar cuenta' : 'Suspender cuenta',
          ],
          ['logout', 'Cerrar todas las sesiones'],
          [
            user.editor ? 'member' : 'editor',
            user.editor ? 'Quitar permisos de edición' : 'Dar acceso de edición',
          ],
          ...(user.active && user.membership.end ? [['extend', 'Ampliar 7 días']] : []),
          ...(user.active ? [['cancel', 'Finalizar membresía']] : []),
        ].map(([key, label]) => (
          <Button
            className="line"
            disabled={busy}
            key={key}
            onClick={() => {
              if (window.confirm(label + ' · ' + user.email + '?'))
                run(async () => {
                  await api('admin/users/' + user.uid, { action: key })
                  await done()
                })
            }}
          >
            {label}
          </Button>
        ))}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
function ContactSettings({ config, done }) {
  const { busy, run, error } = useTask()
  const c = config.contact
  return (
    <form
      className="panel stack prose"
      onSubmit={(e) => {
        e.preventDefault()
        const data = Object.fromEntries(new FormData(e.currentTarget))
        run(async () => {
          await api('admin/contact', data, 'PUT')
          await done('Datos de pago y soporte actualizados')
        })
      }}
    >
      <h2>Pagos y soporte</h2>
      <p>
        Estos datos se muestran en Membresías y Soporte. Comprueba el destino de PayPal antes de
        publicarlo.
      </p>
      <Field label="Nombre de contacto" name="name" defaultValue={c.name} required maxLength={65} />
      <Field label="Correo de soporte" type="email" name="email" defaultValue={c.email} required />
      <Field
        label="WhatsApp con prefijo internacional"
        name="phone"
        type="tel"
        placeholder="+50768262059"
        defaultValue={c.phone}
        required
        pattern="[+][1-9][0-9]{7,14}"
      />
      <Field
        label="Correo de PayPal o enlace de pago oficial"
        name="paypal"
        defaultValue={c.paypal}
        placeholder="https://paypal.me/usuario"
      />
      <small>
        Si lo dejas vacío, el cliente podrá solicitar los datos de PayPal por contacto directo. Solo
        publica el correo o enlace de cobro.
      </small>
      {config.temporary && (
        <p className="info">
          En esta demostración los cambios se pierden al reiniciar el servidor. Los pagos se
          simulan.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <Button disabled={busy}>Guardar datos</Button>
    </form>
  )
}
export default function Admin({ Header }) {
  const { refresh, notify, user, config } = useApp()
  const tabs = user.admin
    ? menu
    : Object.fromEntries(
        Object.entries(menu).filter(([k]) =>
          ['workouts', 'programs', 'recipes', 'articles'].includes(k),
        ),
      )
  const [data, set] = useState(null),
    [type, choose] = useState(user.admin ? 'reports' : 'workouts'),
    [item, edit] = useState(null),
    [q, search] = useState(''),
    [unsaved, flag] = useState(false),
    [plan, byPlan] = useState(''),
    [status, filter] = useState('Todos')
  const { run, error } = useTask()
  const reload = async () => set(await api('admin'))
  const sync = useTask()
  useEffect(() => {
    run(reload)
  }, [])
  async function done(message = 'Cambios guardados') {
    await Promise.all([reload(), refresh()])
    edit(null)
    notify(message)
  }
  if (error)
    return (
      <div className="page wrap" role="alert">
        {error}
      </div>
    )
  if (!data) return <Spinner />
  const { site } = data
  function selectTab(key, value = 'Todos', pid = '') {
    if (type === key && key === 'studio') return
    if (unsaved && !confirm('¿Salir de Contenido y descartar los cambios sin publicar?')) return
    flag(false)
    byPlan(pid)
    choose(key)
    search('')
    filter(value)
  }
  const users = data.users.filter((u) => !u.deleted)
  const payments = data.users
    .flatMap((u) => u.payments.map((p) => ({ ...p, email: u.email, uid: u.uid })))
    .sort((a, b) => b.at - a.at)
  const rows =
    type === 'users'
      ? users
      : type === 'payments'
        ? payments
        : type === 'settings'
          ? [site.settings]
          : site[type] || []
  function matches(r) {
    if (type === 'payments') return status === 'Todos' || paymentLabel(r) === status
    if (type !== 'users') return true
    if (plan && r.membership?.plan !== plan) return false
    const paid = r.payments.filter((p) => !p.refunded && (!p.method || p.review === 'approved'))
    return (
      status === 'Todos' ||
      (status === 'Activas' && r.active) ||
      (status === 'Inactivas' && r.membership && !r.active) ||
      (status === 'Sin plan' && !r.membership) ||
      (status === 'Con actividad' && r.recent) ||
      (status === 'Recompra' && paid.length > 1) ||
      (status === 'Con baja' && r.cancelled && paid.length)
    )
  }
  const visible = rows.filter(
    (r) =>
      matches(r) &&
      [r.name, r.email, r.code, r.title, r.headline, r.id, r.receiptNumber, r.membership?.title]
        .join(' ')
        .toLowerCase()
        .includes(q.toLowerCase()),
  )
  return (
    <div className="page wrap admin">
      <Title
        title="Administración"
        label={user.demo ? 'Demostración · Datos ficticios' : 'Panel privado'}
      />
      {sync.error && <p role="alert">{sync.error}</p>}
      {config.temporary && (
        <small className="demo-notice">
          Demo temporal · Los cambios se pierden al reiniciar el servidor.
        </small>
      )}
      {user.admin && type === 'reports' && (
        <div className="grid metrics">
          {[
            [users.length, 'Usuarios', 'Todos'],
            [users.filter((u) => u.active).length, 'Membresías activas', 'Activas'],
            [
              users.filter((u) => u.membership && !u.active).length,
              'Membresías inactivas',
              'Inactivas',
            ],
          ].map(([n, t, f]) => (
            <button className="panel" key={t} onClick={() => selectTab('users', f)}>
              <h2>{n}</h2>
              <p>{t}</p>
            </button>
          ))}
        </div>
      )}
      <label className="admin-section">
        Sección
        <select value={type} onChange={(e) => selectTab(e.target.value)}>
          {Object.entries(tabs).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <Chips
        label="Secciones de administración"
        options={Object.values(tabs)}
        value={menu[type]}
        set={(value) => selectTab(Object.keys(tabs).find((key) => tabs[key] === value))}
      />
      {type === 'contact' ? (
        <ContactSettings config={config} done={done} />
      ) : type === 'studio' ? (
        <Studio flag={flag} key={site.version} Header={Header} site={site} done={done} />
      ) : type === 'plans' ? (
        <Plans
          plans={site.plans}
          users={users}
          edit={edit}
          open={(id) => selectTab('users', 'Todos', id)}
        />
      ) : types[type] ? (
        <Resources
          key={type}
          type={type}
          title={menu[type]}
          site={site}
          edit={edit}
          create={() => edit(empty[type])}
          done={done}
        />
      ) : type === 'reports' ? (
        <>
          <div className="row between quick-review">
            <Button className="line" disabled={sync.busy} onClick={() => sync.run(reload)}>
              Actualizar resumen
            </Button>
            <button className="inline" onClick={() => selectTab('payments', 'Por aprobar')}>
              <b>{payments.filter(waiting).length}</b> Pagos por aprobar
            </button>
            <Button className="line" onClick={() => selectTab('plans')}>
              Suscriptores por plan
            </Button>
          </div>
          <Reports data={data} selectTab={selectTab} />
        </>
      ) : type === 'audit' ? (
        <div className="block">
          <h3>Acciones recientes</h3>
          {!data.events.length && <Empty>Todavía no hay cambios registrados.</Empty>}
          {data.events.map((e, i) => (
            <div key={i} className="listrow">
              <div>
                {users.find((u) => u.uid === e.actor)?.name || 'Equipo'} ·{' '}
                {actions[e.action] || e.action}
                <small>
                  {new Date(e.at).toLocaleString('es')} ·{' '}
                  {users.find((u) => u.uid === e.resource)?.name || menu[e.resource] || e.resource}
                </small>
              </div>
              {e.status}
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="filters">
            {['payments', 'users'].includes(type) && (
              <Button className="line" disabled={sync.busy} onClick={() => sync.run(reload)}>
                Actualizar lista
              </Button>
            )}
            <div className="search">
              <Search size={18} />
              <input
                type="search"
                aria-label="Buscar"
                placeholder="Buscar"
                value={q}
                onChange={(e) => search(e.target.value)}
              />
            </div>
            {type === 'users' && (
              <select
                aria-label="Tipo de plan"
                value={plan}
                onChange={(e) => byPlan(e.target.value)}
              >
                <option value="">Todos los planes</option>
                {site.plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            )}
            {type === 'payments' && (
              <select
                aria-label="Estado del pago"
                value={status}
                onChange={(e) => filter(e.target.value)}
              >
                {[
                  'Todos',
                  'Por aprobar',
                  'Aprobado',
                  'No aprobado',
                  'Devolución pendiente',
                  'Reembolsado',
                ].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            )}
            {type === 'users' && (
              <select
                aria-label="Membresía"
                value={status}
                onChange={(e) => filter(e.target.value)}
              >
                {[
                  'Todos',
                  'Activas',
                  'Inactivas',
                  'Sin plan',
                  'Con actividad',
                  'Recompra',
                  'Con baja',
                ].map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            )}
            {type === 'users' && config.preview && <Trial reload={reload} />}
            {((type === 'users' && !config.preview) || empty[type]) && (
              <Button onClick={() => edit(empty[type] || {})}>
                <Plus />
                {type === 'users' ? 'Invitar' : 'Crear'}
              </Button>
            )}
          </div>
          {['users', 'payments'].includes(type) && (
            <small>
              {visible.length} resultados · {status}
              {plan ? ' · ' + site.plans.find((p) => p.id === plan)?.title : ''}
            </small>
          )}
          {visible.length ? (
            visible.map((r) => (
              <button
                key={r.id || r.uid || 'site'}
                className="listrow"

                onClick={() => edit(r)}
              >
                {r.image && <img alt="" src={r.image} />}
                <div>
                  {r.name || r.title || r.headline || r.code}
                  <small>
                    {(r.editor ? 'Edición · ' + r.email : r.email) ||
                      r.category ||
                      r.description ||
                      r.until}
                  </small>
                </div>
                <span>
                  {type === 'users'
                    ? r.disabled
                      ? 'Suspendida'
                      : r.active
                        ? r.membership.title
                        : r.membership
                          ? 'Vencida'
                          : 'Sin plan'
                    : type === 'payments'
                      ? [date(r.at), r.method, usd(r.amount / 100), paymentLabel(r)]
                          .filter(Boolean)
                          .join(' · ')
                      : r.published !== undefined
                        ? r.published
                          ? 'Publicado'
                          : 'Borrador'
                        : ''}
                </span>
                {type !== 'payments' && <Pencil size={17} />}
              </button>
            ))
          ) : (
            <Empty>Sin resultados.</Empty>
          )}
        </>
      )}
      {item && (
        <Modal close={() => edit(null)}>
          {type === 'payments' || item.amount !== undefined ? (
            <Refund item={item} done={done} />
          ) : type === 'users' ? (
            <Manage user={item} done={done} data={data} showPayment={edit} />
          ) : (
            <Editor type={type} item={item} site={site} done={done} />
          )}
        </Modal>
      )}
    </div>
  )
}
