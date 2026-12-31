import { production, env, account, digest, token, hash, email, now } from './config.js'
import { openStore } from './store.js'
const [action, address] = process.argv.slice(2)
if (
  action === 'demo' &&
  (production ||
    env.MONGODB_URI ||
    env.RESEND_API_KEY ||
    env.STRIPE_SECRET_KEY ||
    env.OPENAI_API_KEY ||
    env.CF_STREAM_TOKEN)
)
  throw Error('Demo solo disponible en SQLite local sin servicios integrados.')
const db = action === 'demo' ? await openStore('', 'data/demo.sqlite') : await openStore()
try {
  if (action === 'demo') {
    const { fitness, examples } = await import('./samples.js')
    await examples(db)
    for (const admin of [false, true]) {
      const email = (admin ? 'admin' : 'socia') + '@example.test',
        pw = token().slice(0, 20)
      const u = account(email, admin ? 'Equipo XqPUEDES' : 'Sofía Ramos', await digest(pw))
      u.verified = true
      u.admin = admin
      u.membership = { plan: 'imparable', title: 'Imparable · demo', start: now(), end: null }
      fitness(u, 0)
      await db.update('users', hash(email), (prior) =>
        prior && !prior.deleted ? { ...prior, password: u.password, sessions: [] } : u,
      )
      console.log(email, pw)
    }
  } else if (action === 'admin') {
    await db.update('users', hash(email.parse(address)), (u) => {
      if (!u?.verified || u.disabled) throw Error('Registra y verifica primero esta cuenta')
      u.admin = true
      u.sessions = []
      return u
    })
    console.log('Rol concedido. Vuelve a iniciar sesión.')
  } else throw Error('Usa demo o admin <correo>')
} finally {
  await db.close()
}
