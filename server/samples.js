import { readFileSync } from 'node:fs'
import { addMonths } from './payments.js'
import { account, token, day, hash, now } from './config.js'
import { seed } from './catalog.js'
import { seal } from './private.js'
import { randomUUID } from 'node:crypto'
export function fitness(u, n) {
  const time = now()
  u.demo = true
  u.created = time - 176 * day
  u.programs = ['inicio']
  u.plan = { level: 'Principiante', gear: 'Silla y colchoneta', days: [0, 2, 4], monthly: 12 }
  u.work = Array.from({ length: 18 + (n % 6) }, (_, i) => {
    const at = time - (i < 3 ? i : i * 3 + (n % 4)) * day
    const w = seed.workouts[[0, 3, 4, 0, 1, 2, 5][(i + n) % 7]]
    return {
      workout: w.id,
      requestId: randomUUID(),
      title: w.title,
      at,
      date: new Date(at).toISOString().slice(0, 10),
      minutes: w.minutes,
      sets: [{ index: 0, set: 1, reps: 12, kg: i % 3 === 0 ? 2 : 0, alternate: false }],
    }
  })
  u.vault = seal(hash(u.email), {
    consented: time - 60 * day,
    photos:
      n === 0
        ? [3823039, 3822906].map((number, i) => ({
            id: token(),
            at: time - i * 35 * day,
            data: readFileSync(
              new URL('../public/img/' + number + '.webp', import.meta.url),
              'base64',
            ),
            example: true,
          }))
        : [],
    measurements: [64.8, 64.6, 65.3, 65.1, 65.9, 66.2].map((kg, i) => ({
      kg,
      waist: 76 + i,
      hip: 98 + i * 0.5,
      arm: 29 + i * 0.2,
      at: time - i * 7 * day,
      id: token(),
    })),
  })
  return u
}
export async function examples(db) {
  await db.update('audit', 'events', (old) =>
    old
      ? null
      : {
          entries: [
            ['cancel', 4, 11],
            ['cancel', 12, 53],
            ['refund', 10, 44],
          ]
            .sort((a, b) => a[2] - b[2])
            .map(([action, i, days]) => ({
              action,
              at: now() - days * day,
              resource: hash('ejemplo' + i + '@example.test'),
              actor: hash('admin@example.test'),
              status: 200,
            })),
        },
  )
  const names = [
    'Laura',
    'Daniela',
    'Andrea',
    'Elena',
    'Carmen',
    'María',
    'Juliana',
    'Paula',
    'Natalia',
    'Gabriela',
    'Valentina',
    'Isabel',
  ]
  for (let i = 0; i < 24; i++) {
    const email = 'ejemplo' + i + '@example.test',
      u = account(email, names[i % 12] + ' ' + (i < 12 ? 'Ríos' : 'Díaz'), null)
    u.demo = true
    u.verified = true
    const plan = seed.plans[i % 8 === 5 ? 2 : i % 3 ? 0 : 1]
    const at =
      now() -
      [
        0, 2, 4, 9, 12, 17, 23, 29, 33, 39, 45, 49, 54, 61, 70, 76, 85, 92, 100, 112, 121, 138, 153,
        174,
      ][i] *
        day
    u.created = at - 80 * day
    const pay = (date, idx) => ({
      id: 'demo-' + i + '-' + idx,
      plan: plan.id,
      title: plan.title,
      months: plan.months,
      amount: plan.price * 100,
      at: date,
    })
    u.payments = [pay(at, 0)]
    if (plan.months === 2 && i % 2) u.payments.push(pay(at - 63 * day, 1))
    u.membership = {
      payment: u.payments[0].id,
      title: plan.title,
      plan: plan.id,
      start: at,
      end: addMonths(at, plan.months),
    }
    if ([0, 2].includes(i)) {
      u.payments[0].review = 'waiting'
      u.membership = null
    }
    if ([4, 12].includes(i)) {
      u.cancelled = at + day
      u.membership.end = u.cancelled
    }
    if (i === 10) {
      u.payments[0].refunded = true
      u.payments[0].refundedAt = at + day
      u.membership = null
    }
    if (i < 15 && u.membership && !u.cancelled && (!u.membership.end || u.membership.end > now()))
      u.work = fitness({ ...u }, i).work.filter((x) => x.at >= at - 1)
    await db.update('users', hash(email), (old) => (old ? null : u))
  }
}
