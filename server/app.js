import { intervals } from './intervals.js'
import { features, logs, editor, auditTrail } from './features.js'
import express from 'express'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import { z } from 'zod'
import {
  token,
  digest,
  account,
  remember,
  clientUser,
  premium,
  production,
  preview,
  env,
  hash,
  now,
  active,
  id,
} from './config.js'
import { access, limit, checkOrigin, load, auth, admin } from './auth.js'
import {
  seed,
  getCatalog,
  publicCatalog,
  save,
  organize,
  resources,
  upgradeResources,
  defaults,
} from './catalog.js'
import { queue, deliver } from './mail.js'
import { billing, contact, sales, webhook, decide } from './payments.js'
import { coach } from './coach.js'
import { media, streamReady, validateStream } from './media.js'
import { fail } from './store.js'
export async function createApp(db, dev = false, provider = undefined) {
  await db.update('site', 'catalog', (c) => {
    if (!c) return seed
    const upgraded = upgradeResources(c)
    if (c.settings.portrait) {
      if (Object.keys(defaults).some((k) => !(k in c.settings)))
        return { ...c, settings: { ...defaults, ...c.settings } }
      return upgraded ? c : null
    }
    const settings = { ...seed.settings, ...c.settings }
    if (settings.hero === '/img/portada.webp') settings.hero = seed.settings.hero
    if (settings.modeGym === '/img/1552249.webp') settings.modeGym = seed.settings.modeGym
    return { ...c, settings }
  })
  const app = express()
  if (env.RENDER) app.set('trust proxy', 1)
  app.disable('x-powered-by')
  const cdn = [
    'https://videodelivery.net',
    'https://*.videodelivery.net',
    'https://*.cloudflarestream.com',
  ]
  app.use(
    helmet({
      contentSecurityPolicy: dev
        ? false
        : {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'"],
              mediaSrc: ["'self'", 'blob:', ...cdn],
              workerSrc: ["'self'", 'blob:'],
              connectSrc: ["'self'", ...cdn, 'https://upload.cloudflarestream.com'],
              frameSrc: ["'self'", 'https://www.youtube-nocookie.com', 'https://www.canva.com'],
              frameAncestors: ["'none'"],
              upgradeInsecureRequests: production ? [] : null,
            },
          },
      strictTransportSecurity: production ? undefined : false,
    }),
  )
  app.get('/api/health', async (req, res) => {
    await db.health()
    res.json({ ok: true })
  })
  app.post('/api/stripe/webhook', express.raw({ type: 'application/json' }), webhook(db, provider))
  app.use(
    '/api',
    limit(240),
    checkOrigin,
    cookieParser(),
    express.json({ limit: '80kb' }),
    load(db),
  )
  if (preview) {
    app.use('/api', (req, res, next) => {
      const path = req.path.toLowerCase().replace(/\/+$/, '')
      if (
        (path.startsWith('/auth/') && path !== '/auth/login') ||
        path === '/admin/invite' ||
        path === '/delete-account' ||
        (path.startsWith('/admin/users/') && path.endsWith('/' + hash(env.PREVIEW_MEMBER_EMAIL)))
      ) {
        fail(403, 'Esta función está reservada para cuentas reales. Usa los accesos de prueba.')
      }
      next()
    })
  }
  auditTrail(app, db)
  features(app, db)
  access(db, app)
  billing(app, db, auth, admin)
  media(app, db)
  coach(app, db)
  app.get('/api/state', async (req, res) =>
    res.json({
      catalog: publicCatalog(await getCatalog(db), active(req.user)),
      user: clientUser(req.user, req.key),
      config: {
        preview,
        temporary: preview && env.PREVIEW_STORAGE === 'memory',
        sales,
        ai: !!env.OPENAI_API_KEY,
        stream: streamReady(),
        support: env.SUPPORT_EMAIL,
        contact: await contact(db),
        manualSales: !preview && env.SALES_ENABLED === 'true',
      },
    }),
  )
  app.get('/api/content/:type/:id', async (req, res) => {
    const { type, id } = req.params
    if (!['workouts', 'programs', 'recipes', 'articles'].includes(type))
      fail(404, 'Sección no encontrada.')
    const item = (await getCatalog(db))[type].find((i) => i.id === id && i.published)
    if (!item) fail(404, 'Contenido no encontrado.')
    if (item.premium) premium(req.user)
    const { instructions, ingredients } = item
    res.json({
      instructions,
      ingredients,
      advice: item.advice,
      materials: item.materials,
      sessions: item.sessions,
      blocks: type === 'workouts' ? intervals(item) : undefined,
    })
  })
  app.post('/api/programs/:id', auth, async (req, res) => {
    const c = await getCatalog(db),
      pid = req.params.id
    if (!c.programs.some((p) => p.id === pid && p.published)) fail(404, 'Programa no disponible.')
    const { join } = z.object({ join: z.boolean() }).parse(req.body)
    const u = await db.update('users', req.user._id, (v) => {
      premium(v)
      if (v.programs.includes(pid) !== join)
        remember(
          v,
          (join ? 'Inscripción en ' : 'Salida de ') + c.programs.find((p) => p.id === pid).title,
        )
      v.programs = v.programs.filter((p) => p !== pid)
      v.enrollments ??= []
      if (join) {
        v.programs.unshift(pid)
        if (!v.enrollments.some((e) => e.id === pid))
          v.enrollments.unshift({ id: pid, since: now() })
      }
      return v
    })
    res.json(clientUser(u, req.key))
  })
  app.post('/api/complete', auth, limit(15), async (req, res) => {
    const { workout, minutes, requestId, zone, sets } = z
      .object({
        workout: id,
        sets: logs.default([]),
        minutes: z.number().int().positive(),
        requestId: z.uuid(),
        zone: z.string().max(60),
      })
      .parse(req.body)
    const w = (await getCatalog(db)).workouts.find((w) => w.id === workout && w.published)
    if (!w || minutes > w.minutes) fail(400, 'Revisa la sesión y su duración.')
    const u = await db.update('users', req.user._id, (v) => {
      premium(v)
      if (v.work.some((x) => x.requestId === requestId)) return
      let date
      try {
        date = new Intl.DateTimeFormat('sv-SE', { timeZone: zone }).format(now())
      } catch {
        fail(400, 'Zona horaria no válida.')
      }
      v.zone = zone
      v.drafts = (v.drafts || []).filter((d) => d.workout !== workout)
      v.work.unshift({ date, sets, at: now(), title: w.title, minutes, workout, requestId })
      return v
    })
    res.json(clientUser(u, req.key))
  })
  if (preview)
    app.post('/api/admin/trial', admin, limit(6), async (req, res) => {
      const name = 'Prueba ' + token().slice(0, 6)
      const email = name.toLowerCase().replace(' ', '-') + '@example.test'
      const password = token().slice(0, 24)
      const trial = account(email, name, await digest(password))
      await db.update('users', hash(email), (prior) => {
        if (prior) fail(409, 'Inténtalo nuevamente.')
        return { ...trial, verified: true, demo: true, buyerDemo: true }
      })
      res.json({ email, password })
    })
  app.get('/api/admin', editor, async (req, res) => {
    const catalog = await getCatalog(db)
    for (const workout of catalog.workouts) {
      if (
        !workout.blocks &&
        seed.workouts.some(
          (w) =>
            w.id === workout.id &&
            w.minutes === workout.minutes &&
            w.instructions === workout.instructions,
        )
      )
        workout.blocks = intervals(workout)
    }
    if (!req.user.admin) {
      const { plans, coupons, ...site } = catalog
      return res.json({ users: [], site, events: [] })
    }
    const popularity = {}
    const recent = now() - 30 * 86400000
    const users = (
      await db.list('users', {
        avatar: 0,
        password: 0,
        vault: 0,
        drafts: 0,
        outbox: 0,
        verification: 0,
        reset: 0,
      })
    ).map((u) => {
      for (const w of u.work)
        if (w.at >= recent) popularity[w.workout] = (popularity[w.workout] || 0) + 1
      return {
        uid: u._id,
        deleted: !!u.deleted,
        editor: !!u.editor,
        cancelled: u.cancelled,
        recent: u.work.some((w) => w.at >= recent),
        name: u.name,
        email: u.email,
        admin: u.admin,
        verified: u.verified,
        disabled: !!u.disabled,
        active: active(u),
        membership: u.membership,
        payments: u.payments,
        sessions: u.sessions.filter((s) => s.expires > now()).length,
        created: u.created,
        decisions: u.decisions || [],
        changes: u.changes || [],
        place: u.place,
        level: u.plan?.level,
        days: u.plan?.days,
        monthly: u.plan?.monthly,
        programs: u.programs,
        enrollments: u.enrollments || [],
        completed: u.work.length,
      }
    })
    res.json({
      users,
      popularity,
      events: (await db.read('audit', 'events'))?.entries || [],
      site: catalog,
    })
  })
  app.put('/api/admin/studio', admin, async (req, res) => {
    const { version, settings, cards } = z
      .object({
        version: z.int().positive(),
        settings: z.object({}).passthrough(),
        cards: z
          .array(
            z.object({
              type: z.enum(resources),
              id,
              title: z.string(),
              description: z.string(),
              image: z.string(),
            }),
          )
          .max(100),
      })
      .parse(req.body)
    await db.update('site', 'catalog', (c) => {
      if (c.version !== version) fail(409, 'El catálogo cambió. Recarga antes de publicar.')
      save(c, 'settings', settings)
      for (const { type, ...patch } of cards) {
        const current = c[type].find((r) => r.id === patch.id && r.published)
        if (!current) fail(409, 'Ficha no disponible.')
        save(c, type, { ...current, ...patch })
      }
      return c
    })
    res.json({ ok: true })
  })
  app.put('/api/admin/order/:type', editor, async (req, res) => {
    await db.update('site', 'catalog', (v) => organize(v, req.params.type, req.body))
    res.json({ ok: true })
  })
  app.put('/api/admin/content/:type', editor, async (req, res) => {
    if (!req.user.admin && !resources.includes(req.params.type)) fail(403, 'Edición restringida.')
    if (req.params.type === 'workouts' && req.body.video) await validateStream(req.body.video)
    const site = await db.update('site', 'catalog', (v) => {
      if (req.body.version !== undefined && req.body.version !== v.version)
        fail(409, 'El catálogo cambió. Cierra la ficha y actualiza la lista antes de editar.')
      return save(v, req.params.type, req.body)
    })
    res.json(req.user.admin ? site : { ok: true })
  })
  app.post('/api/admin/membership/:uid', admin, async (req, res) => {
    const { plans } = await getCatalog(db)
    const account = await db.update('users', id.parse(req.params.uid), (v) =>
      decide(v, req.body, req.user._id, plans),
    )
    await deliver(db, account)
    res.json({ ok: true })
  })
  app.post('/api/admin/users/:uid', admin, async (req, res) => {
    const action = z
      .enum(['disable', 'enable', 'logout', 'extend', 'cancel', 'editor', 'member'])
      .parse(req.body.action)
    const u = await db.update('users', id.parse(req.params.uid), (v) => {
      if (!v || v.admin || v.deleted) fail(403, 'No puedes modificar esta cuenta.')
      if (action === 'editor' || action === 'member') {
        if (!v.verified || v.disabled) fail(409, 'Activa y verifica primero la cuenta.')
        v.editor = action === 'editor'
        v.sessions = []
      }
      if (action === 'cancel') v.cancelled = now()
      if (action === 'disable' || action === 'logout') v.sessions = []
      if (action === 'disable' || action === 'enable') v.disabled = action === 'disable'
      if (['extend', 'cancel'].includes(action)) {
        if (!v.membership || !v.payments.some((p) => !p.refunded))
          fail(409, 'La cuenta no tiene una compra confirmada.')
        if (action === 'extend' && (!active(v) || !v.membership.end))
          fail(409, 'Solo puedes ampliar un plan activo de duración limitada.')
        v.membership.end = action === 'extend' ? v.membership.end + 7 * 86400000 : now()
      }
      if (['extend', 'cancel'].includes(action)) {
        const paid = v.payments.find((p) => p.id === v.membership.payment)
        if (paid?.override) paid.override = { ...v.membership }
      }
      queue(v, action === 'extend' || action === 'cancel' ? 'changed' : 'security')
      return v
    })
    await deliver(db, u)
    res.json({ ok: true })
  })
  app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no encontrada.' }))
  if (dev) {
    if (production) throw Error('Modo de desarrollo no permitido')
    const vite = await import('vite')
    app.use(
      (await vite.createServer({ server: { middlewareMode: true }, appType: 'spa' })).middlewares,
    )
  } else {
    app.use(express.static('dist'))
    app.get('/{*rest}', (req, res) => res.sendFile('index.html', { root: 'dist' }))
  }
  app.use((err, req, res, next) => {
    if (err instanceof z.ZodError)
      return res.status(400).json({
        error:
          'Comprueba los datos del formulario. Campo incorrecto: ' +
          (err.issues[0]?.path?.join('.') || 'valor'),
      })
    if (err.type === 'entity.too.large')
      return res.status(413).json({ error: 'Archivo demasiado grande.' })
    if (err.type === 'entity.parse.failed')
      return res.status(400).json({ error: 'Solicitud no válida.' })
    if (!err.status) console.error(req.path.split('/').slice(0, 3).join('/'), err.name)
    res
      .status(err.status || 500)
      .json({ error: err.status ? err.message : 'Servicio no disponible. Inténtalo más tarde.' })
  })
  return app
}
