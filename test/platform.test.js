import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import Stripe from 'stripe'
import { MongoClient } from 'mongodb'
import { openStore } from '../server/store.js'
import { createApp } from '../server/app.js'
import { hash, day, now, account, token } from '../server/config.js'
import { schemas, seed, save, publicCatalog } from '../server/catalog.js'
import { safety, suggest } from '../server/coach.js'
import { decide, recordPayment, addMonths, quote } from '../server/payments.js'
import { dispatch } from '../server/mail.js'

test('Catálogo, recursos, integridad de programas y barrera premium', () => {
  const c = structuredClone(seed)
  for (const [k, s] of Object.entries(schemas))
    for (const i of [c[k]].flat()) {
      assert(s.safeParse(i).success, k)
      if (i.image) assert(existsSync('public' + i.image))
    }
  assert.equal(publicCatalog(c).workouts[0].instructions, undefined)
  assert.equal(publicCatalog(c).workouts[0].video, undefined)
  assert.equal(publicCatalog(c).recipes[1].ingredients, undefined)
  assert.ok(publicCatalog(c).recipes[0].ingredients)
  assert.throws(() => save(c, 'workouts', { ...c.workouts[0], published: false }), /sesiones/)
})
test('Precios en centavos, vencimiento de códigos y meses naturales', () => {
  const c = structuredClone(seed)
  save(c, 'coupons', {
    id: 'test',
    code: 'PRUEBA',
    until: '2099-01-01',
    percent: 20,
    published: true,
  })
  assert.equal(quote(c, 'imparable', 'prueba').amount, 40000)
  c.coupons[0].until = '2000-01-01'
  assert.throws(() => quote(c, 'imparable', 'prueba'))
  assert.equal(
    new Date(addMonths(Date.UTC(2023, 11, 31), 2)).toISOString().slice(0, 10),
    '2024-02-29',
  )
  assert.equal(addMonths(now(), 0), null)
})
test('La renovación conserva tiempo y el mismo pago no se aplica dos veces', () => {
  const user = account('a@a.net', 'Prueba', '')
  const p = { plan: 'evolutivo', id: '1', months: 2, at: now() }
  user.verified = true
  const approve = (id) => decide(user, { action: 'approve', payment: id }, 'owner', seed.plans)
  recordPayment(user, p)
  assert.ok(!user.membership)
  approve('1')
  const end = user.membership.end
  recordPayment(user, p)
  assert.throws(() => approve('1'), /revisado/)
  assert.equal(end, user.membership.end)
  recordPayment(user, { ...p, id: '2' })
  approve('2')
  assert.equal(user.membership.end, addMonths(end, 2))
  assert.equal(user.payments.length, 2)
  const before = structuredClone(user.membership)
  recordPayment(user, { ...p, id: '3' })
  decide(user, { action: 'reject', payment: '3', reason: 'Pago duplicado' }, 'owner', seed.plans)
  assert.deepEqual(user.membership, before)
  assert.throws(() => approve('3'), /revisado/)
})
test('Riesgo y personalización local', () => {
  for (const s of ['dolor en el pecho', 'me cuesta respirar', 'un desmayo', 'sangrado'])
    assert.match(safety(s), /inmediata/)
  for (const s of [
    'Esta semana me dolieron las rodillas',
    'Estoy embarazada',
    '¿Puedo tomar ibuprofeno?',
    '¿Cambio mi medicación?',
  ])
    assert.match(safety(s), /profesional/)
  const u = account('', 'Paz', '')
  assert.equal(suggest(u, 'Tengo 10 minutos', seed).id, 'movilidad')
  assert.equal(suggest(u, 'Quiero una receta', seed).type, 'recipes')
})
test('Avisos de vencimiento sin repetición', async (t) => {
  const db = await openStore('', ':memory:')
  t.after(() => db.close())
  const id = token()
  await db.update('users', id, () => ({
    ...account('a@a.net', 'Ana', ''),
    membership: { end: now() + day, title: 'Test', start: now() - day },
  }))
  await dispatch(db)
  const u = await db.read('users', id)
  assert.match(u.reminded, /soon/)
  await dispatch(db)
  assert.equal((await db.read('users', id)).version, u.version)
})
test('Registro, pagos firmados, sesiones y permisos a través de HTTP', async (t) => {
  const mongo = process.env.TEST_MONGO_LOCAL === '1' ? 'mongodb://127.0.0.1:27971' : ''
  const dbname = 'xqp_test_' + token().slice(0, 10)
  process.env.MONGODB_DB = dbname
  const db = await openStore(mongo, ':memory:')
  const secret = 'whsec_' + token()
  process.env.STRIPE_WEBHOOK_SECRET = secret
  const provider = {
    webhooks: new Stripe('sk_test_unused').webhooks,
    charges: {
      list: async () => ({ data: [{ paid: true, receipt_url: 'https://example.org/r' }] }),
    },
  }
  const app = await createApp(db, false, provider)
  const server = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.on('listening', resolve))
  t.after(async () => {
    server.close()
    await db.close()
    if (mongo) {
      const client = await new MongoClient(mongo).connect()
      await client.db(dbname).dropDatabase()
      await client.close()
    }
  })
  const call = async (path, body, cookie = '', headers = {}, method = body ? 'POST' : 'GET') => {
    const r = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-XQP': 'web', cookie, ...headers },
      body: body ? JSON.stringify(body) : undefined,
    })
    const result = await r.text()
    return {
      status: r.status,
      body: result.startsWith('{') ? JSON.parse(result) : result,
      cookie: r.headers.get('set-cookie')?.split(';')[0],
    }
  }
  const credentials = { email: 'socia@example.test', password: token(), name: 'Ana' }
  const uid = hash(credentials.email)
  let ticket
  t.mock.method(console, 'info', (...args) => {
    if (args[1] === 'verify' || args[1] === 'reset') ticket = args[2].split('=')[1]
  })
  assert.equal(
    (await call('auth/register', credentials, '', { origin: 'https://other.test' })).status,
    403,
  )
  assert.equal((await call('auth/register', credentials)).status, 200)
  assert.equal((await call('auth/login', credentials)).status, 403)
  const verification = { value: ticket, type: 'verification', password: credentials.password }
  assert.equal((await call('auth/confirm', verification)).status, 200)
  assert.equal((await call('auth/confirm', verification)).status, 400)
  const login = await call('auth/login', credentials)
  assert.equal(login.status, 200)
  const cookie = login.cookie
  const get = (path) => call(path, null, cookie)
  assert.equal((await get('admin')).status, 403)
  assert.equal((await get('play/base')).status, 403)
  assert.equal((await get('content/workouts/base')).status, 403)
  assert.equal((await get('state?pago=exitoso')).body.user.active, false)
  assert.equal((await call('checkout', { plan: 'imparable', code: '' }, cookie)).status, 503)
  await db.update('users', uid, (u) => ({ ...u, customer: 'cus_xqp' }))
  const data = {
    type: 'checkout.session.completed',
    id: 'evt_1',
    created: Math.floor(now() / 1000),
    data: {
      object: {
        customer: 'cus_xqp',
        currency: 'usd',
        amount_total: 4900,
        payment_intent: 'pi_1',
        payment_status: 'paid',
        metadata: {
          site: 'xqpuedes',
          plan: 'evolutivo',
          uid,
          title: 'Evolutivo',
          amount: '4900',
          months: '2',
        },
      },
    },
  }
  const hook = (event, valid = true) =>
    call('stripe/webhook', event, '', {
      'stripe-signature': valid
        ? provider.webhooks.generateTestHeaderString({ payload: JSON.stringify(event), secret })
        : 'invalid',
    })
  assert.equal((await hook(data, false)).status, 400)
  data.data.object.payment_status = 'unpaid'
  await hook(data)
  assert.equal((await get('state')).body.user.active, false)
  data.data.object.payment_status = 'paid'
  const results = await Promise.all([hook(data), hook(data)])
  assert.equal(results[0].status, 200)
  assert.equal((await get('state')).body.user.payments.length, 1)
  assert.equal((await get('content/workouts/base')).status, 403)
  const endpoint = 'admin/membership/' + uid
  const approve = { action: 'approve', payment: 'pi_1' }
  assert.equal((await call(endpoint, approve, cookie)).status, 403)
  const reviewer = account('test-admin@example.test', 'Admin', '')
  const key = token()
  reviewer.admin = reviewer.verified = true
  reviewer.sessions = [{ id: token(), key: hash(key), expires: now() + day }]
  await db.update('users', hash(reviewer.email), () => reviewer)
  const adminCookie = 'xqp=' + hash(reviewer.email) + '.' + key
  const decisions = await Promise.all([
    call(endpoint, approve, adminCookie),
    call(endpoint, approve, adminCookie),
  ])
  assert.deepEqual(decisions.map((d) => d.status).sort(), [200, 409])
  assert.ok((await get('content/workouts/base')).body.instructions)
  const session = { requestId: randomUUID(), workout: 'base', minutes: 16, zone: 'America/Bogota' }
  await Promise.all([call('complete', session, cookie), call('complete', session, cookie)])
  assert.equal((await get('state')).body.user.work.length, 1)
  assert.equal((await call('programs/inicio', { join: true }, cookie)).body.programs[0], 'inicio')
  assert.equal(
    (await call('chat', { input: 'Estoy embarazada', history: [], consent: false }, cookie)).body
      .mode,
    'Seguridad',
  )
  const second = await call('auth/login', credentials)
  assert.equal(second.status, 200)
  assert.equal((await call('auth/login', credentials)).status, 409)
  await call('sessions/' + second.body.sessions[0].id, null, cookie, {}, 'DELETE')
  assert.equal((await call('state', null, second.cookie)).body.user, null)
  const change = {
    action: 'change',
    payment: 'pi_1',
    plan: 'constante',
    current: 'evolutivo',
    reason: 'Corrección de prueba',
  }
  assert.equal((await call(endpoint, change, adminCookie)).status, 200)
  assert.equal((await get('state')).body.user.membership.plan, 'constante')
  assert.equal((await get('state')).body.user.payments[0].plan, 'evolutivo')
  data.type = 'charge.refunded'
  data.id = 'evt_2'
  data.data.object.refunded = true
  assert.equal((await hook(data)).status, 200)
  assert.equal((await get('content/workouts/base')).status, 403)
  await call('auth/forgot', { email: credentials.email })
  assert.equal(
    (await call('auth/confirm', { type: 'reset', value: ticket, password: token() })).status,
    200,
  )
  assert.equal((await get('state')).body.user, null)
  assert.equal((await call('auth/login', credentials)).status, 401)
})

test('La migración traslada el catálogo sin cuentas ni sobreescritura', async (t) => {
  const { migrateCatalog } = await import('../server/migrate.js')
  const source = await openStore('', ':memory:'),
    target = await openStore('', ':memory:')
  t.after(() => {
    source.close()
    target.close()
  })
  const key = token()
  const c = structuredClone(seed)
  c.settings.hero = '/api/images/' + key
  await source.update('images', key, () => ({ data: 'image' }))
  await source.update('users', 'socia', () => ({ email: 'socia@example.test' }))
  await source.update('site', 'catalog', () => c)
  assert.equal(await migrateCatalog(source, target), 1)
  assert.equal((await target.list('users')).length, 0)
  assert.equal((await target.read('site', 'catalog')).settings.hero, c.settings.hero)
  await assert.rejects(migrateCatalog(source, target), /existe/)
})
test('Privacidad del asistente, alertas, vídeo firmado y credenciales de correo simuladas', async (t) => {
  const db = await openStore('', ':memory:')
  const uid = hash('persona@example.test'),
    secret = token()
  const data = account('persona@example.test', 'Nombre reservado', '')
  data.verified = data.admin = true
  data.sessions = [{ key: hash(secret), id: token(), expires: now() + day }]
  data.membership = { title: 'Imparable', plan: 'imparable', end: null, start: now() }
  await db.update('users', uid, () => data)
  const app = await createApp(db)
  const server = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.on('listening', resolve))
  const realFetch = global.fetch
  const envKeys = [
    'CF_ACCOUNT_ID',
    'CF_STREAM_TOKEN',
    'OPENAI_API_KEY',
    'RESEND_API_KEY',
    'MAIL_FROM',
  ]
  for (const k of envKeys) process.env[k] = 'dummy'
  t.after(() => {
    server.close()
    db.close()
    for (const k of envKeys) delete process.env[k]
  })
  const cookie = 'xqp=' + uid + '.' + secret
  const url = 'http://127.0.0.1:' + server.address().port + '/api/'
  const call = async (path, body, method = body ? 'POST' : 'GET') =>
    realFetch(url + path, {
      method,
      headers: { cookie, 'X-XQP': 'web', 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  const calls = []
  const video = token().slice(0, 32)
  let secure = false
  t.mock.method(global, 'fetch', async (path, options) => {
    const args = options.body ? JSON.parse(options.body) : {}
    calls.push({ path, args })
    if (path.endsWith('/responses'))
      return Response.json({
        output: [
          {
            content: [
              {
                type: 'output_text',
                text: JSON.stringify({ category: 'general', text: 'Rutina breve.' }),
              },
            ],
          },
        ],
      })
    if (path.endsWith('/emails')) return Response.json({ id: 'dummy' })
    if (path.endsWith('/token'))
      return Response.json({ success: true, result: { token: 'signed' } })
    if (path.endsWith(video))
      return Response.json({ success: true, result: { requireSignedURLs: secure } })
    throw Error('Petición inesperada')
  })
  const chat = (input, consent) =>
    call('chat', { input, consent, history: [] }).then((r) => r.json())
  assert.equal((await chat('Dame una sesión', false)).mode, 'Guía local')
  assert.equal((await chat('Tengo dolor en el pecho', true)).mode, 'Seguridad')
  assert.equal(calls.length, 0)
  assert.equal((await chat('Dame una sesión', true)).text, 'Rutina breve.')
  assert.ok(!calls[0].args.input.includes(data.email) && !calls[0].args.input.includes(data.name))
  assert.equal(calls[0].args.store, false)
  process.env.AI_DAILY_LIMIT = '1'
  assert.match((await chat('Otra sesión', true)).mode, /Límite diario/)
  assert.equal(calls.length, 1)
  delete process.env.AI_DAILY_LIMIT
  const attach = () => call('admin/content/workouts', { ...seed.workouts[0], video }, 'PUT')
  assert.equal((await attach()).status, 409)
  secure = true
  assert.equal((await attach()).status, 200)
  const stream = await (await call('play/base')).json()
  assert.match(stream.url, /signed\/manifest/)
  assert.equal(calls.at(-1).args.downloadable, false)
  assert.ok(calls.at(-1).args.exp * 1000 <= now() + 600000)
  assert.ok(!JSON.stringify((await (await call('state')).json()).catalog).includes(video))
  await call('auth/forgot', { email: data.email })
  assert.equal(calls.at(-1).path, 'https://api.resend.com/emails')
  assert.match(calls.at(-1).args.html, /cuenta#reset=/)
})

test('Bloques y descansos cubren la duración indicada de cada entrenamiento', async () => {
  const { intervals } = await import('../server/intervals.js')
  for (const w of seed.workouts) {
    const secs = intervals(w).reduce(
      (sum, b) => sum + b.seconds * b.sets + (b.sets - 1) * b.rest,
      0,
    )
    assert.equal(secs, w.minutes * 60, w.id)
  }
})
test('Respaldo cifrado, restauración aislada y revocación de sesiones', async (t) => {
  const { snapshot, recover } = await import('../server/backup.js')
  const { seal, health } = await import('../server/private.js')
  const db = await openStore('', ':memory:'),
    copy = await openStore('', ':memory:')
  t.after(() => {
    db.close()
    copy.close()
  })
  const uid = token()
  await db.update('users', uid, () => ({
    ...account('x@test.net', 'Cuenta prueba', null),
    sessions: [{ key: token() }],
    vault: seal(uid, { height: 161 }),
  }))
  const file = await snapshot(db)
  assert.ok(!file.includes('Cuenta prueba'))
  await recover(copy, file)
  const u = await copy.read('users', uid)
  assert.equal(health(u).height, 161)
  assert.equal(u.sessions.length, 0)
  await assert.rejects(recover(copy, file), /vacío/)
})
test('Segundo paso, permisos editoriales, evolución privada y retirada del consentimiento', async (t) => {
  const { digest } = await import('../server/config.js')
  const db = await openStore('', ':memory:')
  const app = await createApp(db)
  const server = app.listen(0, '127.0.0.1')
  await new Promise((r) => server.on('listening', r))
  t.after(() => {
    server.close()
    db.close()
    delete process.env.ADMIN_2FA
  })
  const actors = []
  for (const role of ['admin', 'editor', 'member']) {
    const password = token(),
      email = role + '@example.test',
      uid = hash(email)
    const u = account(email, role, await digest(password))
    u.verified = true
    u[role] = true
    u.sessions = [{ key: hash(password), expires: now() + day, id: token() }]
    await db.update('users', uid, () => u)
    actors.push({ uid, password, email, cookie: 'xqp=' + uid + '.' + password })
  }
  const [admin, editor, user] = actors
  const request = (actor, path, body, method = body ? 'POST' : 'GET', image = false) =>
    fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
      method,
      headers: {
        'X-XQP': 'web',
        'Content-Type': image ? 'image/webp' : 'application/json',
        cookie: actor?.cookie || '',
      },
      body: image ? body : JSON.stringify(body),
    })
  const limited = await (await request(editor, 'admin')).json()
  assert.equal(limited.users.length, 0)
  assert.ok(!limited.site.plans)
  assert.equal((await request(editor, 'admin/content/plans', seed.plans[0], 'PUT')).status, 403)
  assert.equal(
    (await request(editor, 'admin/content/articles', seed.articles[0], 'PUT')).status,
    200,
  )
  const order = 'admin/order/recipes'
  const first = limited.site.recipes[0]
  const second = limited.site.recipes[1]
  const move = { resource: second.id, version: limited.site.version, change: 'up' }
  assert.equal((await request(user, order, move, 'PUT')).status, 403)
  assert.equal((await request(editor, order, move, 'PUT')).status, 409)
  const latest = async () => (await (await request(editor, 'admin')).json()).site
  const publicState = async () => (await (await request(null, 'state')).json()).catalog
  const organize = async (resource, change) =>
    request(
      editor,
      order,
      {
        resource,
        version: (await latest()).version,
        change,
      },
      'PUT',
    )
  assert.equal((await organize(second.id, 'up')).status, 200)
  assert.equal((await publicState()).recipes[0].id, second.id)
  assert.equal((await organize(first.id, 'feature')).status, 200)
  assert.equal((await publicState()).recipes[0].id, first.id)
  assert.equal((await organize(first.id, 'down')).status, 400)
  assert.equal((await request(null, 'content/recipes/' + second.id)).status, 403)
  const publish = (fields) =>
    request(editor, 'admin/content/recipes', { ...second, ...fields }, 'PUT')
  assert.equal((await publish({ premium: false })).status, 200)
  assert.ok((await (await request(null, 'content/recipes/' + second.id)).json()).ingredients)
  assert.equal((await publish({ published: false, featured: true })).status, 200)
  assert.ok(!(await publicState()).recipes.some((r) => r.id === second.id))
  assert.equal((await request(null, 'content/recipes/' + second.id)).status, 404)
  assert.equal((await publicState()).programs[0].sessions, undefined)
  assert.equal((await publicState()).workouts[0].advice, undefined)
  assert.equal(
    (
      await request(
        editor,
        'admin/content/workouts',
        { ...seed.workouts[0], premium: false },
        'PUT',
      )
    ).status,
    200,
  )
  assert.ok((await (await request(null, 'content/workouts/base')).json()).blocks.length)
  assert.equal((await request(null, 'play/base')).status, 401)
  const profile = {
    level: 'Principiante',
    place: 'Casa',
    goal: 'Fuerza',
    days: [0, 2],
    gear: 'Silla',
    monthly: 8,
    preferences: '',
    height: 168,
    consent: false,
  }
  assert.equal((await request(user, 'profile', profile)).status, 400)
  assert.equal((await request(user, 'profile', { ...profile, consent: true })).status, 200)
  await request(user, 'measurements', { kg: 62 })
  assert.ok(!JSON.stringify(await db.read('users', user.uid)).includes('measurements'))
  const { readFileSync } = await import('node:fs')
  const upload = await request(
    user,
    'progress-photo',
    readFileSync('public/img/4056723.webp'),
    'POST',
    true,
  )
  const photo = 'progress-photo/' + (await upload.json()).private.photos[0].id
  assert.equal((await request(user, photo)).status, 200)
  assert.equal((await request(admin, photo)).status, 404)
  assert.equal((await request(user, 'private/all', undefined, 'DELETE')).status, 200)
  assert.equal((await request(user, photo)).status, 404)
  process.env.ADMIN_2FA = 'true'
  let otp
  t.mock.method(console, 'info', (...args) => {
    if (args[1] === 'otp') otp = args[2]
  })
  const login = (code, replace = false) =>
    request(null, 'auth/login', {
      email: admin.email,
      password: admin.password,
      otp: code,
      replace,
    })
  assert.equal((await (await login()).json()).challenge, true)
  assert.ok(otp)
  await db.update('users', admin.uid, (u) => ({
    ...u,
    sessions: [...u.sessions, { key: token(), expires: now() + day, id: token() }],
  }))
  assert.equal((await login(otp)).status, 409)
  assert.equal((await login(otp, true)).status, 200)
  assert.equal((await login(otp)).status, 401)
  assert.equal((await request(user, 'delete-account', { password: user.password })).status, 200)
  assert.equal((await (await request(user, 'state')).json()).user, null)
})

test('Facturación de ejemplo y recálculo del acceso tras una devolución', async (t) => {
  const { examples } = await import('../server/samples.js')
  const { refund } = await import('../server/payments.js')
  const db = await openStore('', ':memory:')
  t.after(() => db.close())
  await examples(db)
  await examples(db)
  const users = await db.list('users')
  assert.equal(users.length, 24)
  assert.equal(users.flatMap((u) => u.payments).length, 30)
  const user = users.find((u) => u.payments.length === 2)
  await refund(db, user._id, user.payments[0].id)
  const after = await db.read('users', user._id)
  assert.equal(after.membership.payment, user.payments[1].id)
  assert.ok(after.payments[0].refunded)
  await assert.rejects(refund(db, user._id, user.payments[0].id), /no disponible/)
})
test('Edición de bloques y protección del contenido de la rutina', async () => {
  const { intervals } = await import('../server/intervals.js')
  const site = structuredClone(seed)
  const w = site.workouts[0]
  const blocks = intervals(w)
  blocks[0].title = 'Bloque de ejemplo'
  save(site, 'workouts', { ...w, blocks })
  assert.equal(intervals(site.workouts[0])[0].title, 'Bloque de ejemplo')
  assert.ok(!JSON.stringify(publicCatalog(site)).includes('Bloque de ejemplo'))
  blocks[0].seconds++
  assert.throws(() => save(site, 'workouts', { ...w, blocks }), /duración/)
})
