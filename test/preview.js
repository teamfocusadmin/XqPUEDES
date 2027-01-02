import { chromium } from 'playwright-core'
import { Secret, TOTP } from 'otpauth'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
const env = process.env
for (const key of Object.keys(env))
  if (
    /^(ADMIN_2FA|PRIVATE_DATA_KEY|MONGODB|CF_|RESEND|OPENAI|STRIPE|BASE_URL|SALES_ENABLED|REFUNDS_ENABLED|RENDER)/.test(
      key,
    )
  )
    delete env[key]
Object.assign(env, {
  NODE_ENV: 'test',
  PREVIEW_MODE: 'true',
  PREVIEW_ADMIN_EMAIL: 'admin@example.test',
  PREVIEW_MEMBER_EMAIL: 'socia@example.test',
  PREVIEW_ADMIN_PASSWORD: randomUUID(),
  PREVIEW_MEMBER_PASSWORD: randomUUID(),
  PREVIEW_TOTP_SECRET: new Secret({ size: 20 }).base32,
  PREVIEW_STORAGE: 'memory',
})
const { createApp } = await import('../server/app.js')
const { openStore } = await import('../server/store.js')
const { preparePreview } = await import('../server/preview.js')
const db = await openStore('', ':memory:')
const app = await createApp(db)
await preparePreview(db)
const server = app.listen(0, '127.0.0.1')
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const base = 'http://127.0.0.1:' + server.address().port
  const p = await browser.newPage({
    viewport: { width: 1440, height: 960 },
    reducedMotion: 'reduce',
  })
  const b = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  })
  for (const x of [p, b]) {
    x.setDefaultTimeout(12000)
    x.on('pageerror', (e) => console.log(e.message))
  }
  const click = (page, name) => page.getByRole('button', { name, exact: true }).first().click()
  async function login(page, user, pass) {
    await page.fill('[name=email]', user)
    await page.fill('[name=password]', pass)
    await click(page, 'Entrar')
  }
  await p.goto(base + '/admin')
  await login(p, env.PREVIEW_ADMIN_EMAIL, env.PREVIEW_ADMIN_PASSWORD)
  await p.fill('[name=otp]', new TOTP({ secret: env.PREVIEW_TOTP_SECRET }).generate())
  await click(p, 'Verificar y entrar')
  await click(p, 'Usuarios')
  await click(p, 'Crear cuenta de prueba')
  const email = await p.getByLabel('Correo de prueba').inputValue()
  const pass = await p.getByLabel('Contraseña temporal').inputValue()
  await p.keyboard.press('Escape')
  await b.goto(base + '/cuenta')
  await login(b, email, pass)
  await b.getByText(email).first().waitFor()
  await b.goto(base + '/membresias')
  await click(b, 'Elegir Evolutivo')
  await click(b, 'Simular pago')
  await b
    .getByText(/Pago recibido/)
    .first()
    .waitFor()
  assert.equal((await b.request.get(base + '/api/content/workouts/base')).status(), 403)
  await click(p, 'Pagos')
  await click(p, 'Actualizar lista')
  await p.locator('.listrow').filter({ hasText: email }).click()
  p.once('dialog', (d) => d.accept())
  await click(p, 'Aprobar y activar')
  await p.locator('dialog').waitFor({ state: 'detached' })
  await b.reload()
  await b.getByText('Activa', { exact: true }).waitFor()
  assert.equal((await b.request.get(base + '/api/content/workouts/base')).status(), 200)
  console.log('OK · TOTP, alta de prueba, compra en móvil, bloqueo, aprobación y desbloqueo')
} finally {
  await browser.close()
  server.close()
  db.close()
}
