import React, { useState } from 'react'
import { materialLink } from './materialLink'
import { Button, Field, api } from './ui'

function Preview({ item }) {
  const external = materialLink(item.href)
  return (
    <div className="material-view stack">
      {item.type === 'Imagen' ? (
        <img src={item.href} alt={item.title} />
      ) : (
        <iframe
          src={external?.src || item.href}
          title={item.title}
          loading="lazy"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className={item.type === 'PDF' ? 'document-view' : ''}
        />
      )}
      <a className="text-link" href={external?.href || item.href} target="_blank" rel="noopener">
        Abrir {item.type} en otra pestaña
      </a>
    </div>
  )
}
export function Materials({ items }) {
  if (!items?.length) return null
  return (
    <section className="stack block">
      <h3>Materiales de apoyo</h3>
      {items.map((item) => (
        <details key={item.href}>
          <summary>
            {item.title} · {item.type}
          </summary>
          <Preview item={item} />
        </details>
      ))}
    </section>
  )
}
export function MaterialEditor({ items = [], update, busy, run }) {
  const [link, setLink] = useState('')
  const [error, warn] = useState('')
  const parsed = materialLink(link)
  function add(item, title) {
    if (items.some((m) => m.href === item.href)) return warn('Este material ya está añadido.')
    update('materials', [
      ...items,
      { href: item.href, type: item.type, title: title.slice(0, 100) },
    ])
    setLink('')
    warn('')
  }
  return (
    <section className="panel stack">
      <h3>Materiales de apoyo</h3>
      <small>
        Hasta 10 materiales. Se muestran con la visibilidad de la ficha. Los enlaces externos
        dependen de los permisos del proveedor. Comparte enlaces de visualización.
      </small>
      {items.map((item, i) => (
        <div key={item.href} className="stack">
          <Field
            label={'Título · ' + item.type}
            required
            maxLength={100}
            value={item.title}
            onChange={(e) =>
              update(
                'materials',
                items.map((m, n) => (n === i ? { ...m, title: e.target.value } : m)),
              )
            }
          />
          <Preview item={item} />
          <button
            disabled={busy}
            className="text-link"
            type="button"
            onClick={() =>
              update(
                'materials',
                items.filter((_, n) => n !== i),
              )
            }
          >
            Quitar material
          </button>
        </div>
      ))}
      {items.length < 10 && (
        <>
          <label className="btn line upload">
            Subir PDF o imagen
            <input
              type="file"
              disabled={busy}
              accept="application/pdf,image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const file = e.target.files[0]
                e.target.value = ''
                if (file) run(async () => add(await api('admin/material', file), file.name))
              }}
            />
          </label>
          <small>PDF, JPG, PNG o WebP de hasta 6 MB.</small>
          <Field
            label="Enlace de Canva o YouTube"
            placeholder="https://"
            value={link}
            onChange={(e) => {
              setLink(e.target.value)
              warn('')
            }}
          />
          {link && !parsed && (
            <small>
              Utiliza el enlace completo de un diseño de Canva o de un vídeo de YouTube.
            </small>
          )}
          {parsed && <Preview item={{ ...parsed, title: parsed.type }} />}
          <Button
            type="button"
            className="line"
            disabled={busy || !parsed}
            onClick={() => add(parsed, parsed.type)}
          >
            Añadir enlace
          </Button>
          {link && <small>Pulsa Añadir enlace antes de guardar la ficha.</small>}
        </>
      )}
      {error && <small role="alert">{error}</small>}
    </section>
  )
}
