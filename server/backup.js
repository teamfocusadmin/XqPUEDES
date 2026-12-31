import { readFileSync, writeFileSync } from 'node:fs'
import { openStore } from './store.js'
import { seal, reveal, health } from './private.js'
import './config.js'

const tables = ['site', 'images', 'users', 'audit']
const format = 'xqpuedes-backup-v1'
export async function snapshot(db) {
  const contents = {}
  for (const name of tables) contents[name] = await db.list(name)
  for (const u of contents.users) {
    health(u)
    u.sessions = []
    for (const key of ['verification', 'reset', 'challenge', 'playback']) delete u[key]
    u.outbox = []
  }
  return seal(format, contents)
}
export async function recover(db, cipher) {
  const contents = reveal(format, cipher)
  for (const name of tables) {
    if (!Array.isArray(contents[name])) throw Error('Archivo inválido')
    if ((await db.list(name)).length) throw Error('Se requiere un destino vacío')
  }
  for (const u of contents.users) health(u)
  for (const name of tables)
    for (const row of contents[name]) {
      await db.update(name, row._id, (prior) => {
        if (prior) throw Error('Destino en uso')
        return row
      })
    }
}
if (import.meta.main) {
  const [, , task, path] = process.argv
  if (!path || !['save', 'restore'].includes(task)) throw Error('Indica una ruta en data/')
  const db = await openStore()
  try {
    if (task === 'save') writeFileSync(path, await snapshot(db), { mode: 0o600, flag: 'wx' })
    else await recover(db, readFileSync(path, 'utf8'))
    console.log('Operación completada.')
  } finally {
    await db.close()
  }
}
