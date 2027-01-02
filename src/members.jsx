import { ContactLinks } from './contact'
import { RevealGrid } from './motion'
import { Personalize, Privacy } from './evolution'
import React, { useState, useEffect } from 'react'
import {
  ArrowRight,
  Check,
  CreditCard,
  MonitorSmartphone,
  Settings2,
  LogOut,
  UserRound,
  Camera,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
} from 'lucide-react'
import {
  useApp,
  api,
  Button,
  Title,
  Field,
  Modal,
  Link,
  Logo,
  date,
  usd,
  zone,
  useTask,
  Empty,
} from './ui'
const titles = {
  login: 'Inicia sesión',
  register: 'Crea tu cuenta',
  forgot: 'Recupera tu cuenta',
  verification: 'Confirma tu correo',
  reset: 'Crea una contraseña',
  resend: 'Verifica tu correo',
}
export function AdminAccess() {
  const { user, catalog, setUser } = useApp()
  const { busy, run, error } = useTask()
  return (
    <div className="wrap page sign-page">
      <div className="sign-image">
        <img className="cover" src={catalog.settings.accountImage} alt="Allyson Ariza" />
        <h2>Administración</h2>
      </div>
      {user ? (
        <div className="auth stack">
          <LockKeyhole />
          <h2>Acceso restringido</h2>
          <p>La cuenta {user.email} no tiene permisos de administración o edición.</p>
          <Button
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api('logout', {})
                setUser(null)
              })
            }
          >
            Cambiar de cuenta
          </Button>
          <Button className="line" to="/cuenta">
            Mi cuenta
          </Button>
          {error && <p role="alert">{error}</p>}
        </div>
      ) : (
        <Auth admin />
      )}
    </div>
  )
}
export function Auth({ mode = 'login', value, after, close, admin = false }) {
  const { setUser, notify, go, config } = useApp()
  const [otp, ask] = useState(false)
  const [step, change] = useState(config.preview ? 'login' : mode),
    [email, setEmail] = useState(''),
    [sent, message] = useState(''),
    [replace, setReplace] = useState(false),
    [showPassword, togglePassword] = useState(false),
    [unverified, retry] = useState(false)
  const { run, error, setError, busy } = useTask()
  function show(next) {
    togglePassword(false)
    ask(false)
    change(next)
    setError('')
    setReplace(false)
    retry(false)
    message('')
  }
  function submit(e) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.target))
    run(async () => {
      if (step === 'login') {
        try {
          const u = await api('auth/login', { ...data, replace })
          if (u.challenge) {
            togglePassword(false)
            ask(true)
            message(
              u.authenticator
                ? 'Introduce el código de seis cifras de tu aplicación de autenticación.'
                : 'Introduce el código de seis cifras enviado a tu correo. Caduca en cinco minutos.',
            )
            return
          }
          setUser(u)
          close?.()
          notify('Hola, ' + u.name.split(' ')[0])
          if (after) after(u)
          const target = sessionStorage.getItem('xqpReturn')
          sessionStorage.removeItem('xqpReturn')
          if (!admin && !after && target === '/membresias') go(target)
        } catch (e) {
          setReplace(e.status === 409)
          retry(e.status === 403)
          throw e
        }
      } else if (step === 'verification' || step === 'reset') {
        const r = await api('auth/confirm', { type: step, value, ...data })
        setEmail(r.email)
        show('login')
        message(
          step === 'reset'
            ? 'Contraseña guardada. Ya puedes entrar.'
            : 'Correo verificado. Ya puedes entrar.',
        )
      } else {
        await api('auth/' + step, data)
        sessionStorage.setItem('xqpReturn', location.pathname)
        show('login')
        message(
          'Si el correo corresponde a una cuenta válida, recibirás un enlace. Revisa también el correo no deseado.',
        )
      }
    })
  }
  return (
    <form key={step} className="auth stack" onSubmit={submit}>
      <Logo />
      <h2>{otp ? 'Verifica tu acceso' : titles[step]}</h2>
      {admin && step === 'login' && !otp && (
        <p>
          Usa tu cuenta de administración o edición.{' '}
          {config.preview
            ? 'Ten a mano tu aplicación de autenticación.'
            : 'Recibirás un código por correo.'}
        </p>
      )}
      {step === 'login' && otp && (
        <>
          <Field
            label="Código de seguridad"
            name="otp"
            autoFocus
            maxLength={6}
            required
            inputMode="numeric"
            pattern="[0-9]{6}"
            autoComplete="one-time-code"
          />
          <button type="button" onClick={() => show('login')}>
            Volver para solicitar otro código
          </button>
        </>
      )}
      {sent && (
        <div className="info">
          <Mail />
          {sent}
        </div>
      )}
      {step === 'register' && (
        <Field
          label="Nombre"
          required
          name="name"
          minLength={2}
          maxLength={65}
          autoComplete="name"
        />
      )}
      {!['verification', 'reset'].includes(step) && (
        <Field
          label="Correo electrónico"
          type="email"
          name="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            setReplace(false)
          }}
        />
      )}
      {['login', 'register', 'reset', 'verification'].includes(step) && (
        <>
          <Field
            label="Contraseña"
            type={showPassword ? 'text' : 'password'}
            name="password"
            minLength={10}
            maxLength={128}
            autoComplete={
              ['login', 'verification'].includes(step) ? 'current-password' : 'new-password'
            }
            placeholder="Mínimo 10 caracteres"
            required
          />
          <button
            className="text-link password-visibility"
            type="button"
            aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
            aria-pressed={showPassword}
            onClick={() => togglePassword((visible) => !visible)}
          >
            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            {showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
          </button>
        </>
      )}
      {!config.preview && !otp && step === 'login' && (
        <button className="text-link" type="button" onClick={() => show('forgot')}>
          Olvidé mi contraseña
        </button>
      )}
      {step === 'verification' && <p>Usa la contraseña de registro para confirmar tu correo.</p>}
      {step === 'register' && (
        <label className="check">
          <input type="checkbox" required />
          <span>
            He leído la información de <Link to="/privacidad">privacidad y uso</Link>.
          </span>
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      {unverified && (
        <button type="button" className="text-link" onClick={() => show('resend')}>
          Reenviar verificación
        </button>
      )}
      <Button disabled={busy} arrow className="coral">
        {busy
          ? 'Procesando…'
          : replace
            ? 'Cerrar las demás sesiones y entrar'
            : otp
              ? 'Verificar y entrar'
              : {
                  login: 'Entrar',
                  register: 'Crear cuenta',
                  forgot: 'Enviar enlace',
                  reset: 'Guardar contraseña',
                  verification: 'Verificar correo',
                  resend: 'Reenviar correo',
                }[step]}
      </Button>
      {config.preview ? (
        <small>
          {config.temporary
            ? 'Demo temporal. Los cambios se pierden al reiniciar el servicio. Usa datos ficticios.'
            : 'Acceso de prueba por invitación. Utiliza únicamente datos ficticios.'}
        </small>
      ) : step === 'login' ? (
        !admin &&
        !otp && (
          <button type="button" onClick={() => show('register')}>
            ¿Es tu primera vez? <b>Crea tu cuenta</b>
          </button>
        )
      ) : (
        <button type="button" onClick={() => show('login')}>
          Volver al inicio de sesión
        </button>
      )}
    </form>
  )
}
export function Memberships() {
  const { catalog, user, login, config } = useApp()
  const [plan, select] = useState(null)
  function pick(p) {
    if (!user) login('register', () => select(p))
    else select(p)
  }
  return (
    <div className="wrap page">
      <Title
        label="Membresías"
        title="Elige tu compromiso"
        copy="Todos los planes incluyen el catálogo completo. Tú decides el tiempo que quieres dedicarte."
      />
      <RevealGrid className="prices">
        {catalog.plans.map((p) => (
          <article key={p.id} className="panel plan">
            <div className={'pass ' + p.id}>
              <span aria-hidden="true" className="pass-mark">
                #
              </span>
              <Logo />
              <div>
                <small>{p.months ? p.months + ' MESES' : 'PAGO ÚNICO'}</small>
                <h2>{p.title}</h2>
              </div>
            </div>
            <h3>{usd(p.price)}</h3>
            <p>{p.description}</p>
            <ul>
              {[
                'Entrenamientos y programas',
                'Recetas y asistente personal',
                'Seguimiento de progreso',
                'Hasta ' + p.devices + ' equipos asociados',
              ].map((t) => (
                <li key={t}>
                  <Check size={17} />
                  {t}
                </li>
              ))}
            </ul>
            <Button
              arrow
              disabled={user?.active && !user.membership.end}
              onClick={() => pick(p)}
              className={p.id === 'imparable' ? 'coral' : ''}
            >
              {user?.active && !user.membership.end
                ? 'Acceso activo'
                : user?.membership?.plan === p.id
                  ? 'Renovar'
                  : 'Elegir ' + p.title}
            </Button>
          </article>
        ))}
      </RevealGrid>
      <section className="panel stack block">
        <h3>PayPal o contacto directo</h3>
        <p>
          El pago queda en revisión. Tu membresía se activa cuando {config.contact.name} confirma el
          importe y aprueba tu solicitud.
        </p>
        {config.contact.paypal && (
          <p style={{ overflowWrap: 'anywhere' }}>PayPal · {config.contact.paypal}</p>
        )}
        {config.preview && <small>Demostración con pagos simulados. No envíes dinero.</small>}
        <ContactLinks message="Hola, quiero consultar las opciones de pago de #XqPUEDES." />
      </section>
      {plan && (
        <Modal close={() => select(null)}>
          <Checkout plan={plan} />
        </Modal>
      )}
    </div>
  )
}
function Checkout({ plan }) {
  const { config, user } = useApp(),
    [code, set] = useState(''),
    [total, sum] = useState(null)
  const { run, busy, error } = useTask()
  const trial = config.preview && user.buyerDemo && !user.admin && !user.editor
  const [method, choose] = useState('PayPal')
  const [receiptNumber, receipt] = useState('')
  const { contact } = config
  const amount = Math.round((total ?? plan.price) * 100)
  const message =
    'Hola, quiero coordinar el pago de ' +
    plan.title +
    ' por ' +
    usd(amount / 100) +
    ' mediante ' +
    method +
    '.'
  const canReport = !user.admin && !user.editor && (config.manualSales || trial)
  const waiting = user.payments.some((p) => p.review === 'waiting' && !p.refunded)
  const current = user?.membership
  return (
    <div className="stack">
      <small className="tag">Resumen de compra</small>
      <h2>{plan.title}</h2>
      <p>
        {plan.months
          ? plan.months + ' meses · Renovación manual'
          : 'Pago único · Acceso de largo plazo sin vencimiento programado'}{' '}
        · {plan.devices} equipos
      </p>
      {current && user.active && current.end && (
        <p>
          Se conservará el tiempo restante. El límite de equipos del plan elegido se aplicará desde
          la aprobación.
        </p>
      )}
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          run(async () => sum((await api('quote', { plan: plan.id, code })).amount / 100))
        }}
      >
        <Field
          label="Código de descuento"
          value={code}
          maxLength={25}
          onChange={(e) => {
            set(e.target.value)
            sum(null)
          }}
        />
        <Button className="line" disabled={busy}>
          Aplicar
        </Button>
      </form>
      <h3>Total · {usd(total ?? plan.price)}</h3>
      <p className="info">
        Pagar no activa tu membresía automáticamente. {contact.name} comprobará el pago y decidirá
        cuándo activar el acceso. Consulta el estado en Mi cuenta.
      </p>
      {waiting ? (
        <Link to="/cuenta">Ya tienes un pago en revisión. Ver mi cuenta</Link>
      ) : (
        <>
          <div className="chips" role="group" aria-label="Método de pago">
            {['PayPal', 'Contacto directo'].map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={method === m}
                className={method === m ? 'selected' : ''}
                onClick={() => {
                  choose(m)
                  receipt('')
                }}
              >
                {m}
              </button>
            ))}
          </div>
          {config.preview && (
            <small>Demostración. Usa solo referencias ficticias y no envíes dinero.</small>
          )}
          {method === 'PayPal' && contact.paypal ? (
            <div className="stack">
              <b>Cuenta de PayPal</b>
              {contact.paypal.startsWith('https://') && config.manualSales ? (
                <a
                  className="btn line"
                  target="_blank"
                  rel="noopener noreferrer"
                  href={contact.paypal}
                >
                  Abrir PayPal
                </a>
              ) : (
                <span style={{ overflowWrap: 'anywhere' }}>{contact.paypal}</span>
              )}
            </div>
          ) : (
            <>
              <p>
                {method === 'PayPal' ? 'Solicita los datos de PayPal a ' : 'Coordina tu pago con '}
                {contact.name}.
              </p>
              <ContactLinks message={message} />
            </>
          )}
          {canReport && (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault()
                run(async () => {
                  await api('payment-report', {
                    plan: plan.id,
                    method,
                    code,
                    amount,
                    receiptNumber: receiptNumber || (trial ? crypto.randomUUID() : ''),
                  })
                  location.assign('/cuenta')
                })
              }}
            >
              <Field
                label={
                  config.preview
                    ? 'Referencia de prueba (opcional)'
                    : 'Referencia del pago realizado'
                }
                required={!trial}
                minLength={4}
                maxLength={60}
                value={receiptNumber}
                onChange={(e) => receipt(e.target.value)}
                placeholder="Letras y números del comprobante"
              />
              <Button disabled={busy || (!!code && total === null)} className="coral">
                {trial ? 'Simular pago' : 'Enviar pago a revisión'}
              </Button>
            </form>
          )}
          {!config.preview && !config.manualSales && (
            <small>Las ventas todavía no están habilitadas.</small>
          )}
          {!canReport && config.preview && (
            <small>
              Para probar el envío usa una cuenta de prueba creada desde Administración, en
              Usuarios.
            </small>
          )}
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </div>
  )
}
export function Account() {
  const { user, setUser, refresh, go, notify, route, catalog } = useApp()
  const { run, busy, error } = useTask()
  const [pending, wait] = useState(new URLSearchParams(location.search).get('pago'))
  useEffect(() => {
    if (!pending || !user) return
    let attempts = 0
    const poll = setInterval(async () => {
      if (++attempts >= 10) clearInterval(poll)
      const s = await refresh().catch(() => null)
      if (s?.user?.payments.some((p) => !p.refunded && p.reference === pending)) {
        clearInterval(poll)
        wait(false)
        go('/cuenta', true)
        notify('Pago recibido. Consulta el estado en Mi cuenta.')
      }
    }, 3000)
    return () => clearInterval(poll)
  }, [pending, !!user])
  const reviewing = user?.payments.some((p) => p.review === 'waiting' && !p.refunded)
  useEffect(() => {
    if (!reviewing) return
    const timer = setInterval(() => {
      if (!document.hidden) refresh().catch(() => {})
    }, 12000)
    return () => clearInterval(timer)
  }, [reviewing])
  if (!user)
    return (
      <div className="wrap page sign-page">
        <div className="sign-image">
          <img className="cover" src={catalog.settings.accountImage} alt="Allyson Ariza" />
          <h2>
            Tu espacio.
            <br />
            Tu evolución.
          </h2>
        </div>
        <Auth />
      </div>
    )
  const m = user.membership
  function save(e) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.target))
    run(async () => {
      setUser(await api('account', { ...data, zone: zone() }, 'PATCH'))
      notify('Perfil actualizado')
    })
  }
  return (
    <div className="page wrap">
      <Title label="Mi cuenta" title={user.name} copy={user.email}>
        <div className="row">
          {(user.admin || user.editor) && (
            <Button to="/admin">
              <Settings2 />
              Administración
            </Button>
          )}
          <Button
            className="line"
            onClick={() =>
              run(async () => {
                await api('logout', {})
                setUser(null)
                go('/')
              })
            }
          >
            <LogOut />
            Salir
          </Button>
        </div>
      </Title>
      {error && <p role="alert">{error}</p>}
      {reviewing && (
        <p className="info">
          Pago recibido para revisión. La administración debe aprobarlo para activar tu membresía.
          No vuelvas a pagar.
        </p>
      )}
      <Personalize key={user.email} account />
      {pending && (
        <p className="info">
          Estamos comprobando tu pago. Consulta el estado de tu membresía y el historial antes de
          repetir la aprobación.
        </p>
      )}
      <div className="columns">
        <div className="stack">
          <section className="panel stack">
            <h3>Membresía</h3>
            <div className={'pass ' + m?.plan}>
              <Logo />
              <h2>{m?.title || 'Sin plan'}</h2>
            </div>
            {m && (
              <>
                <div className="row between">
                  <b>{user.active ? 'Activa' : 'Vencida'}</b>
                  <small>
                    Hasta {catalog.plans.find((p) => p.id === m.plan)?.devices || '—'} equipos
                  </small>
                </div>
                <p>
                  Inicio · {date(m.start)}
                  <br />
                  Vencimiento · {date(m.end)}
                </p>
              </>
            )}
            <Button to="/membresias" arrow>
              {m?.end ? 'Renovar o cambiar plan' : 'Ver membresías'}
            </Button>
            <Link className="inline" to="/progreso">
              {user.work.length} entrenamientos · Mi progreso <ArrowRight size={16} />
            </Link>
          </section>
          <section className="panel stack">
            <h3>Equipos y sesiones</h3>
            <small>Cada navegador con sesión abierta cuenta como un equipo.</small>
            {user.sessions.map((s) => (
              <div className="listrow" key={s.id}>
                <MonitorSmartphone />
                <div>
                  {s.label}
                  <small>{date(s.since)}</small>
                </div>
                {s.current ? (
                  <b>Actual</b>
                ) : (
                  <button
                    className="text-link"
                    onClick={() =>
                      run(async () => setUser(await api('sessions/' + s.id, null, 'DELETE')))
                    }
                  >
                    Cerrar
                  </button>
                )}
              </div>
            ))}
          </section>
        </div>
        <div className="stack">
          <form className="panel stack" onSubmit={save}>
            <h3>Mi perfil</h3>
            <label className="photo">
              <span>{user.photo ? <img src={user.photo} alt="Perfil" /> : <UserRound />}</span>
              <Camera size={17} />
              Cambiar foto
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const f = e.target.files[0]
                  if (f) run(async () => setUser(await api('avatar', f)))
                }}
              />
            </label>
            <Field
              label="Nombre"
              name="name"
              required
              minLength={2}
              maxLength={65}
              defaultValue={user.name}
            />
            <Field label="Objetivo" name="goal" defaultValue={user.goal} required maxLength={180} />
            <Field
              label="Dónde prefiero entrenar"
              name="place"
              defaultValue={user.place}
              options={['Casa', 'Gimnasio', 'Aire libre']}
            />
            <Field
              label="Preferencias"
              name="preferences"
              defaultValue={user.preferences}
              maxLength={180}
              placeholder="Por ejemplo, sesiones cortas por la mañana"
            />
            <Button disabled={busy}>Guardar cambios</Button>
          </form>
          <section className="panel stack">
            <div className="row between">
              <h3>Historial de pagos</h3>
              <Link to="/soporte">Soporte</Link>
            </div>
            {!user.payments.length ? (
              <Empty>Aún no tienes pagos.</Empty>
            ) : (
              <>
                {user.payments.map((p) => (
                  <div key={p.id} className="listrow">
                    <div>
                      {p.title} · {usd(p.amount / 100)}
                      {p.refunded
                        ? ' · Reembolsado'
                        : p.pending
                          ? ' · Devolución pendiente'
                          : p.review === 'waiting'
                            ? ' · En revisión'
                            : p.review === 'rejected'
                              ? ' · No aprobado. Contacta con soporte.'
                              : ' · Aprobado'}
                      <small>{date(p.at)}</small>
                      {p.method && (
                        <small style={{ overflowWrap: 'anywhere' }}>
                          {p.method} · {p.receiptNumber}
                        </small>
                      )}
                    </div>
                    {p.receipt && (
                      <a href={p.receipt} target="_blank" rel="noreferrer">
                        Recibo
                      </a>
                    )}
                  </div>
                ))}
                {!user.demo && user.payments.some((p) => p.id.startsWith('pi_')) && (
                  <Button
                    className="line"
                    onClick={() => run(async () => location.assign((await api('portal', {})).url))}
                  >
                    <CreditCard />
                    Gestionar método de pago
                  </Button>
                )}
              </>
            )}
          </section>
        </div>
      </div>
      <Privacy />
    </div>
  )
}
