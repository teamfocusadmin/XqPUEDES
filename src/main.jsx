import { ContactLinks } from './contact'
import React, { useState, useEffect, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { Menu, X, UserRound, Sparkles, ArrowUpRight, ChevronUp } from 'lucide-react'
import { api, AppContext, useApp, Link, Modal, Logo, Spinner, types, Empty } from './ui'
import { Home, Explore, Detail } from './catalog'
import { Auth, Account, Memberships, AdminAccess } from './members'
import { Progress, Chat, Session } from './personal'
import { flushSync } from 'react-dom'
import { Assistant, reduced, scrollBehavior } from './motion'
import './style.css'
import './motion.css'
const Admin = lazy(() => import('./admin'))
const links = [
  ['/', 'Inicio'],
  ['/entrenamientos', 'Entrenamientos'],
  ['/programas', 'Programas'],
  ['/nutricion', 'Nutrición'],
  ['/progreso', 'Mi progreso'],
  ['/chat', 'Chat IA'],
]
function Header() {
  const { path, user } = useApp()
  const [open, toggle] = useState(false)
  const home = path === '/'
  const [compact, shrink] = useState(false)
  useEffect(() => {
    const update = () => shrink(window.scrollY > 72)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])
  return (
    <header
      className={(home ? 'overlay ' : '') + (compact ? 'compact' : '')}
      onKeyDown={(e) => {
        if (e.key === 'Escape') toggle(false)
      }}
    >
      <div
        className="nav"
        onClick={(e) => {
          if (e.target.closest('a')) toggle(false)
        }}
      >
        <Link to="/" aria-label="#XqPUEDES · Inicio">
          <Logo />
        </Link>
        <nav className={open ? 'open' : ''}>
          {links.map(([to, title]) => (
            <Link
              to={to}
              key={to}
              aria-current={path === to ? 'page' : undefined}
              className={path === to || (path.startsWith(to + '/') && to !== '/') ? 'current' : ''}
            >
              {to === '/chat' && <Sparkles size={15} />}
              {title}
            </Link>
          ))}
          {open && <Link to="/membresias">Membresías</Link>}
        </nav>
        <div className="row">
          <Link className="account-link" to="/cuenta">
            {user?.photo ? (
              <img className="avatar" src={user.photo} alt="" />
            ) : (
              <UserRound size={17} />
            )}
            Mi cuenta
          </Link>
          <button
            aria-expanded={open}
            aria-label="Menú"
            className="hamb"
            onClick={() => toggle(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  )
}
function Footer() {
  const { user, catalog, config } = useApp()
  return (
    <footer>
      <div className="wrap">
        <div className="row between">
          <Link to="/">
            <Logo />
          </Link>
          <button
            className="circle"
            aria-label="Volver arriba"
            onClick={() => window.scrollTo({ top: 0, behavior: scrollBehavior() })}
          >
            <ChevronUp />
          </button>
        </div>
        <div className="footlinks">
          {links.map(([to, s]) => (
            <Link key={to} to={to}>
              {s}
            </Link>
          ))}
          <Link to="/membresias">Membresías</Link>
          <Link to="/cuenta">Mi cuenta</Link>
          {(user?.admin || user?.editor) && <Link to="/admin">Administración</Link>}
          <Link to="/soporte">Soporte</Link>
        </div>
        <div className="row between copyright">
          <span>
            © {new Date().getFullYear()} #XqPUEDES · {catalog.settings.trainer}
          </span>
          <Link to="/privacidad">Privacidad y uso</Link>
        </div>
      </div>
    </footer>
  )
}
function Page() {
  const { path, user, config } = useApp()
  const [, section, id] = path.split('/')
  if (section === '') return <Home />
  const type = Object.keys(types).find((k) => types[k] === section)
  if (type && id) return <Detail type={type} id={id} />
  if (['programas', 'nutricion', 'entrenamientos'].includes(section))
    return <Explore type={type || 'recipes'} />
  if (section === 'membresias') return <Memberships />
  if (section === 'soporte')
    return (
      <article className="page wrap prose">
        <small className="tag">Soporte</small>
        <h1>Contacta con {config.contact.name}</h1>
        <p>
          Consulta sobre tu cuenta, coordina un pago o pregunta por la revisión de tu membresía.
          Para consultar un pago, indica el plan y la referencia.
        </p>
        <ContactLinks />
      </article>
    )
  if (section === 'cuenta') return <Account />
  if (section === 'progreso') return <Progress />
  if (section === 'chat') return <Chat />
  if (section === 'sesion') return <Session id={id} />
  if (section === 'admin')
    return user?.admin || user?.editor ? <Admin Header={Header} /> : <AdminAccess />
  if (section === 'privacidad')
    return (
      <article className="wrap page prose">
        <h1>Privacidad y uso</h1>
        <h3>Tu información</h3>
        <p>
          Guardamos los datos que proporcionas en tu perfil, tus accesos, compras y registros de
          actividad para ofrecerte el servicio. Usamos una cookie de sesión necesaria. Los pagos se
          coordinan por PayPal o por contacto directo. No almacenamos los números de tarjeta.
        </p>
        <h3>Datos físicos opcionales</h3>
        <p>
          Con tu consentimiento guardamos cifradas tus medidas, limitaciones y fotos de evolución.
          Puedes descargarlas desde tu navegador o retirarlas desde Mi progreso. Al retirar el
          consentimiento, borramos estos registros de la base activa. Si eliminas tu cuenta,
          conservamos un identificador de bloqueo y registros de facturación para atender
          obligaciones contables. Las copias de seguridad tienen su propio ciclo de retención.
        </p>
        <h3>Asistente</h3>
        <p>
          La guía local funciona en nuestro servidor. Si habilitas la IA, compartimos tu consulta,
          hasta cuatro preguntas previas, objetivo, preferencias, modalidad, nivel, equipo,
          programas y resumen de hasta seis sesiones recientes con OpenAI. Evita incluir datos
          médicos o identificativos. Puedes desactivar el envío en el chat. No guardamos tu
          historial de conversación en la base de datos.
        </p>
        <h3>Bienestar</h3>
        <p>
          Este contenido ofrece orientación general. Consulta con un profesional antes de realizar
          actividad física si tienes alguna condición médica, estás embarazada o tienes dudas. Ante
          una urgencia busca atención inmediata.
        </p>
        <h3>Acceso personal</h3>
        <p>
          Las membresías tienen renovación manual. El material es para uso personal y no se permite
          su descarga ni redistribución.
        </p>
        {config.contact.email && (
          <a href={'mailto:' + config.contact.email}>
            Contacto y solicitudes sobre datos <ArrowUpRight />
          </a>
        )}
      </article>
    )
  return (
    <div className="page wrap">
      <Empty to="/" text="Ir al inicio">
        No encontramos esta página.
      </Empty>
    </div>
  )
}
function App() {
  const [state, set] = useState(null),
    [route, change] = useState(location.pathname + location.search),
    [auth, open] = useState(null),
    [error, setError] = useState(false),
    [notice, notify] = useState('')
  const path = route.split('?')[0]
  const refresh = async () => {
    const s = await api('state')
    set(s)
    return s
  }
  const setUser = (user) => {
    set((s) => {
      if (!user?.active && s.user?.active) {
        const programs = s.catalog.programs.map((p) =>
          p.premium ? { ...p, sessions: undefined } : p,
        )
        return { ...s, user, catalog: { ...s.catalog, programs } }
      }
      return { ...s, user }
    })
    if (user?.active && !state.user?.active)
      api('state')
        .then(({ catalog, user: current }) => {
          if (current?.active && current.email === user.email) {
            set((s) => (s.user?.active && s.user.email === user.email ? { ...s, catalog } : s))
          }
        })
        .catch(() => {})
  }
  function go(url, replace = false) {
    const navigate = () => {
      open(null)
      history[replace ? 'replaceState' : 'pushState']({}, '', url)
      change(location.pathname + location.search)
    }
    if (
      !document.startViewTransition ||
      reduced() ||
      document.querySelector('dialog[open]') ||
      url === route
    ) {
      navigate()
      window.scrollTo(0, 0)
      return
    }
    document.startViewTransition(() => {
      flushSync(navigate)
      window.scrollTo(0, 0)
    })
  }
  function login(mode = 'login', after) {
    open({ mode, after })
  }
  useEffect(() => {
    refresh().catch(() => setError(true))
    const pop = () => {
      change(location.pathname + location.search)
      open(null)
    }
    addEventListener('popstate', pop)
    const match = location.hash.match(/^#(reset|verification)=(.*)$/)
    if (match) {
      open({ mode: match[1], value: match[2] })
      history.replaceState({}, '', location.pathname)
    }
    const focus = () => {
      if (!document.hidden) refresh().catch(() => {})
    }
    document.addEventListener('visibilitychange', focus)
    return () => {
      removeEventListener('popstate', pop)
      document.removeEventListener('visibilitychange', focus)
    }
  }, [])
  useEffect(() => {
    const t = setTimeout(() => notify(''), 4000)
    return () => clearTimeout(t)
  }, [notice])
  if (error)
    return (
      <div className="loading">
        Error de conexión. <button onClick={() => location.reload()}>Reintentar</button>
      </div>
    )
  if (!state) return <Spinner />
  return (
    <AppContext.Provider value={{ ...state, refresh, go, path, route, login, setUser, notify }}>
      <Header key={route} />
      <main>
        <Suspense fallback={<Spinner />}>
          <Page key={route + '|' + (state.user?.email || '')} />
        </Suspense>
      </main>
      <Footer />
      <Assistant key={path + '|' + (state.user?.email || '')}>
        <Chat compact />
      </Assistant>
      {auth && (
        <Modal close={() => open(null)}>
          <Auth {...auth} close={() => open(null)} />
        </Modal>
      )}
      {notice && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
    </AppContext.Provider>
  )
}
createRoot(document.getElementById('root')).render(<App />)
