import { isDeepStrictEqual } from 'node:util'
import { openStore } from './store.js'
import { env } from './config.js'
import { schemas } from './catalog.js'

// Copy only publishable data. Personal data, access grants, demo accounts,
// payment identifiers and session secrets never travel with the catalog.
export async function migrateCatalog(source, destination) {
  const site = await source.read('site', 'catalog')
  if (!site) throw Error('Inicia primero la plataforma de origen para crear su catálogo.')
  if (await destination.read('site', 'catalog'))
    throw Error('El catálogo de destino ya existe. No se sobrescribirá.')
  const images = new Set()
  for (const type of Object.keys(schemas)) {
    for (const row of [site[type]].flat()) {
      const data = schemas[type].parse(row)
      for (const m of data.materials || [])
        if (m.href.startsWith('/api/materials/')) images.add(m.href.split('/').pop())
      for (const value of Object.values(data)) {
        if (typeof value === 'string' && /^\/api\/images\/[a-f0-9]{64}$/.test(value))
          images.add(value.split('/').pop())
      }
    }
  }
  for (const key of images) {
    const image = await source.read('images', key)
    if (!image?.data) throw Error('Falta una imagen de origen.')
    await destination.update('images', key, (current) => {
      if (current && current.data !== image.data) throw Error('Imagen distinta en el destino.')
      return current
        ? null
        : { data: image.data, ...(image.material && { material: image.material }) }
    })
    if ((await destination.read('images', key))?.data !== image.data)
      throw Error('No se pudo verificar una imagen.')
  }
  await destination.update('site', 'catalog', (v) => {
    if (v) throw Error('Otro proceso escribió el catálogo.')
    return site
  })
  const copy = await destination.read('site', 'catalog')
  if (!isDeepStrictEqual({ ...copy, version: site.version }, site))
    throw Error('La copia no coincide con el origen.')
  return images.size
}
if (import.meta.main) {
  if (!env.MIGRATION_URI || !env.MIGRATION_DB)
    throw Error('Define MIGRATION_URI y MIGRATION_DB para el destino nuevo.')
  const source = await openStore()
  try {
    env.MONGODB_DB = env.MIGRATION_DB
    delete env.PREVIEW_MODE
    const destination = await openStore(env.MIGRATION_URI)
    try {
      console.log(
        'Catálogo verificado. Imágenes copiadas:',
        await migrateCatalog(source, destination),
      )
    } finally {
      await destination.close()
    }
  } finally {
    await source.close()
  }
}
