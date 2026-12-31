import React, { useState } from 'react'
import {
  ArrowUp,
  ArrowDown,
  ArrowUpRight,
  Pencil,
  Star,
  LockKeyhole,
  Globe2,
  FilePenLine,
  Plus,
  Search,
  RefreshCw,
} from 'lucide-react'
import { api, Button, Empty, pathOf, two, useTask } from './ui'

const visibility = [
  ['draft', 'Borrador', FilePenLine, 'Solo lo ve el equipo en el panel.'],
  [
    'premium',
    'Solo miembros',
    LockKeyhole,
    'La ficha es visible. El contenido completo requiere membresía activa.',
  ],
  [
    'public',
    'Público',
    Globe2,
    'Cualquier visitante puede consultar el contenido sin iniciar sesión.',
  ],
]
function status(row) {
  return !row.published ? 'draft' : row.premium ? 'premium' : 'public'
}

export function Publication({ type, draft, set, site }) {
  const selected = status(draft)
  const privateCount =
    type === 'programs' &&
    draft.sessions.filter((id) => site.workouts.find((w) => w.id === id)?.premium).length
  return (
    <div className="publication stack">
      <div className="visibility" role="group" aria-label="Visibilidad">
        {visibility.map(([key, title, Icon]) => (
          <button
            type="button"
            key={key}
            aria-pressed={selected === key}
            onClick={() =>
              set((d) => ({
                ...d,
                published: key !== 'draft',
                premium: key !== 'public',
                featured: key !== 'draft' && !!d.featured,
              }))
            }
          >
            <Icon size={17} />
            {title}
          </button>
        ))}
      </div>
      <small>
        {visibility.find(([key]) => key === selected)[3]}
        {type === 'workouts' &&
          ' La portada es visible al publicar. Los vídeos completos y el seguimiento requieren membresía.'}
        {type === 'programs' &&
          selected === 'public' &&
          !!privateCount &&
          ' El plan incluye sesiones exclusivas que conservarán su acceso para miembros.'}
      </small>
      {draft.published && (
        <label className="check">
          <input
            type="checkbox"
            checked={!!draft.featured}
            onChange={(e) => set({ ...draft, featured: e.target.checked })}
          />
          Destacar al inicio de la sección
        </label>
      )}
    </div>
  )
}

export function Resources({ site, type, title, edit, create, done }) {
  const [query, search] = useState('')
  const [filter, select] = useState('all')
  const { busy, run, error } = useTask()
  const rows = site[type]
  const published = rows.filter((r) => r.published)
  const normalize = (s) => s.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  const visible = rows.filter(
    (r) =>
      (filter === 'all' || (filter === 'featured' ? r.featured : status(r) === filter)) &&
      normalize([r.title, r.category, r.place, r.goal, r.level, r.tags].join(' ')).includes(
        normalize(query),
      ),
  )
  const filtered = filter !== 'all' || !!query.trim()
  function organize(row, change) {
    run(async () => {
      await api('admin/order/' + type, { change, resource: row.id, version: site.version }, 'PUT')
      await done()
    })
  }
  return (
    <section className="library">
      <div className="row between">
        <div>
          <h2>{title}</h2>
          <small>
            {published.length} en catálogo · {published.filter((r) => r.featured).length} destacados
            · {rows.length - published.length} en borrador
          </small>
        </div>
        <Button disabled={busy} onClick={create}>
          <Plus size={17} />
          Crear
        </Button>
      </div>
      <div className="filters">
        <div className="search">
          <Search size={18} />
          <input
            type="search"
            value={query}
            aria-label="Buscar"
            placeholder={'Buscar en ' + title.toLowerCase()}
            onChange={(e) => search(e.target.value)}
          />
        </div>
        <select
          aria-label="Filtrar recursos"
          value={filter}
          onChange={(e) => select(e.target.value)}
        >
          <option value="all">Todos los recursos</option>
          <option value="featured">Destacados</option>
          {visibility.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        {filtered && (
          <button
            className="text-link"
            onClick={() => {
              search('')
              select('all')
            }}
          >
            Quitar filtros
          </button>
        )}
        <button
          className="inline refresh-library"
          disabled={busy}
          onClick={() => run(() => done('Lista actualizada'))}
        >
          <RefreshCw size={15} />
          Actualizar
        </button>
      </div>
      <small className="order-hint">
        {filtered
          ? 'Quita los filtros para cambiar el orden.'
          : 'La estrella coloca el recurso entre los destacados. Usa las flechas para ordenar cada grupo.'}{' '}
        {type === 'programs' && 'Los tres primeros destacados aparecen en Inicio.'}
      </small>
      {error && <p role="alert">{error}</p>}
      {!visible.length && <Empty>Sin resultados.</Empty>}
      {visible.map((row) => {
        const i = published.indexOf(row)
        const [, label, Icon] = visibility.find(([key]) => key === status(row))
        const canMove = (j) =>
          !filtered && published[j] && !!published[j].featured === !!row.featured
        const star = (row.featured ? 'Quitar de destacados' : 'Destacar') + ' · ' + row.title
        return (
          <div className="resource" key={row.id}>
            <button
              className="listrow"
              disabled={busy}
              onClick={() => edit(row)}
              aria-label={'Editar · ' + row.title}
            >
              <span className="mono">{i < 0 ? '—' : two(i + 1)}</span>
              <img loading="lazy" alt="" src={row.image} />
              <div>
                {row.title}
                <small>
                  {[
                    row.place || row.category,
                    row.minutes && row.minutes + ' min',
                    row.weeks && row.weeks + ' sem',
                    row.level,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
              </div>
              <Pencil size={16} />
            </button>
            <span className={'access-label ' + status(row)}>
              <Icon size={14} />
              {label}
            </span>
            <div className="row resource-actions">
              {row.published && (
                <>
                  <button
                    aria-label={star}
                    title={star}
                    aria-pressed={!!row.featured}
                    disabled={busy}
                    onClick={() => organize(row, row.featured ? 'unfeature' : 'feature')}
                  >
                    <Star fill={row.featured ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    aria-label={'Subir · ' + row.title}
                    disabled={busy || !canMove(i - 1)}
                    onClick={() => organize(row, 'up')}
                  >
                    <ArrowUp />
                  </button>
                  <button
                    aria-label={'Bajar · ' + row.title}
                    disabled={busy || !canMove(i + 1)}
                    onClick={() => organize(row, 'down')}
                  >
                    <ArrowDown />
                  </button>
                  <a
                    aria-label={'Ver ficha · ' + row.title}
                    title="Ver ficha en otra pestaña"
                    href={pathOf(type, row.id)}
                    target="_blank"
                    rel="noopener"
                  >
                    <ArrowUpRight />
                  </a>
                </>
              )}
            </div>
          </div>
        )
      })}
    </section>
  )
}
