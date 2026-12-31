// Only runs against a throwaway local server. Never sends traffic to Render.
import { spawnSync } from 'node:child_process'
if (process.argv[2] !== '--isolated') {
  const result = spawnSync(process.execPath, ['test/load.js', '--isolated'], {
    stdio: 'inherit',
    env: { NODE_ENV: 'test', PATH: process.env.PATH },
  })
  process.exit(result.status ?? 1)
}
const { openStore } = await import('../server/store.js')
const { createApp } = await import('../server/app.js')
const { examples } = await import('../server/samples.js')
const { account, hash, token, day, now } = await import('../server/config.js')
const db = await openStore('', ':memory:')
await examples(db)
const app = await createApp(db)
const secret = token(),
  uid = hash('load@example.test')
await db.update('users', uid, () => ({
  ...account('load@example.test', 'Test', ''),
  admin: true,
  verified: true,
  sessions: [{ key: hash(secret), expires: now() + day }],
}))
const server = app.listen(0, '127.0.0.1')
await new Promise((r) => server.on('listening', r))
const base = 'http://127.0.0.1:' + server.address().port + '/api/'
const routes = [
  'state',
  'content/recipes/' + (await db.read('site', 'catalog')).recipes[0].id,
  'admin',
  'content/workouts/base',
]
try {
  for (const concurrency of [1, 5, 15]) {
    const times = []
    let errors = 0
    const begin = performance.now()
    await Promise.all(
      Array.from({ length: concurrency }, async (_, i) => {
        for (let n = i; n < 72; n += concurrency) {
          const route = routes[n % routes.length]
          const start = performance.now()
          try {
            const r = await fetch(base + route, {
              headers: route === 'admin' ? { cookie: 'xqp=' + uid + '.' + secret } : {},
              signal: AbortSignal.timeout(5000),
            })
            const data = await r.json()
            if (
              route.endsWith('/base')
                ? r.status !== 403 || data.blocks
                : r.status !== 200 || !(data.catalog || data.users?.length || data.ingredients)
            )
              errors++
          } catch {
            errors++
          }
          times.push(performance.now() - start)
        }
      }),
    )
    times.sort((a, b) => a - b)
    const p95 = times[Math.ceil(times.length * 0.95) - 1]
    console.log({
      concurrency,
      requests: times.length,
      errors,
      p95ms: +p95.toFixed(1),
      rps: Math.round((times.length * 1000) / (performance.now() - begin)),
    })
    if (errors || p95 > 500) process.exitCode = 1
  }
} finally {
  server.close()
  await db.close()
}
