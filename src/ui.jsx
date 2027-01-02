import React, { createContext, useContext, useState, useEffect, useRef } from 'react'
import { X, ArrowRight, LockKeyhole, LogIn, ChevronRight, LoaderCircle } from 'lucide-react'
export const AppContext = createContext(null)
export const useApp = () => useContext(AppContext)
export async function api(path, data, method) {
  const file = data instanceof File
  if (file && file.size > 6 * 1024 * 1024) throw Error('El archivo admite hasta 6 MB.')
  const r = await fetch('/api/' + path, {
    method: method || (data ? 'POST' : 'GET'),
    headers: {
      'X-XQP': 'web',
      ...(data && { 'Content-Type': file ? data.type : 'application/json' }),
    },
    body: file ? data : data == null ? undefined : JSON.stringify(data),
  })
  const result = await r.json().catch(() => ({ error: 'Respuesta inesperada.' }))
  if (!r.ok)
    throw Object.assign(new Error(result.error || 'Ocurrió un problema.'), { status: r.status })
  return result
}
export const date = (t) =>
  t
    ? new Date(t).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' })
    : 'Sin vencimiento'
export const usd = (v) => 'US$' + Number(v).toLocaleString('es-US', { maximumFractionDigits: 2 })
export const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone
export const two = (n) => String(n).padStart(2, '0')
export const types = {
  programs: 'programas',
  workouts: 'entrenamientos',
  recipes: 'recetas',
  articles: 'articulos',
}
export const pathOf = (type, id) => '/' + types[type] + '/' + id
export function Logo() {
  return (
    <span className="logo">
      <span>#</span>XqPUEDES
    </span>
  )
}
export function Link({ to, children, onClick, ...rest }) {
  const { go } = useApp()
  return (
    <a
      href={to}
      {...rest}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        e.preventDefault()
        onClick?.()
        go(to)
      }}
    >
      {children}
    </a>
  )
}
export function Spinner() {
  return (
    <div className="loading" role="status">
      <LoaderCircle className="spin" /> Un momento…
    </div>
  )
}
export function Button({ className = '', to, children, arrow = false, ...props }) {
  const Tag = to ? Link : 'button'
  return (
    <Tag to={to} className={'btn ' + className} {...props}>
      {children}
      {arrow && <ArrowRight size={18} />}
    </Tag>
  )
}
export function Title({ label, title, copy, children }) {
  return (
    <div className="page-title">
      <div>
        <small className="tag">{label}</small>
        <h1>{title}</h1>
        {copy && <p>{copy}</p>}
      </div>
      {children}
    </div>
  )
}
export function Modal({ children, close }) {
  const el = useRef(null)
  useEffect(() => {
    const d = el.current
    d.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      d.close()
      document.body.style.overflow = ''
    }
  }, [])
  return (
    <dialog
      ref={el}
      onCancel={close}
      onClick={(e) => {
        if (e.target === el.current) close()
      }}
    >
      <div className="modal">
        <button aria-label="Cerrar" className="circle close" onClick={close}>
          <X />
        </button>
        {children}
      </div>
    </dialog>
  )
}
export function Gate({ premium = false, children }) {
  const { user, login } = useApp()
  if (user && (!premium || user.active)) return children
  return (
    <section className="panel gate">
      <LockKeyhole size={28} />
      <h3>{premium ? 'Espacio para miembros' : 'Tu espacio personal'}</h3>
      <p>
        {premium
          ? 'Este contenido es exclusivo para miembros. Activa tu membresía para comenzar tu evolución.'
          : 'Inicia sesión para acceder a tu cuenta, tus objetivos y tu progreso.'}
      </p>
      <div className="row">
        {premium && (
          <Button to="/membresias" className="coral" arrow>
            Ver membresías
          </Button>
        )}
        {!user && (
          <Button onClick={() => login()} className={premium ? 'line' : ''}>
            <LogIn size={17} />
            Iniciar sesión
          </Button>
        )}
      </div>
    </section>
  )
}
export function Field({ label, children, options, area, ...props }) {
  return (
    <label className="field">
      {label}
      {children ||
        (options ? (
          <select {...props}>
            {options.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        ) : area ? (
          <textarea rows="4" {...props} />
        ) : (
          <input {...props} />
        ))}
    </label>
  )
}
export function Chips({ options, value, set, label = 'Categorías' }) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o}
          aria-pressed={value === o}
          className={value === o ? 'selected' : ''}
          onClick={() => set(o)}
        >
          {o}
        </button>
      ))}
    </div>
  )
}
export function Empty({ children, to, text }) {
  return (
    <div className="empty">
      <p>{children}</p>
      {to && (
        <Link className="inline" to={to}>
          {text}
          <ChevronRight size={16} />
        </Link>
      )}
    </div>
  )
}
export function useTask() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const hold = useRef(false)
  async function run(fn) {
    if (hold.current) return
    hold.current = true
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (e) {
      setError(
        e.message === 'Failed to fetch' ? 'No pudimos conectar. Comprueba tu conexión.' : e.message,
      )
    } finally {
      setBusy(false)
      hold.current = false
    }
  }
  return { busy, error, run, setError }
}
