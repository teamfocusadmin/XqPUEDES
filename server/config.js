import { summary } from './private.js'
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { existsSync } from 'node:fs'
import { z } from 'zod'
import { fail } from './store.js'

if (process.env.NODE_ENV !== 'test' && existsSync('.env') && !process.env.RENDER)
  process.loadEnvFile()
export const env = process.env
export const production = env.NODE_ENV === 'production' || !!env.RENDER
export const port = Number(env.PORT || 3000)
export const preview = env.PREVIEW_MODE === 'true'
if (preview) {
  const credentials = [env.PREVIEW_ADMIN_PASSWORD, env.PREVIEW_MEMBER_PASSWORD]
  if (
    credentials.some((v) => !v || v.length < 20) ||
    credentials[0] === credentials[1] ||
    !/^[A-Z2-7]{32}$/.test(env.PREVIEW_TOTP_SECRET || '') ||
    env.PREVIEW_ADMIN_EMAIL !== 'admin@example.test' ||
    env.PREVIEW_MEMBER_EMAIL !== 'socia@example.test'
  )
    throw Error('Faltan credenciales de demostración.')
  if (
    env.SALES_ENABLED === 'true' ||
    env.REFUNDS_ENABLED === 'true' ||
    env.STRIPE_SECRET_KEY ||
    env.RESEND_API_KEY
  )
    throw Error('La demostración no permite pagos ni envíos reales.')
}
export const base = new URL(env.RENDER_EXTERNAL_URL || env.BASE_URL || 'http://localhost:' + port)
  .origin
if (
  production &&
  (!base.startsWith('https://') ||
    (!preview && (!env.RESEND_API_KEY || !env.MAIL_FROM)) ||
    !env.SUPPORT_EMAIL)
)
  throw Error('Configura HTTPS, dominio y correo transaccional')
export const token = () => randomBytes(32).toString('hex')
export const hash = (v) => createHash('sha256').update(v).digest('hex')
export const email = z.string().trim().toLowerCase().email().max(180)
// A separate, operator-provisioned account for the hosted preview.
export const teamEmail =
  preview && env.PREVIEW_TEAM_EMAIL ? email.parse(env.PREVIEW_TEAM_EMAIL) : null
if (
  teamEmail &&
  ([env.PREVIEW_ADMIN_EMAIL, env.PREVIEW_MEMBER_EMAIL].includes(teamEmail) ||
    !/^[a-f0-9]{64}:[a-f0-9]{128}$/.test(env.PREVIEW_TEAM_PASSWORD_HASH || '') ||
    !/^[A-Z2-7]{32}$/.test(env.PREVIEW_TEAM_TOTP_SECRET || '') ||
    env.PREVIEW_TEAM_TOTP_SECRET === env.PREVIEW_TOTP_SECRET)
)
  throw Error('Revisa las credenciales independientes del equipo.')

export function isTeamAccount(u) {
  return !!(teamEmail && u?.teamPreview && u.email === teamEmail && u.admin && u.demo)
}
export const pass = z.string().min(10).max(128)
export const name = z.string().trim().min(2).max(65)
export const id = z.string().regex(/^[a-zA-Z0-9-]{1,72}$/)
export const line = z.string().trim().max(180)
export const photo = z.string().regex(/^\/(?:img\/[a-z0-9-]+\.webp|api\/images\/[a-f0-9]{64})$/)
export const now = () => Date.now()
export const day = 86400000
export const active = (u) =>
  !!u?.verified &&
  !u.disabled &&
  !!u.membership &&
  ((u.membership.plan === 'imparable' && u.membership.end === null) ||
    (Number.isFinite(u.membership.end) && u.membership.end > now()))
export function premium(u) {
  if (!active(u))
    fail(
      403,
      'Este contenido es exclusivo para miembros. Activa tu membresía para comenzar tu evolución.',
    )
}
export const digest = async (password, salt = token()) =>
  salt +
  ':' +
  (
    await promisify(scrypt)(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 })
  ).toString('hex')
export async function matches(password, value) {
  const test = await digest(password, value?.split(':')[0])
  return !!value && timingSafeEqual(Buffer.from(test), Buffer.from(value))
}
export function account(email, name, password) {
  return {
    email,
    name,
    password,
    verified: false,
    admin: false,
    created: now(),
    goal: 'Sentirme más fuerte',
    place: 'Casa',
    preferences: '',
    photo: '',
    sessions: [],
    work: [],
    programs: [],
    payments: [],
    outbox: [],
    zone: 'UTC',
  }
}
export function session(req, user) {
  return user?.sessions.find((s) => s.key === req.key && s.expires > now() && !user.disabled)
}
export function clientUser(u, key) {
  if (!u) return null
  const {
    name,
    email,
    created,
    admin,
    verified,
    goal,
    place,
    preferences,
    zone,
    photo,
    work,
    programs,
    enrollments,
    membership,
    payments,
  } = u
  return {
    name,
    email,
    created,
    admin,
    verified,
    goal,
    place,
    preferences,
    zone,
    photo,
    work,
    programs,
    enrollments,
    membership,
    payments,
    active: active(u),
    plan: u.plan,
    private: summary(u),
    drafts: u.drafts || [],
    editor: !!u.editor,
    demo: !!u.demo,
    buyerDemo: preview && !!u.buyerDemo,
    sessions: u.sessions
      .filter((s) => s.expires > now())
      .map(({ id, label, since, key: k }) => ({ id, label, since, current: k === key })),
  }
}

export function remember(user, title) {
  user.changes = [{ at: now(), title }, ...(user.changes || [])].slice(0, 100)
}
