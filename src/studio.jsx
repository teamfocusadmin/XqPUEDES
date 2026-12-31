import React, { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Monitor, Smartphone, Upload } from 'lucide-react'
import { AppContext, api, useApp, useTask, Button, Field, Chips } from './ui'
import { Home, Explore } from './catalog'
import { Progress, Chat } from './personal'

const pages = {
  Inicio: [
    '/',
    ['trainer', 'Entrenadora'],
    ['message', 'Mensaje del sitio'],
    ['modalities', 'Sección de modalidades'],
    ['featuredTitle', 'Sección de destacados'],
    ['encouragement', 'Frase de motivación'],
  ],
  Entrenamientos: ['/entrenamientos', ['workoutsTitle', 'Título'], ['workoutsCopy', 'Descripción']],
  Programas: ['/programas', ['programsTitle', 'Título'], ['programsCopy', 'Descripción']],
  Nutrición: [
    '/nutricion',
    ['recipesTitle', 'Título'],
    ['recipesCopy', 'Descripción'],
    ['habits', 'Sección de artículos'],
  ],
  'Mi progreso': [
    '/progreso',
    ['progressTitle', 'Encabezado'],
    ['greeting', 'Saludo antes del nombre'],
    ['progressDone', 'Mensaje tras entrenar hoy'],
    ['trainButton', 'Botón principal'],
    ['awards', 'Sección de logros'],
  ],
  'Chat IA': [
    '/chat',
    ['chatTitle', 'Título'],
    ['chatCopy', 'Descripción'],
    ['chatPrompt', 'Pregunta inicial'],
    ...[1, 2, 3, 4].map((i) => ['prompt' + i, 'Sugerencia ' + i]),
  ],
}
const sections = {
  Entrenamientos: ['workouts'],
  Programas: ['programs'],
  Nutrición: ['recipes', 'articles'],
}
const photos = ['hero', 'slideTwo', 'slideThree']
const demo = {
  active: true,
  name: 'Sofía',
  programs: [],
  private: {},
  drafts: [],
  goal: 'Ganar fuerza',
  place: 'Casa',
  plan: { days: [0, 2, 4], level: 'Principiante', monthly: 12, gear: '' },
  work: [0, 1, 4, 6].map((i) => {
    const d = new Date()
    d.setDate(d.getDate() - i)
    return {
      at: d.getTime(),
      date: d.toLocaleDateString('sv-SE'),
      minutes: 20 + i,
      requestId: i,
      title: 'Fuerza en casa',
    }
  }),
}
function Preview({ mobile, children, section, focus }) {
  const frame = useRef(),
    box = useRef()
  const [body, mount] = useState(null),
    [width, size] = useState(700)
  useEffect(() => {
    const doc = frame.current.contentDocument
    doc.documentElement.lang = 'es'
    for (const node of document.querySelectorAll('link[rel=stylesheet],style'))
      doc.head.appendChild(node.cloneNode(true))
    mount(doc.body)
    const observer = new ResizeObserver(([e]) => size(e.contentRect.width))
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    if (!body) return
    const doc = body.ownerDocument
    const timer = setTimeout(() => {
      if (focus) doc.querySelector(focus)?.scrollIntoView({ block: 'center' })
      else doc.defaultView.scrollTo(0, 0)
    }, 120)
    return () => clearTimeout(timer)
  }, [section, body, focus, mobile])
  const maxHeight = window.innerWidth <= 800 ? 370 : 680
  const viewport = mobile ? 390 : 1280,
    scale = Math.min(1, width / viewport)
  return (
    <div
      ref={box}
      className="frame-box"
      style={{ height: Math.min(maxHeight, (mobile ? 844 : 930) * scale) }}
    >
      <iframe
        title="Vista previa de la página"
        ref={frame}
        style={{
          width: viewport,
          height: Math.min(maxHeight / scale, mobile ? 844 : 930),
          transform: 'scale(' + scale + ')',
        }}
      />
      {body &&
        createPortal(
          <div inert key={section}>
            {children}
          </div>,
          body,
        )}
    </div>
  )
}
export function Studio({ site, done, Header, flag }) {
  const { catalog, config } = useApp()
  const [section, select] = useState('Inicio'),
    [mobile, toggle] = useState(false),
    [slide, pick] = useState(0)
  const [draft, set] = useState(site.settings),
    [cards, update] = useState({}),
    [card, show] = useState(''),
    [focus, scroll] = useState('')
  const { run, busy, error } = useTask()
  const [path, ...fields] = pages[section],
    types = sections[section] || []
  const items = types.flatMap((type) =>
    site[type]
      .filter((r) => r.published)
      .map(({ id, title, image, description }) => ({ id, title, image, description, type })),
  )
  const keyOf = (r) => r.type + '-' + r.id
  const chosen = cards[card] || items.find((r) => keyOf(r) === card)
  const preview = { ...catalog, settings: draft }
  for (const type of types)
    preview[type] = catalog[type].map((r) => ({ ...r, ...cards[type + '-' + r.id] }))
  const dirty =
    JSON.stringify(draft) !== JSON.stringify(site.settings) || !!Object.keys(cards).length
  useEffect(() => {
    flag(dirty)
    if (!dirty) return
    const prevent = (e) => {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', prevent)
    return () => window.removeEventListener('beforeunload', prevent)
  }, [dirty, flag])
  const suffix = ['', 'Two', 'Three'][slide]
  function field([key, label]) {
    const target =
      {
        message: '.home',
        modalities: '#modalidades',
        featuredTitle: '.home .grid:not(.modes)',
        encouragement: '.manifesto',
        habits: '.block',
        awards: '.badges',
      }[key] || ''
    return (
      <Field
        key={key}
        label={label}
        value={draft[key]}
        area={key.endsWith('Copy') || key.startsWith('subtitle')}
        maxLength={key === 'headline' || key === 'trainer' || key === 'encouragement' ? 90 : 120}
        onFocus={() => scroll(target)}
        onChange={(e) => set({ ...draft, [key]: e.target.value })}
      />
    )
  }
  function upload(fn) {
    return (
      <label className="upload btn line">
        <Upload size={16} />
        Cambiar imagen
        <input
          type="file"
          disabled={busy}
          accept="image/jpeg,image/webp,image/png"
          onChange={(e) => {
            const file = e.target.files[0]
            if (file) run(async () => fn((await api('admin/image', file)).image))
          }}
        />
      </label>
    )
  }
  function changeCard(key, value) {
    update((old) => ({ ...old, [card]: { ...(old[card] || chosen), [key]: value } }))
  }
  return (
    <section className="studio stack">
      <div className="row between">
        <h2>Contenido</h2>
        <div className="row">
          <Button
            className="line"
            disabled={busy || !dirty}
            onClick={() => {
              if (confirm('¿Descartar los cambios de todas las páginas?')) {
                set(site.settings)
                update({})
              }
            }}
          >
            Descartar
          </Button>
          <Button
            className="coral"
            disabled={busy || !dirty}
            onClick={() =>
              run(async () => {
                await api(
                  'admin/studio',
                  { settings: draft, version: site.version, cards: Object.values(cards) },
                  'PUT',
                )
                await done('Contenido publicado')
              })
            }
          >
            {busy ? 'Procesando…' : 'Publicar cambios'}
          </Button>
        </div>
      </div>
      <Chips
        label="Página a editar"
        options={Object.keys(pages)}
        value={section}
        set={(s) => {
          select(s)
          show('')
          scroll('')
        }}
      />
      {error && <p role="alert">{error}</p>}
      <div className="workspace">
        <div className="tools stack">
          {section === 'Inicio' && (
            <>
              <Chips
                options={['Portada 1', 'Portada 2', 'Portada 3']}
                value={'Portada ' + (slide + 1)}
                set={(s) => {
                  pick(Number(s.at(-1)) - 1)
                  scroll('')
                }}
              />
              {field(['headline' + suffix, 'Titular'])}
              {field(['subtitle' + suffix, 'Subtítulo'])}
              {upload((image) => set((old) => ({ ...old, [photos[slide]]: image })))}
            </>
          )}
          {fields.map(field)}
          {!!items.length && (
            <>
              <label className="field">
                Editar ficha
                <select
                  value={card}
                  onChange={(e) => {
                    show(e.target.value)
                    const r = items.find((i) => keyOf(i) === e.target.value)
                    scroll(r ? '[data-preview="' + keyOf(r) + '"]' : '')
                  }}
                >
                  <option value="">Selecciona un recurso</option>
                  {items.map((r) => (
                    <option value={keyOf(r)} key={keyOf(r)}>
                      {r.title}
                    </option>
                  ))}
                </select>
              </label>
              {chosen && (
                <>
                  <Field
                    label="Nombre de la ficha"
                    maxLength={90}
                    value={chosen.title}
                    onChange={(e) => changeCard('title', e.target.value)}
                  />
                  <Field
                    label="Descripción de la ficha"
                    area
                    value={chosen.description}
                    onChange={(e) => changeCard('description', e.target.value)}
                  />
                  {upload((image) => changeCard('image', image))}
                </>
              )}
            </>
          )}
        </div>
        <div className="screen stack">
          <div className="row between">
            <small>
              {dirty ? 'Cambios sin publicar' : 'Vista previa'} · {section}
            </small>
            <div className="row">
              {[Monitor, Smartphone].map((Icon, i) => (
                <button
                  key={i}
                  aria-label={i ? 'Móvil' : 'Escritorio'}
                  aria-pressed={mobile === !!i}
                  onClick={() => toggle(!!i)}
                >
                  <Icon size={18} />
                </button>
              ))}
            </div>
          </div>
          <Preview section={section} mobile={mobile} focus={focus}>
            <AppContext.Provider
              value={{
                catalog: preview,
                config,
                path,
                user: ['Mi progreso', 'Chat IA'].includes(section) ? demo : null,
              }}
            >
              <Header />
              <main>
                {section === 'Inicio' ? (
                  <Home slideIndex={slide} />
                ) : types.length ? (
                  <Explore type={types[0]} />
                ) : section === 'Chat IA' ? (
                  <Chat />
                ) : (
                  <Progress />
                )}
              </main>
            </AppContext.Provider>
          </Preview>
          <small>
            Vista de lectura con datos de ejemplo. Publicar aplica los cambios de todas las páginas.
          </small>
        </div>
      </div>
    </section>
  )
}
