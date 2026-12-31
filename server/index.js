import { production, port, preview } from './config.js'
import { openStore } from './store.js'
import { createApp } from './app.js'
import { dispatch } from './mail.js'
const demo = process.argv.includes('--demo')
if (
  demo &&
  (production ||
    [
      'MONGODB_URI',
      'STRIPE_SECRET_KEY',
      'RESEND_API_KEY',
      'OPENAI_API_KEY',
      'CF_STREAM_TOKEN',
    ].some((k) => process.env[k]))
)
  throw Error('La demo requiere servicios desconectados')
// During initial deployment only, report the Render egress IP for Atlas allowlisting.
if (preview && process.env.RENDER && process.env.REPORT_EGRESS === 'true') {
  const { isIPv4 } = await import('node:net')
  try {
    const result = await fetch('https://checkip.amazonaws.com/', {
      signal: AbortSignal.timeout(5000),
    })
    const ip = (await result.text()).trim()
    if (isIPv4(ip)) console.info('Render outbound IPv4', ip)
  } catch {
    console.warn('Revisa Connect → Outbound en Render.')
  }
}
const temporary = preview && process.env.PREVIEW_STORAGE === 'memory'
const db = temporary
  ? await openStore('', ':memory:')
  : demo
    ? await openStore('', 'data/demo.sqlite')
    : await openStore()
const app = await createApp(db, process.argv.includes('--dev'))
if (preview) {
  const { preparePreview } = await import('./preview.js')
  await preparePreview(db)
}
const server = app.listen(port, production ? '0.0.0.0' : '127.0.0.1', () =>
  console.log('XqPUEDES · ' + port),
)
async function run() {
  if (preview) return
  try {
    await dispatch(db)
  } catch {
    console.warn('Cola de correo pendiente')
  }
  setTimeout(run, 15 * 60 * 1000).unref()
}
run()
process.on('SIGTERM', () =>
  server.close(async () => {
    await db.close()
    process.exit(0)
  }),
)
