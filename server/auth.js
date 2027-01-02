import { TOTP, Secret } from 'otpauth'
import { randomInt } from 'node:crypto'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import {
  account,
  remember,
  digest,
  matches,
  email,
  name,
  pass,
  token,
  hash,
  now,
  day,
  session,
  active,
  clientUser,
  production,
  preview,
  isTeamAccount,
  line,
  base,
} from './config.js'
import { getCatalog } from './catalog.js'
import { fail } from './store.js'
import { send, queue, deliver } from './mail.js'
const cookie = production ? '__Host-xqp' : 'xqp'
const opts = { httpOnly: true, sameSite: 'lax', secure: production, path: '/' }
const credentials = z.object({ email, password: pass })
export function checkOrigin(req, res, next) {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    if (
      req.get('X-XQP') !== 'web' ||
      (req.headers.origin &&
        req.headers.origin !== base &&
        (production || req.headers.origin !== 'http://' + req.get('host')))
    )
      fail(403, 'Origen no permitido.')
  }
  res.set('Cache-Control', 'private, no-store')
  next()
}
export const limit = (max, ms = 60000) =>
  rateLimit({
    windowMs: ms,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Demasiados intentos. Vuelve a intentarlo en unos minutos.' },
  })
export const auth = (req, res, next) => {
  if (!req.user) fail(401, 'Inicia sesión para continuar.')
  next()
}
export const admin = (req, res, next) => {
  if (!req.user?.admin) fail(403, 'Acceso restringido.')
  next()
}
export const load = (db) => async (req, res, next) => {
  const [uid, secret] = (req.cookies[cookie] || '').split('.')
  if (secret && /^[a-f0-9]{64}$/.test(uid)) {
    req.key = hash(secret)
    const u = await db.read(
      'users',
      uid,
      req.path.startsWith('/avatar/')
        ? undefined
        : { avatar: 0, password: 0, verification: 0, reset: 0 },
    )
    if (session(req, u) && (!u.teamPreview || isTeamAccount(u))) {
      const c = await db.read('site', 'catalog', { plans: 1 })
      const max = active(u) ? c.plans.find((p) => p.id === u.membership.plan)?.devices || 1 : 2
      if (
        u.sessions
          .filter((s) => s.expires > now())
          .slice(0, max)
          .some((s) => s.key === req.key)
      )
        req.user = u
    }
  }
  next()
}
export function access(db, app) {
  const authLimit = limit(35, 15 * 60000)
  app.use('/api/auth', authLimit)
  async function issue(address, kind, newUser) {
    const secret = token(),
      field = kind === 'verify' ? 'verification' : 'reset'
    let issued = false
    const u = await db.update('users', hash(address), (current) => {
      issued = false
      if ((current && newUser && current.verified) || current?.disabled) return
      if (current && newUser && kind === 'invite') fail(409, 'Cuenta ya registrada.')
      const v = current || newUser
      if (!v || v[field]?.sent > now() - 60000 || (kind === 'verify' && v.verified)) return
      // A reset link always proves mailbox control. Unverified re-registrations
      // replace the pending password and verification token together.
      if (newUser) {
        v.password = newUser.password
        v.name = newUser.name
      }
      v[field] = {
        key: hash(secret),
        expires: now() + (kind === 'verify' ? day : 1800000),
        sent: now(),
      }
      issued = true
      return v
    })
    if (issued) await send(address, u.name, kind, '/cuenta#' + field + '=' + u._id + '.' + secret)
  }
  app.post('/api/auth/register', async (req, res) => {
    const data = credentials.extend({ name }).parse(req.body)
    await issue(data.email, 'verify', account(data.email, data.name, await digest(data.password)))
    res.json({ ok: true })
  })
  app.post('/api/admin/invite', admin, async (req, res) => {
    const data = z.object({ email, name }).parse(req.body)
    if (await db.read('users', hash(data.email))) fail(409, 'Cuenta ya registrada.')
    await issue(data.email, 'invite', account(data.email, data.name, null))
    res.json({ ok: true })
  })
  for (const path of ['forgot', 'resend'])
    app.post('/api/auth/' + path, async (req, res) => {
      await issue(email.parse(req.body.email), path === 'forgot' ? 'reset' : 'verify')
      res.json({ ok: true })
    })
  app.post('/api/auth/confirm', async (req, res) => {
    const { value, type, password } = z
      .object({
        value: z.string().regex(/^[a-f0-9]{64}\.[a-f0-9]{64}$/),
        type: z.enum(['verification', 'reset']),
        password: pass.optional(),
      })
      .parse(req.body)
    const [uid, s] = value.split('.')
    const pw = type === 'reset' ? await digest(pass.parse(password)) : null
    const pending = await db.read('users', uid)
    if (type === 'verification' && !(await matches(pass.parse(password), pending?.password)))
      fail(400, 'Escribe la contraseña que usaste al registrarte.')
    const u = await db.update('users', uid, (v) => {
      if (pending?.password !== v?.password) fail(409, 'Solicita un enlace nuevo.')
      const ticket = v?.[type]
      if (!ticket || v.disabled || ticket.key !== hash(s) || ticket.expires <= now())
        fail(400, 'El enlace ya se utilizó o ha caducado. Solicita otro.')
      v.verified = true
      delete v.verification
      delete v.reset
      if (pw) {
        delete v.challenge
        v.password = pw
        v.sessions = []
        queue(v, 'security')
      }
      return v
    })
    if (pw) await deliver(db, u)
    res.json({ email: u.email })
  })
  app.post('/api/auth/login', async (req, res) => {
    const data = credentials
      .extend({ replace: z.boolean().optional(), otp: z.string().max(8).optional() })
      .parse(req.body)
    const uid = hash(data.email),
      v = await db.read('users', uid)
    if (
      !(await matches(data.password, v?.password)) ||
      v.disabled ||
      (v.teamPreview && !isTeamAccount(v))
    )
      fail(401, 'Los datos de acceso no son correctos.')
    if (!v.verified) fail(403, 'Verifica primero tu correo electrónico.')
    const requires =
      (v.admin || v.editor) && (production || preview || process.env.ADMIN_2FA === 'true')
    if (preview && requires && !data.otp) return res.json({ challenge: true, authenticator: true })
    if (requires && !data.otp) {
      if (!v.challenge || v.challenge.sent < now() - 60000) {
        const otp = String(randomInt(100000, 1000000))
        await db.update('users', uid, (u) => ({
          ...u,
          challenge: { key: hash(otp), sent: now(), tries: 0 },
        }))
        await send(v.email, v.name, 'otp', '/cuenta', null, token(), otp)
      }
      return res.json({ challenge: true })
    }
    let invalidCode = false
    const c = await getCatalog(db),
      s = token(),
      ua = req.get('user-agent') || ''
    const label =
      (ua.match(/iPhone|iPad|Android|Windows|Macintosh|Linux/)?.[0] || 'Equipo') +
      ' · ' +
      (ua.match(/Edg|Firefox|Chrome|Safari/)?.[0] || 'Navegador')
    const u = await db.update('users', uid, (w) => {
      if (w.disabled || w.password !== v.password || w.admin !== v.admin || w.editor !== v.editor)
        fail(401, 'Vuelve a iniciar sesión.')
      invalidCode = false
      if (requires && preview) {
        const key = isTeamAccount(w)
          ? process.env.PREVIEW_TEAM_TOTP_SECRET
          : process.env.PREVIEW_TOTP_SECRET
        const totp = new TOTP({ secret: Secret.fromBase32(key) })
        const timestamp = now()
        const delta = totp.validate({ token: data.otp, timestamp, window: 1 })
        const step = Math.floor(timestamp / 30000) + delta
        if (delta === null || step <= (w.lastTotpStep || 0))
          fail(401, 'Código incorrecto o ya usado. Introduce uno nuevo.')
        w.lastTotpStep = step
      } else if (requires) {
        if (
          !w.challenge ||
          w.challenge.sent < now() - 300000 ||
          w.challenge.tries >= 5 ||
          hash(data.otp) !== w.challenge.key
        ) {
          invalidCode = true
          if (!w.challenge || w.challenge.tries >= 5) return
          w.challenge.tries++
          return w
        }
        // Consume the challenge only when this write also creates the session.
        delete w.challenge
      }
      const max = active(w) ? c.plans.find((p) => p.id === w.membership.plan)?.devices || 1 : 2
      w.sessions = w.sessions.filter((x) => x.expires > now() && x.key !== req.key)
      if (w.sessions.length >= max && !data.replace)
        fail(409, 'Has alcanzado el límite de equipos permitidos para esta cuenta.')
      if (w.sessions.length || data.replace) queue(w, 'security')
      if (data.replace) w.sessions = []
      w.sessions.unshift({
        label,
        key: hash(s),
        id: token(),
        since: now(),
        expires: now() + 30 * day,
      })
      return w
    })
    if (invalidCode) fail(401, 'Código incorrecto o caducado. Vuelve a entrar para solicitar otro.')
    res.cookie(cookie, uid + '.' + s, { ...opts, maxAge: 30 * day }).json(clientUser(u, hash(s)))
    await deliver(db, u)
  })
  app.post('/api/logout', async (req, res) => {
    if (req.user)
      await db.update('users', req.user._id, (u) => {
        u.sessions = u.sessions.filter((s) => s.key !== req.key)
        return u
      })
    res.clearCookie(cookie, opts).json({ ok: true })
  })
  app.delete('/api/sessions/:id', auth, async (req, res) => {
    const u = await db.update('users', req.user._id, (v) => {
      v.sessions = v.sessions.filter((s) => s.id !== req.params.id)
      return v
    })
    res.json(clientUser(session(req, u) ? u : null, req.key))
  })
  app.patch('/api/account', auth, async (req, res) => {
    const profile = z
      .object({
        name,
        goal: line,
        preferences: line,
        place: z.enum(['Casa', 'Gimnasio', 'Aire libre']),
        zone: z
          .string()
          .max(60)
          .refine((t) => {
            try {
              new Intl.DateTimeFormat('es', { timeZone: t })
              return true
            } catch {
              return false
            }
          }),
      })
      .parse(req.body)
    const u = await db.update('users', req.user._id, (v) => {
      const labels = {
        goal: 'objetivo',
        place: 'modalidad',
        preferences: 'preferencias',
        zone: 'zona horaria',
        name: 'nombre',
      }
      const fields = Object.keys(labels).filter((k) => k in profile && v[k] !== profile[k])
      if (fields.length) remember(v, 'Actualizó ' + fields.map((k) => labels[k]).join(', '))
      return { ...v, ...profile }
    })
    res.json(clientUser(u, req.key))
  })
}
