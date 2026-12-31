import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
let key
function secret() {
  if (key) return key
  let value = process.env.PRIVATE_DATA_KEY
  if (!value) {
    if (process.env.NODE_ENV === 'production' || process.env.RENDER || process.env.MONGODB_URI)
      throw Error('Configura PRIVATE_DATA_KEY antes de usar MongoDB')
    if (process.env.NODE_ENV === 'test') return (key = randomBytes(32))
    mkdirSync('data', { recursive: true, mode: 0o700 })
    try {
      writeFileSync('data/private.key', randomBytes(32).toString('hex'), {
        mode: 0o600,
        flag: 'wx',
      })
    } catch (e) {
      if (e.code !== 'EEXIST') throw e
    }
    value = readFileSync('data/private.key', 'utf8')
  }
  if (!/^[a-f0-9]{64}$/i.test(value))
    throw Error('PRIVATE_DATA_KEY debe tener 64 caracteres hexadecimales')
  return (key = Buffer.from(value, 'hex'))
}
export function seal(owner, data) {
  const iv = randomBytes(12),
    cipher = createCipheriv('aes-256-gcm', secret(), iv)
  cipher.setAAD(Buffer.from(owner))
  const body = Buffer.concat([cipher.update(JSON.stringify(data)), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64')
}
export function reveal(owner, text) {
  const bytes = Buffer.from(text, 'base64')
  const d = createDecipheriv('aes-256-gcm', secret(), bytes.subarray(0, 12))
  d.setAAD(Buffer.from(owner))
  d.setAuthTag(bytes.subarray(12, 28))
  return JSON.parse(Buffer.concat([d.update(bytes.subarray(28)), d.final()]))
}
export function health(u) {
  return u.vault ? reveal(u._id, u.vault) : { measurements: [], photos: [] }
}
export function summary(u) {
  const data = health(u)
  return { ...data, photos: data.photos.map(({ id, at, example }) => ({ id, at, example })) }
}
export function checkKey() {
  secret()
}
