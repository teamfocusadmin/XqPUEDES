import { account, digest, env, hash, matches, now, teamEmail, isTeamAccount } from './config.js'
import { fitness, examples } from './samples.js'

export async function preparePreview(db) {
  const profiles = [
    [true, env.PREVIEW_ADMIN_EMAIL, env.PREVIEW_ADMIN_PASSWORD],
    [false, env.PREVIEW_MEMBER_EMAIL, env.PREVIEW_MEMBER_PASSWORD],
  ]
  await examples(db)
  if (teamEmail) {
    const password = env.PREVIEW_TEAM_PASSWORD_HASH
    await db.update('users', hash(teamEmail), (prior) => {
      if (prior) {
        if (!isTeamAccount(prior)) throw Error('El correo del equipo pertenece a otra cuenta.')
        if (prior.password === password) return
        return { ...prior, password, sessions: [] }
      }
      return {
        ...account(teamEmail, 'Team Focus', password),
        demo: true,
        teamPreview: true,
        verified: true,
        admin: true,
        membership: { plan: 'imparable', title: 'Imparable · demo', start: now(), end: null },
      }
    })
  }
  for (const [admin, email, password] of profiles) {
    const uid = hash(email)
    const current = await db.read('users', uid)
    if (current && !current.demo) throw Error('Se requiere una colección de demostración aislada.')
    if (current && (await matches(password, current.password))) continue
    const u = account(email, admin ? 'Equipo XqPUEDES' : 'Sofía Ramos', await digest(password))
    u.verified = true
    u.admin = admin
    u.membership = { plan: 'imparable', title: 'Imparable · demo', start: now(), end: null }
    fitness(u, 0)
    await db.update('users', uid, (prior) =>
      prior ? { ...prior, password: u.password, sessions: [] } : u,
    )
  }
}
