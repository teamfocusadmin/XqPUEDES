// Tests build output against an isolated, in-memory server. No external services.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
for (const key of Object.keys(process.env))
  if (
    /^(ADMIN_2FA|PRIVATE_DATA_KEY|MONGODB|CF_|RESEND|OPENAI|STRIPE|BASE_URL|SALES_ENABLED|RENDER)/.test(
      key,
    )
  )
    delete process.env[key]
process.env.NODE_ENV = 'test'
const { createApp } = await import('../server/app.js')
const { openStore } = await import('../server/store.js')
const { account, hash, token, digest, now } = await import('../server/config.js')
const db = await openStore('', ':memory:')
const secret = token(),
  email = 'test@example.test'
const user = account(email, 'Camila López', await digest(secret))
user.admin = user.verified = true
user.membership = { plan: 'imparable', title: 'Imparable', start: now(), end: null }
await db.update('users', hash(email), () => user)
const { examples } = await import('../server/samples.js')
await examples(db)
const app = await createApp(db)
const server = app.listen(0, '127.0.0.1')
await new Promise((resolve) => server.on('listening', resolve))
const url = 'http://127.0.0.1:' + server.address().port
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
const page = await b.newPage({ viewport: { width: 1440, height: 990 }, reducedMotion: 'reduce' })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.setDefaultTimeout(6000)
const text = (s) => page.getByText(s, { exact: true }).first()
const click = async (s) => text(s).click()
const button = (s) => page.getByRole('button', { name: s, exact: true }).first()
const path = async (p) => {
  await page.goto(url + p)
  await page.locator('header').waitFor()
  await page.evaluate(() => document.fonts.ready)
}
mkdirSync('test-output', { recursive: true })
const snap = async (name) => {
  await page.waitForTimeout(180)
  await page.screenshot({ path: 'test-output/' + name + '.jpg', quality: 92 })
}
const width = async (w, h = 850) => page.setViewportSize({ width: w, height: h })
const check = async () => {
  assert.ok(
    await page.evaluate(() => document.body.scrollWidth <= window.innerWidth),
    page.url() + ' desborda a ' + page.viewportSize().width,
  )
}
try {
  await path('/')
  await snap('portada')
  await width(393, 852)
  await snap('movil')
  await width(1440, 990)
  await button('Portada siguiente').click()
  await text('La fuerza se construye.').waitFor()
  await button('Portada anterior').click()
  await click('En casa')
  await page.locator('.card').first().click()
  await text('Espacio para miembros').waitFor()
  await click('Ver avance · Casa')
  await page.locator('dialog video').evaluate((el) =>
    el.readyState >= 1
      ? true
      : new Promise((resolve, reject) => {
          el.onloadedmetadata = resolve
          el.onerror = () => reject(new Error('Video no disponible'))
        }),
  )
  await page.keyboard.press('Escape')
  await click('Ver membresías')
  await snap('planes')
  await click('Elegir Constante')
  await text('Crea tu cuenta').waitFor()
  await page.keyboard.press('Escape')
  await path('/admin')
  await page.locator('[name=email]').fill(email)
  await page.locator('[name=password]').fill(secret)
  await button('Entrar').click()
  await page.locator('.admin').waitFor()
  await page.getByText('Pagos por aprobar', { exact: false }).click()
  await page.locator('.admin .listrow').filter({ hasText: 'ejemplo0@' }).click()
  page.once('dialog', (d) => d.accept())
  await click('Aprobar y activar')
  await page.locator('dialog').waitFor({ state: 'detached' })
  await button('Membresías').click()
  await page.locator('.plan-admin button').filter({ hasText: 'Constante' }).click()
  await page.locator('.admin .listrow').filter({ hasText: 'ejemplo0@' }).click()
  await click('Cambiar membresía')
  await page.getByLabel('Nuevo plan').selectOption('evolutivo')
  await page.getByLabel('Motivo del cambio').fill('Corrección de ejemplo')
  page.once('dialog', (d) => d.accept())
  await click('Confirmar cambio')
  await page.locator('dialog').waitFor({ state: 'detached' })
  assert.equal(await page.locator('.admin .listrow').filter({ hasText: 'ejemplo0@' }).count(), 0)
  await button('Contenido').click()
  const frame = page.frameLocator('iframe')
  await page.getByLabel('Titular', { exact: true }).fill('Tu ritmo, tu fuerza')
  await frame.getByText('Tu ritmo, tu fuerza').waitFor()
  assert.notEqual((await db.read('site', 'catalog')).settings.headline, 'Tu ritmo, tu fuerza')
  await snap('contenido')
  for (const section of ['Entrenamientos', 'Programas', 'Nutrición', 'Mi progreso', 'Chat IA']) {
    await page.locator('.studio').getByRole('button', { name: section, exact: true }).click()
    await frame.locator('main h1').waitFor()
  }
  await page.getByLabel('Sugerencia 1').fill('Quiero una rutina corta')
  await frame.getByText('Quiero una rutina corta').waitFor()
  await button('Móvil').click()
  await width(390)
  await check()
  await button('Publicar cambios').click()
  await text('Contenido publicado').waitFor()
  assert.equal((await db.read('site', 'catalog')).settings.prompt1, 'Quiero una rutina corta')
  await width(1440, 990)
  await path('/cuenta')
  await text('Camila López').waitFor()
  await click('Comenzar cuestionario')
  await page.getByText('Autorizo guardar', { exact: false }).click()
  await page.getByLabel('Nuevo peso (kg)').fill('65')
  await click('Guardar mi plan')
  await text('Editar plan').waitFor()
  await path('/progreso')
  const currentDay = await page.locator('.calendar [aria-pressed=true]').getAttribute('aria-label')
  await button('Semana anterior').click()
  assert.notEqual(
    await page.locator('.calendar [aria-pressed=true]').getAttribute('aria-label'),
    currentDay,
  )
  await button('Avanzar una semana').click()
  assert.equal(
    await page.locator('.calendar [aria-pressed=true]').getAttribute('aria-label'),
    currentDay,
  )
  await click('Añadir medida')
  await page.locator('dialog [name=kg]').fill('64')
  await click('Guardar medición')
  await text('64 kg').waitFor()
  await path('/programas/inicio')
  await snap('programa')
  await click('Comenzar programa')
  await text('Dejar programa').waitFor()
  await path('/entrenamientos/base')
  await click('Comenzar entrenamiento')
  await click('Empezar')
  await click('Pausar')
  await snap('sesion')
  await click('Completar serie')
  await click('Alternativa sin equipo')
  await page.getByLabel('Repeticiones').fill('9')
  const stored = page.waitForResponse(
    (r) => r.url().endsWith('routine/base') && r.request().postData()?.includes('"reps":9'),
  )
  await click('Completar serie')
  await stored
  await path('/sesion/base')
  await click('Omitir descanso')
  await text('Serie 2 de 4').waitFor()
  await click('Registrar entrenamiento')
  await click('Guardar en Mi progreso')
  await text('Historial del mes').waitFor()
  await page.waitForTimeout(200)
  await snap('progreso')
  await path('/chat')
  await page.getByPlaceholder('Escribe tu pregunta…').fill('Me duelen las rodillas')
  await button('Enviar').click()
  await text('Seguridad').waitFor()
  await snap('chat')
  await path('/admin')
  await page
    .locator('.admin')
    .getByRole('button', { name: 'Entrenamientos', exact: true })
    .first()
    .click()
  await page.locator('.admin .listrow').first().click()
  await page.locator('dialog summary').click()
  await page.getByLabel('Ejercicio', { exact: true }).first().fill('Movilidad de prueba')
  await click('Guardar cambios')
  await page.locator('dialog').waitFor({ state: 'detached' })
  assert.equal(
    (await db.read('site', 'catalog')).workouts[0].blocks[0].title,
    'Movilidad de prueba',
  )
  await page.locator('.admin .listrow').first().click()
  await button('Público').click()
  await click('Guardar cambios')
  await page.locator('dialog').waitFor({ state: 'detached' })
  const visitor = await b.newPage({ reducedMotion: 'reduce' })
  visitor.setDefaultTimeout(6000)
  await visitor.goto(url + '/sesion/base')
  await visitor.getByRole('button', { name: 'Empezar' }).click()
  await visitor.getByRole('button', { name: 'Pausar' }).click()
  assert.equal(await visitor.getByText('Registrar entrenamiento').count(), 0)
  await visitor.close()
  await button('Programas').click()
  await width(360)
  await check()
  await page.locator('.admin-section select').selectOption('recipes')
  await page.locator('.resource').first().waitFor()
  await check()
  await page.locator('.resource .listrow').first().click()
  await button('Público').waitFor()
  await snap('receta-panel')
  await page.keyboard.press('Escape')
  await page.locator('.admin-section select').selectOption('programs')
  await width(1440, 990)
  await snap('recursos')
  const titles = page.locator('.resource .listrow')
  const original = await titles.first().getAttribute('aria-label')
  await page.locator('.resource [aria-label^="Bajar"]').first().click()
  await page.locator('.resource').nth(1).getByLabel(original, { exact: true }).waitFor()
  await page.locator('.resource [aria-label^="Quitar de destacados"]').first().click()
  await page.locator('.resource [aria-pressed=true]').nth(2).waitFor({ state: 'detached' })

  await page.locator('.admin .listrow').first().click()
  await click('Guardar cambios')
  await page.locator('dialog').waitFor({ state: 'detached' })
  await button('Promociones').click()
  await click('Crear')
  await page.getByLabel('Código').fill('PRUEBA')
  await page.getByLabel('Último día (UTC)').fill('2099-12-31')
  await page.getByLabel('Publicado').check()
  await click('Guardar cambios')
  await page.locator('.listrow').filter({ hasText: 'PRUEBA' }).waitFor()
  await button('Inicio y mensajes').click()
  await page.locator('.admin .listrow').first().click()
  await page.getByLabel('Mensaje del sistema').fill('Bienvenida al equipo')
  await page.locator('dialog input[type=file]').first().setInputFiles('public/img/portada.webp')
  await button('Guardar cambios').waitFor()
  await click('Guardar cambios')
  await page.locator('dialog').waitFor({ state: 'detached' })
  await button('Usuarios').click()
  await snap('admin')
  await path('/')
  await text('Bienvenida al equipo').waitFor()
  await width(393, 852)
  await path('/')
  await check()
  await button('Menú').click()
  await page.locator('nav').getByText('Nutrición').click()
  await text('Hábitos y bienestar').waitFor()
  await snap('nutricion')
  for (const p of [
    '/',
    '/programas',
    '/entrenamientos',
    '/entrenamientos/base',
    '/programas/inicio',
    '/progreso',
    '/cuenta',
    '/nutricion',
    '/membresias',
    '/chat',
    '/admin',
    '/sesion/base',
  ]) {
    await path(p)
    await page.waitForTimeout(90)
    for (const w of [320, 375, 430, 768, 980, 1200]) {
      await width(w)
      await check()
    }
  }
  assert.deepEqual(errors, [])
  console.log(
    'OK · navegación, acceso, sesión, progreso, chat, administración y 72 controles de ancho',
  )
} catch (e) {
  console.log(errors)
  await snap('error')
  throw e
} finally {
  await b.close()
  server.close()
  await db.close()
}
