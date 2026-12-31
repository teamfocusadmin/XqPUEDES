import { mkdirSync } from 'node:fs'
import { MongoClient } from 'mongodb'

export function fail(status, message) {
  throw Object.assign(new Error(message), { status })
}

// One aggregate per account. Compare-and-swap prevents lost updates, including
// simultaneous completions, device logins, and duplicate Stripe deliveries.
export async function openStore(uri = process.env.MONGODB_URI, localFile = 'data/local.sqlite') {
  let read, list, put, close, health, mailCandidates
  if (uri) {
    const client = await new MongoClient(uri, { serverSelectionTimeoutMS: 8000 }).connect()
    const db = client.db(process.env.MONGODB_DB || 'xqpuedes')
    const prefix = process.env.PREVIEW_MODE === 'true' ? 'preview_' : ''
    const collection = (name) => db.collection(prefix + name)
    read = (name, id, projection) => collection(name).findOne({ _id: id }, { projection })
    list = (name, projection) => collection(name).find({}, { projection }).toArray()
    await collection('users').createIndex({ 'membership.end': 1 })
    mailCandidates = (until) =>
      collection('users').find(
        { $or: [{ 'outbox.0': { $exists: true } }, { 'membership.end': { $gt: 0, $lte: until } }] },
        {
          projection: {
            _id: 1,
            email: 1,
            name: 1,
            disabled: 1,
            outbox: 1,
            membership: 1,
            reminded: 1,
          },
        },
      )
    put = async (name, doc, first) => {
      if (first) {
        try {
          await collection(name).insertOne(doc)
          return true
        } catch (e) {
          if (e.code === 11000) return false
          throw e
        }
      }
      return (
        (await collection(name).replaceOne({ _id: doc._id, version: doc.version - 1 }, doc))
          .matchedCount === 1
      )
    }
    close = () => client.close()
    health = () => db.command({ ping: 1 })
  } else {
    const disposable =
      process.env.PREVIEW_MODE === 'true' &&
      process.env.PREVIEW_STORAGE === 'memory' &&
      localFile === ':memory:'
    if (!disposable && (process.env.NODE_ENV === 'production' || process.env.RENDER))
      throw Error('Falta MONGODB_URI')
    const { DatabaseSync } = await import('node:sqlite')
    mkdirSync('data', { recursive: true, mode: 0o700 })
    const db = new DatabaseSync(localFile)
    db.exec(
      'PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS docs (name TEXT, id TEXT, v INTEGER, json TEXT, PRIMARY KEY(name,id))',
    )
    read = (name, id) =>
      JSON.parse(
        db.prepare('SELECT json FROM docs WHERE name=? AND id=?').get(name, id)?.json || 'null',
      )
    list = (name) =>
      db
        .prepare('SELECT json FROM docs WHERE name=?')
        .all(name)
        .map((row) => JSON.parse(row.json))
    put = (name, d, first) =>
      !!(
        first
          ? db
              .prepare('INSERT OR IGNORE INTO docs VALUES (?,?,?,?)')
              .run(name, d._id, d.version, JSON.stringify(d))
          : db
              .prepare('UPDATE docs SET v=?,json=? WHERE name=? AND id=? AND v=?')
              .run(d.version, JSON.stringify(d), name, d._id, d.version - 1)
      ).changes
    mailCandidates = () => list('users')
    close = () => db.close()
    health = () => db.prepare('SELECT 1').get()
  }
  async function update(name, id, apply) {
    for (let attempt = 0; attempt < 12; attempt++) {
      const current = await read(name, id)
      const next = apply(current)
      if (!next) return current
      const doc = { ...next, _id: id, version: (current?.version || 0) + 1 }
      if (await put(name, doc, !current)) return doc
    }
    fail(409, 'Hubo otro cambio simultáneo. Inténtalo de nuevo.')
  }
  return { read, list, update, close, health, mailCandidates }
}
