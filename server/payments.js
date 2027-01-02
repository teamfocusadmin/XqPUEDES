import Stripe from 'stripe'
import { z } from 'zod'
import { base, env, id, now, active, hash, preview, token } from './config.js'
import { fail } from './store.js'
import { getCatalog } from './catalog.js'
import { queue, deliver } from './mail.js'
const stripe = env.STRIPE_SECRET_KEY ? new Stripe(env.STRIPE_SECRET_KEY) : null
export const sales = !!(stripe && env.STRIPE_WEBHOOK_SECRET && env.SALES_ENABLED === 'true')
export function quote(c, plan, code) {
  const p = c.plans.find((i) => i.id === plan && i.published)
  if (!p) fail(404, 'Membresía no disponible.')
  const coupon =
    code &&
    c.coupons.find(
      (d) =>
        d.published &&
        d.code === code.trim().toUpperCase() &&
        Date.parse(d.until + 'T23:59:59Z') > now(),
    )
  if (code && !coupon) fail(400, 'Código no válido o caducado.')
  const amount = Math.round(p.price * (100 - (coupon?.percent || 0)))
  return { plan: p.id, title: p.title, months: p.months, amount }
}
export function addMonths(start, count) {
  if (!count) return null
  const d = new Date(start),
    date = d.getUTCDate()
  d.setUTCDate(1)
  d.setUTCMonth(d.getUTCMonth() + count + 1)
  d.setUTCDate(0)
  d.setUTCDate(Math.min(date, d.getUTCDate()))
  return d.getTime()
}
export function recordPayment(u, p) {
  if (u.payments.some((x) => x.id === p.id)) return
  u.payments.unshift({ ...p, review: 'waiting' })
  queue(u, 'received')
  return u
}
function grant(u, p) {
  const prior = u.membership
  const start = p.approvedAt ?? p.at
  if (prior && !prior.end) return
  u.membership = {
    plan: p.plan,
    title: p.title,
    payment: p.id,
    start: prior?.plan === p.plan && prior.end > start ? prior.start : start,
    end: addMonths(Math.max(prior?.end || 0, start), p.months),
  }
}
export function decide(u, data, actor, plans) {
  if (!u || u.deleted || u.admin || u.disabled || !u.verified)
    fail(409, 'La cuenta no está disponible para esta operación.')
  const { action, payment, plan, reason } = z
    .object({
      action: z.enum(['approve', 'reject', 'change']),
      payment: z.string().min(1).max(150),
      plan: id.optional(),
      reason: z.string().trim().max(240).default(''),
    })
    .parse(data)
  const paid = u.payments.find((p) => p.id === payment)
  if (!paid || paid.refunded || paid.pending) fail(409, 'Este cobro no está disponible.')
  if (action !== 'approve' && reason.length < 4) fail(400, 'Indica el motivo de la decisión.')
  const at = now()
  const from = u.membership?.title || 'Sin plan'
  if (action === 'change') {
    const target = plans.find((p) => p.id === plan && p.published)
    if (
      !active(u) ||
      u.membership.payment !== payment ||
      !target ||
      target.id === u.membership.plan ||
      data.current !== u.membership.plan ||
      (paid.review && paid.review !== 'approved')
    )
      fail(409, 'Actualiza la ficha y comprueba la membresía activa.')
    u.membership = {
      payment,
      plan: target.id,
      title: target.title,
      start: at,
      end: addMonths(at, target.months),
    }
    paid.override = { ...u.membership }
    queue(u, 'changed')
  } else {
    if (paid.review !== 'waiting') fail(409, 'El pago ya fue revisado.')
    paid.reviewedAt = at
    if (action === 'approve') {
      if (active(u) && !u.membership.end) fail(409, 'La cuenta ya tiene acceso sin vencimiento.')
      paid.review = 'approved'
      paid.approvedAt = at
      const renew = u.membership?.plan === paid.plan
      grant(u, paid)
      queue(u, renew ? 'renewed' : 'welcome')
    } else {
      paid.review = 'rejected'
      queue(u, 'rejected')
    }
  }
  if (action !== 'reject') {
    const limit = plans.find((p) => p.id === u.membership.plan)?.devices || 1
    u.sessions = u.sessions.filter((s) => s.expires > at).slice(0, limit)
  }
  u.decisions ??= []
  u.decisions.unshift({
    action,
    actor,
    at,
    reason,
    payment,
    from,
    to: u.membership?.title || 'Sin plan',
    end: u.membership?.end,
  })
  return u
}
const contactSchema = z.object({
  name: z.string().trim().min(2).max(65),
  email: z.string().trim().email().max(180),
  phone: z
    .string()
    .trim()
    .regex(/^\+[1-9]\d{7,14}$/),
  paypal: z
    .string()
    .trim()
    .max(200)
    .refine((value) => {
      if (!value || z.string().email().safeParse(value).success) return true
      return /^https:\/\/(?:www\.)?(?:paypal\.me\/[a-z0-9_-]+|paypal\.com\/(?:paypalme|ncp\/payment)\/[a-z0-9_-]+)\/?$/i.test(
        value,
      )
    }, 'Indica un correo PayPal o un enlace de pago oficial.'),
})
export async function contact(db) {
  const saved = await db.read('site', 'contact')
  return saved
    ? contactSchema.parse(saved)
    : {
        name: 'Allyson',
        email: env.SUPPORT_EMAIL || 'teamfocusadmin@gmail.com',
        phone: '+50768262059',
        paypal: '',
      }
}
export function billing(app, db, auth, admin) {
  app.put('/api/admin/contact', admin, async (req, res) => {
    const details = contactSchema.parse(req.body)
    await db.update('site', 'contact', () => details)
    res.json({ ok: true })
  })
  app.post('/api/payment-report', auth, async (req, res) => {
    const data = z
      .object({
        plan: id,
        code: z.string().trim().max(25),
        amount: z.number().int().positive(),
        method: z.enum(['PayPal', 'Contacto directo']),
        receiptNumber: z
          .string()
          .trim()
          .min(4)
          .max(60)
          .regex(/^[a-zA-Z0-9._-]+$/),
      })
      .parse(req.body)
    if (!preview && env.SALES_ENABLED !== 'true')
      fail(403, 'Las ventas todavía no están habilitadas.')
    const q = quote(await getCatalog(db), data.plan, data.code)
    if (q.amount !== data.amount)
      fail(409, 'El importe cambió. Actualiza la página y revisa el total.')
    const reference = token()
    await db.update('users', req.user._id, (u) => {
      if (!u.verified || u.disabled || u.admin || u.editor || (preview && !u.buyerDemo))
        fail(403, 'Usa una cuenta de comprador habilitada.')
      if (
        (active(u) && !u.membership.end) ||
        u.payments.some((p) => p.review === 'waiting' && !p.refunded)
      )
        fail(409, 'Revisa tu membresía y tus pagos pendientes.')
      if (
        u.payments.some(
          (p) =>
            p.method === data.method &&
            p.receiptNumber?.toUpperCase() === data.receiptNumber.toUpperCase() &&
            p.review !== 'rejected',
        )
      )
        fail(409, 'Esta referencia ya está registrada.')
      return recordPayment(u, {
        ...q,
        method: data.method,
        receiptNumber: data.receiptNumber,
        reference,
        id: (preview ? 'demo-' : 'manual-') + reference,
        at: now(),
      })
    })
    res.json({ reference })
  })
  app.post('/api/quote', auth, async (req, res) => {
    const { plan, code } = z.object({ plan: id, code: z.string().trim().max(25) }).parse(req.body)
    res.json(quote(await getCatalog(db), plan, code))
  })
  if (preview)
    app.post('/api/trial-payment', auth, async (req, res) => {
      const { plan, code } = z.object({ plan: id, code: z.string().trim().max(25) }).parse(req.body)
      const q = quote(await getCatalog(db), plan, code)
      const reference = token()
      await db.update('users', req.user._id, (u) => {
        if (!u.demo || !u.buyerDemo || u.admin || u.editor)
          fail(403, 'Usa una cuenta de prueba creada desde Usuarios.')
        if (
          (active(u) && !u.membership.end) ||
          u.payments.some((p) => p.review === 'waiting' && !p.refunded)
        )
          fail(409, 'Revisa tu membresía y tus pagos pendientes.')
        return recordPayment(u, {
          ...q,
          at: now(),
          id: 'demo-' + reference.slice(0, 12),
          reference,
        })
      })
      res.json({ reference })
    })
  app.post('/api/checkout', auth, async (req, res) => {
    if (!sales) fail(503, 'Las ventas aún no están habilitadas.')
    const u = req.user
    if (u.payments.some((p) => p.review === 'waiting' && !p.refunded))
      fail(409, 'Tienes un pago en revisión.')
    if (active(u) && !u.membership.end) fail(409, 'Ya tienes acceso sin vencimiento.')
    const { plan, code } = z.object({ plan: id, code: z.string().trim().max(25) }).parse(req.body)
    const q = quote(await getCatalog(db), plan, code)
    let customer = u.customer
    if (!customer) {
      const created = await stripe.customers.create(
        { email: u.email, name: u.name },
        { idempotencyKey: 'xqp-' + u._id },
      )
      customer = (
        await db.update('users', u._id, (v) => {
          v.customer ??= created.id
          return v
        })
      ).customer
    }
    const reference = hash([u._id, plan, q.amount, Math.floor(now() / 60000)].join('-'))
    const metadata = {
      site: 'xqpuedes',
      reference,
      uid: u._id,
      plan,
      title: q.title,
      months: String(q.months),
      amount: String(q.amount),
    }
    const checkout = await stripe.checkout.sessions.create(
      {
        customer,
        mode: 'payment',
        payment_method_types: ['card'],
        line_items: [
          {
            price_data: {
              currency: 'usd',
              unit_amount: q.amount,
              product_data: { name: '#XqPUEDES · ' + q.title },
            },
            quantity: 1,
          },
        ],
        metadata,
        payment_intent_data: { metadata, setup_future_usage: 'on_session' },
        success_url: base + '/cuenta?pago=' + reference,
        cancel_url: base + '/membresias',
      },
      { idempotencyKey: reference },
    )
    res.json({ url: checkout.url })
  })
  app.post('/api/portal', auth, async (req, res) => {
    if (!stripe || !req.user.customer) fail(409, 'Todavía no hay un método de pago vinculado.')
    const portal = await stripe.billingPortal.sessions.create({
      customer: req.user.customer,
      return_url: base + '/cuenta',
    })
    res.json({ url: portal.url })
  })
}
export const webhook =
  (db, provider = stripe) =>
  async (req, res) => {
    if (!provider || !env.STRIPE_WEBHOOK_SECRET) fail(503, 'Stripe sin configurar.')
    let event
    try {
      event = provider.webhooks.constructEvent(
        req.body,
        req.headers['stripe-signature'],
        env.STRIPE_WEBHOOK_SECRET,
      )
    } catch {
      fail(400, 'Firma no válida.')
    }
    const s = event.data.object,
      m = s.metadata
    if (m?.site !== 'xqpuedes' || !m.uid) return res.sendStatus(200)
    const user = await db.read('users', m.uid)
    if (!user || !user.customer || user.customer !== s.customer) fail(409, 'Cuenta no vinculada.')
    let updated
    if (
      ['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(
        event.type,
      ) &&
      s.payment_status === 'paid'
    ) {
      if (
        !Object.hasOwn({ evolutivo: 2, constante: 6, imparable: 0 }, m.plan) ||
        Number(m.months) !== { evolutivo: 2, constante: 6, imparable: 0 }[m.plan] ||
        s.currency !== 'usd' ||
        s.amount_total !== Number(m.amount) ||
        !s.payment_intent
      )
        fail(400, 'Importe incorrecto.')
      const charge = await provider.charges.list({ payment_intent: s.payment_intent, limit: 1 })
      const last = charge.data[0]
      if (!last?.paid) fail(409, 'Pendiente de confirmación.')
      if (!last.refunded && !last.disputed)
        updated = await db.update('users', m.uid, (u) =>
          recordPayment(u, {
            id: s.payment_intent,
            reference: m.reference,
            plan: m.plan,
            title: m.title,
            months: Number(m.months),
            amount: s.amount_total,
            at: event.created * 1000,
            receipt: last.receipt_url,
          }),
        )
    } else if (
      event.type === 'payment_intent.payment_failed' ||
      (event.type === 'charge.refunded' && s.refunded)
    ) {
      updated = await db.update('users', m.uid, (u) => {
        if (u.lastNotice === event.id) return
        u.lastNotice = event.id
        if (event.type === 'charge.refunded') {
          const paid = u.payments.find((p) => p.id === s.payment_intent)
          if (!paid || paid.refunded) return
          markRefunded(u, paid, event.created * 1000)
          queue(u, 'refund')
        } else queue(u, 'declined')
        return u
      })
    }
    if (updated) await deliver(db, updated)
    res.sendStatus(200)
  }

function markRefunded(u, paid, at) {
  paid.refunded = true
  paid.refundedAt = at
  delete paid.pending
  if (paid.review && paid.review !== 'approved') return
  u.membership = null
  for (const p of u.payments
    .filter((p) => !p.refunded && (!p.review || p.review === 'approved'))
    .sort((a, b) => (a.approvedAt ?? a.at) - (b.approvedAt ?? b.at))) {
    if (u.membership && u.cancelled >= u.membership.start && u.cancelled <= (p.approvedAt ?? p.at))
      u.membership.end = Math.min(u.membership.end || Infinity, u.cancelled)
    if (p.override) u.membership = { ...p.override }
    else grant(u, p)
  }
  if (u.membership && u.cancelled >= u.membership.start)
    u.membership.end = Math.min(u.membership.end || Infinity, u.cancelled)
  if (u.deleted) u.membership = null
}
export async function refund(db, uid, id) {
  const u = await db.read('users', uid)
  const payment = u?.payments.find((p) => p.id === id)
  if (!payment || payment.refunded || payment.pending)
    fail(409, 'Pago no disponible para devolución.')
  if (u.demo && id.startsWith('demo-') && !stripe) {
    await db.update('users', uid, (v) => {
      const p = v.payments.find((x) => x.id === id)
      if (!p || p.refunded) fail(409, 'La devolución ya fue registrada.')
      markRefunded(v, p, now())
      return v
    })
    return
  }
  if (
    !stripe ||
    !env.STRIPE_WEBHOOK_SECRET ||
    env.REFUNDS_ENABLED !== 'true' ||
    !id.startsWith('pi_')
  )
    fail(403, 'Las devoluciones externas están deshabilitadas.')
  const result = await stripe.refunds.create(
    { payment_intent: id },
    { idempotencyKey: 'refund-' + id },
  )
  if (['failed', 'canceled'].includes(result.status)) fail(409, 'Stripe rechazó la devolución.')
  await db.update('users', uid, (v) => {
    const p = v.payments.find((x) => x.id === id)
    if (!p.refunded) p.pending = result.id
    return v
  })
}
