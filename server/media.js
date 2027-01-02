import { editor } from './features.js'
import express from 'express'
import sharp from 'sharp'
import { env, base, premium, token, clientUser, now, day, session } from './config.js'
import { auth, admin, limit } from './auth.js'
import { getCatalog, resources } from './catalog.js'
import { fail } from './store.js'
import { queue, deliver } from './mail.js'

export const streamReady = () => !!(env.CF_ACCOUNT_ID && env.CF_STREAM_TOKEN)
async function stream(path, body) {
  if (!streamReady()) fail(503, 'Conecta Cloudflare Stream para subir y reproducir vídeos.')
  const r = await fetch(
    'https://api.cloudflare.com/client/v4/accounts/' + env.CF_ACCOUNT_ID + '/stream/' + path,
    {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: 'Bearer ' + env.CF_STREAM_TOKEN,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    },
  )
  const data = await r.json()
  if (!r.ok || !data.success)
    fail(502, 'No se pudo preparar el vídeo. Revisa la configuración de Stream.')
  return data.result
}
export async function validateStream(uid) {
  if (!uid) return
  if (!/^[a-f0-9]{32}$/.test(uid)) fail(400, 'Identificador de vídeo inválido.')
  const record = await stream(uid)
  if (!record.requireSignedURLs) fail(409, 'Activa las URL firmadas del vídeo antes de vincularlo.')
}
export function media(app, db) {
  app.post(
    '/api/admin/material',
    editor,
    limit(15),
    express.raw({
      type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
      limit: '6mb',
    }),
    async (req, res) => {
      if (!Buffer.isBuffer(req.body)) fail(400, 'Elige un PDF o una imagen JPG, PNG o WebP.')
      const pdf = !!req.is('application/pdf')
      let file = req.body
      if (pdf) {
        if (file.subarray(0, 5).toString() !== '%PDF-' || !file.subarray(-2048).includes('%%EOF'))
          fail(400, 'El PDF está incompleto o no es válido.')
      } else {
        try {
          file = await sharp(file, { limitInputPixels: 32000000 })
            .rotate()
            .resize(1920, 1920, { fit: 'inside', withoutEnlargement: true })
            .webp({ quality: 88 })
            .toBuffer()
        } catch {
          fail(400, 'No se pudo leer la imagen.')
        }
      }
      const key = token()
      const type = pdf ? 'PDF' : 'Imagen'
      await db.update('images', key, () => ({ material: type, data: file.toString('base64') }))
      res.json({ type, href: '/api/materials/' + key })
    },
  )
  app.get('/api/materials/:key', async (req, res) => {
    if (!/^[a-f0-9]{64}$/.test(req.params.key)) fail(404, 'Material no encontrado.')
    if (!req.user?.admin && !req.user?.editor) {
      const catalog = await getCatalog(db)
      const items = [...catalog.workouts, ...catalog.programs].filter(
        (i) => i.published && i.materials?.some((m) => m.href === req.path),
      )
      if (!items.length) fail(404, 'Material no encontrado.')
      if (items.every((i) => i.premium)) premium(req.user)
    }
    const file = await db.read('images', req.params.key)
    if (!file?.material) fail(404, 'Material no encontrado.')
    res
      .set('Content-Security-Policy', "default-src 'none'; frame-ancestors 'self'")
      .set('X-Frame-Options', 'SAMEORIGIN')
      .set('Content-Disposition', 'inline')
      .type(file.material === 'PDF' ? 'application/pdf' : 'image/webp')
      .send(Buffer.from(file.data, 'base64'))
  })
  app.post('/api/admin/video', editor, async (req, res) => {
    const result = await stream('direct_upload', {
      maxDurationSeconds: 7200,
      requireSignedURLs: true,
      allowedOrigins: [new URL(base).hostname],
    })
    res.json(result)
  })
  app.get('/api/play/:id', auth, limit(30), async (req, res) => {
    premium(req.user)
    const w = (await getCatalog(db)).workouts.find((w) => w.id === req.params.id && w.published)
    if (!w?.video) fail(404, 'Esta sesión aún no tiene vídeo.')
    let alert = false
    const user = await db.update('users', req.user._id, (u) => {
      premium(u)
      if (!session(req, u)) fail(401, 'Sesión finalizada.')
      const other = u.playback
      alert =
        other &&
        other.key !== req.key &&
        other.at > now() - 600000 &&
        (!u.alerted || u.alerted < now() - day)
      if (alert) {
        queue(u, 'security')
        u.alerted = now()
      }
      u.playback = { at: now(), key: req.key }
      return u
    })
    if (alert) await deliver(db, user)
    const result = await stream(w.video + '/token', {
      exp: Math.min(
        Math.floor((req.user.membership.end || Infinity) / 1000),
        Math.floor(Date.now() / 1000) + 600,
      ),
      downloadable: false,
    })
    res.json({ url: 'https://videodelivery.net/' + result.token + '/manifest/video.m3u8' })
  })
  const raw = express.raw({ type: ['image/png', 'image/jpeg', 'image/webp'], limit: '6mb' })
  for (const avatar of [true, false])
    app.post(
      avatar ? '/api/avatar' : '/api/admin/image',
      avatar ? auth : editor,
      limit(12),
      raw,
      async (req, res) => {
        if (!Buffer.isBuffer(req.body)) fail(400, 'Sube un archivo JPG, PNG o WebP.')
        let data
        try {
          const size = avatar ? 280 : 1920
          data = (
            await sharp(req.body, { limitInputPixels: 32000000 })
              .rotate()
              .resize(size, size, { fit: avatar ? 'cover' : 'inside', withoutEnlargement: true })
              .webp({ quality: 84 })
              .toBuffer()
          ).toString('base64')
        } catch {
          fail(400, 'No se pudo leer la imagen.')
        }
        const key = token()
        if (avatar) {
          const u = await db.update('users', req.user._id, (v) => ({
            ...v,
            avatar: data,
            photo: '/api/avatar/' + key,
          }))
          return res.json(clientUser(u, req.key))
        }
        await db.update('images', key, () => ({ data }))
        res.json({ image: '/api/images/' + key })
      },
    )
  app.get('/api/avatar/:key', auth, (req, res) => {
    if (req.user.photo !== req.path) fail(404, 'Imagen no encontrada.')
    res.type('webp').send(Buffer.from(req.user.avatar, 'base64'))
  })
  app.get('/api/images/:key', async (req, res) => {
    if (!req.user?.admin && !req.user?.editor) {
      const c = await getCatalog(db)
      const visible =
        Object.values(c.settings).includes(req.path) ||
        resources.some((type) => c[type].some((r) => r.published && r.image === req.path))
      if (!visible) fail(404, 'Imagen no encontrada.')
    }
    const img = await db.read('images', req.params.key)
    if (!img || img.material) fail(404, 'Imagen no encontrada.')
    res.set('Cache-Control', 'private,no-store').type('webp').send(Buffer.from(img.data, 'base64'))
  })
}
