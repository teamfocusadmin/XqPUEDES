import { intervals } from './intervals.js'
import express from 'express'
import sharp from 'sharp'
import { z } from 'zod'
import { auth, admin, limit } from './auth.js'
import { fail } from './store.js'
import {
  now,
  day,
  id,
  token,
  line,
  clientUser,
  premium,
  session,
  pass,
  matches,
  account,
  remember,
} from './config.js'
import { health, seal, checkKey } from './private.js'
import { getCatalog } from './catalog.js'
import { refund } from './payments.js'

const metric = z.number().positive().max(650).optional()
const measurements = z
  .object({ kg: metric, waist: metric, hip: metric, arm: metric })
  .refine((m) => Object.values(m).some(Boolean))
const profile = z.object({
  goal: line.min(1),
  place: z.enum(['Casa', 'Gimnasio', 'Aire libre']),
  preferences: line,
  level: z.enum(['Principiante', 'Intermedio', 'Avanzado']),
  gear: line,
  days: z
    .array(z.int().min(0).max(6))
    .min(1)
    .max(7)
    .refine((a) => new Set(a).size === a.length),
  monthly: z.int().min(1).max(31),
  consent: z.boolean(),
  age: z.int().min(1).max(120).optional(),
  height: z.number().min(50).max(260).optional(),
  kg: metric,
  limits: line.optional(),
})
export const logs = z
  .array(
    z.object({
      index: z.int().min(0).max(99),
      set: z.int().min(1).max(20),
      reps: z.int().min(0).max(500),
      kg: z.number().min(0).max(1000),
      alternate: z.boolean(),
    }),
  )
  .max(200)
export const editor = (req, res, next) =>
  req.user?.editor || req.user?.admin ? next() : fail(403, 'Acceso restringido.')
export function features(app, db) {
  checkKey()
  async function save(req, res, change) {
    const u = await db.update('users', req.user._id, (v) => {
      if (!session(req, v)) fail(401, 'Vuelve a entrar.')
      change(v)
      return v
    })
    res.json(clientUser(u, req.key))
  }
  app.post('/api/profile', auth, async (req, res) => {
    const {
      goal,
      place,
      preferences,
      days,
      level,
      gear,
      monthly,
      age,
      height,
      kg,
      limits,
      consent,
    } = profile.parse(req.body)
    if (!consent && (age || height || kg || limits))
      fail(400, 'Para guardar datos físicos debes autorizar su uso.')
    await save(req, res, (u) => {
      remember(
        u,
        'Plan personal · ' +
          level +
          ' · ' +
          place +
          ' · ' +
          days.length +
          ' días por semana · ' +
          monthly +
          ' sesiones al mes',
      )
      Object.assign(u, { goal, place, preferences, plan: { days, level, gear, monthly } })
      if (consent) {
        const h = health(u)
        if (kg) h.measurements.unshift({ kg, at: now(), id: token() })
        u.vault = seal(u._id, { ...h, age, height, limits, consented: h.consented || now() })
      } else if (u.vault)
        fail(409, 'Retira el consentimiento en Privacidad antes de cambiar esta opción.')
    })
  })
  app.post('/api/measurements', auth, async (req, res) => {
    const item = measurements.parse(req.body)
    await save(req, res, (u) => {
      const h = health(u)
      if (!h.consented) fail(403, 'Autoriza primero el registro de datos físicos.')
      h.measurements.unshift({ ...item, id: token(), at: now() })
      u.vault = seal(u._id, h)
    })
  })
  app.post(
    '/api/progress-photo',
    auth,
    limit(8),
    express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '6mb' }),
    async (req, res) => {
      if (!health(req.user).consented) fail(403, 'Falta consentimiento.')
      if (!Buffer.isBuffer(req.body)) fail(400, 'Formato no admitido.')
      const pic = await sharp(req.body, { limitInputPixels: 32000000 })
        .rotate()
        .resize(800, 800, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 77 })
        .toBuffer()
        .catch(() => null)
      if (!pic || pic.length > 370000) fail(400, 'Elige otra foto de menor resolución.')
      await save(req, res, (u) => {
        const h = health(u)
        if (!h.consented || h.photos.length >= 8)
          fail(409, 'Revisa tu consentimiento o elimina una foto. Máximo ocho.')
        h.photos.unshift({ id: token(), at: now(), data: pic.toString('base64') })
        u.vault = seal(u._id, h)
      })
    },
  )
  app.get('/api/progress-photo/:id', auth, (req, res) => {
    const photo = health(req.user).photos.find((p) => p.id === req.params.id)
    if (!photo) fail(404, 'Foto no encontrada.')
    res.type('webp').send(Buffer.from(photo.data, 'base64'))
  })
  app.delete('/api/private/:item', auth, async (req, res) =>
    save(req, res, (u) => {
      if (req.params.item === 'all') {
        delete u.vault
        return
      }
      const h = health(u)
      for (const k of ['measurements', 'photos'])
        h[k] = h[k].filter((m) => m.id !== req.params.item)
      u.vault = seal(u._id, h)
    }),
  )
  app.post('/api/delete-account', auth, limit(4), async (req, res) => {
    const u = await db.read('users', req.user._id)
    if (!(await matches(pass.parse(req.body.password), u.password)))
      fail(403, 'Contraseña incorrecta.')
    await db.update('users', u._id, (v) => {
      if (!session(req, v) || v.admin || v.editor || v.password !== u.password)
        fail(403, 'No se puede eliminar esta cuenta.')
      return {
        ...account('', 'Cuenta eliminada', null),
        disabled: true,
        deleted: now(),
        customer: v.customer,
        payments: v.payments.map(({ receipt, ...p }) => p),
      }
    })
    res.json({ ok: true })
  })
  app.put('/api/routine/:id', auth, async (req, res) => {
    premium(req.user)
    const w = (await getCatalog(db)).workouts.find((w) => w.id === req.params.id && w.published)
    if (!w) fail(404, 'Sesión no disponible.')
    const draft = z
      .object({
        index: z.int().min(0).max(99),
        set: z.int().min(1).max(20),
        rest: z.boolean(),
        remaining: z.int().min(0).max(7200),
        alternate: z.boolean(),
        logs,
        requestId: z.uuid(),
      })
      .nullable()
      .parse(req.body.draft)
    await save(req, res, (u) => {
      premium(u)
      if (draft) {
        const block = intervals(w)[draft.index]
        if (
          !block ||
          draft.set > block.sets ||
          (draft.rest && draft.set === block.sets) ||
          draft.remaining > (draft.rest ? block.rest : block.seconds)
        )
          fail(409, 'La sesión ha cambiado. Reinicia el entrenamiento.')
      }
      if (draft && u.work.some((s) => s.requestId === draft.requestId)) return
      u.drafts = (u.drafts || []).filter((x) => x.workout !== w.id)
      if (draft) u.drafts.unshift({ ...draft, workout: w.id })
      u.drafts = u.drafts.slice(0, 10)
    })
  })
  app.post('/api/admin/refund', admin, limit(5), async (req, res) => {
    const { uid, payment } = z.object({ uid: id, payment: line.min(1) }).parse(req.body)
    await refund(db, uid, payment)
    res.json({ ok: true })
  })
}
export function auditTrail(app, db) {
  app.use('/api/admin', (req, res, next) => {
    if (req.method !== 'GET' && (req.user?.admin || req.user?.editor)) {
      const clean = (v) => (typeof v === 'string' && /^[a-zA-Z0-9-]{1,72}$/.test(v) ? v : '')
      const record = {
        at: now(),
        actor: req.user._id,
        action: clean(req.body?.action) || clean(req.path.split('/')[1]),
        resource: clean(req.path.split('/')[2]) || clean(req.body?.id) || clean(req.body?.uid),
      }
      res.on('finish', () =>
        db
          .update('audit', 'events', (old) => ({
            entries: [{ ...record, status: res.statusCode }, ...(old?.entries || [])].slice(0, 500),
          }))
          .catch(() => console.warn('No se pudo escribir la auditoría')),
      )
    }
    next()
  })
}
