import { Review, paymentLabel } from './subscriptions'
import React, { useState } from 'react'
import { Download, Activity, Wallet, RotateCcw } from 'lucide-react'
import { api, useTask, Button, usd, date, Chips, Empty } from './ui'
export function Reports({ data, selectTab }) {
  const { site, popularity } = data
  const users = data.users.filter((u) => !u.deleted)
  const [range, setRange] = useState('Meses')
  const { busy, error, run } = useTask()
  const payments = data.users
    .flatMap((u) => u.payments.map((p) => ({ ...p, name: u.name })))
    .filter((p) => !p.method || p.review === 'approved')
  const time = new Date()
  const code = (t) =>
    new Date(t).toISOString().slice(0, range === 'Días' ? 10 : range === 'Meses' ? 7 : 4)
  const series = Array.from(
    { length: range === 'Días' ? 7 : range === 'Meses' ? 6 : 3 },
    (_, i) => {
      const d = new Date(time)
      if (range === 'Días') d.setUTCDate(d.getUTCDate() - 6 + i)
      else if (range === 'Meses') {
        d.setUTCDate(1)
        d.setUTCMonth(d.getUTCMonth() - 5 + i)
      } else d.setUTCFullYear(d.getUTCFullYear() - 2 + i)
      const key = code(d)
      const total = payments.reduce(
        (sum, p) =>
          sum +
          (code(p.at) === key ? p.amount : 0) -
          (p.refunded && code(p.refundedAt || p.at) === key ? p.amount : 0),
        0,
      )
      return {
        key,
        total: total / 100,
        label:
          range === 'Años'
            ? key
            : d.toLocaleString('es', {
                timeZone: 'UTC',
                month: 'short',
                ...(range === 'Días' && { day: 'numeric' }),
              }),
      }
    },
  )
  const min = Math.min(0, ...series.map((s) => s.total))
  const span = Math.max(1, Math.max(0, ...series.map((s) => s.total)) - min)
  const zero = (-min / span) * 100
  const paid = users.filter((u) =>
    u.payments.some((p) => !p.refunded && (!p.method || p.review === 'approved')),
  )
  const repeats = paid.filter(
    (u) =>
      u.payments.filter((p) => !p.refunded && (!p.method || p.review === 'approved')).length > 1,
  )
  const cancelled = paid.filter((u) => u.cancelled)
  const recent = users.filter((u) => u.recent).length
  const top = Object.entries(popularity)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
  const [chosen, select] = useState(null)
  const point = series.find((s) => s.key === chosen) || series.at(-1)
  const rate = (n) => (paid.length ? Math.round((n / paid.length) * 100) + '%' : '—')
  async function download() {
    const { default: write } = await import('write-excel-file/browser')
    const table = [
      ['Fecha UTC', 'Nombre', 'Plan', 'Importe USD', 'Estado', 'Devuelto el'],
      ...payments.map((p) => [
        new Date(p.at).toISOString().slice(0, 10),
        p.name,
        p.title,
        p.amount / 100,
        paymentLabel(p),
        p.refundedAt ? new Date(p.refundedAt).toISOString().slice(0, 10) : '',
      ]),
    ]
    await write(
      table.map((row, i) =>
        row.map((value) => ({
          value,
          type: typeof value === 'number' ? Number : String,
          fontWeight: i ? 'normal' : 'bold',
        })),
      ),
      { columns: table[0].map(() => ({ width: 22 })) },
    ).toFile('Pagos-XqPUEDES.xlsx')
  }
  return (
    <div className="report stack">
      <div className="row between">
        <Chips
          options={['Días', 'Meses', 'Años']}
          value={range}
          set={(v) => {
            setRange(v)
            select(null)
          }}
        />
        <Button className="line" disabled={busy} onClick={() => run(download)}>
          <Download />
          Exportar pagos a Excel
        </Button>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="report-grid">
        <section className="panel graph stack">
          <div className="row between">
            <small className="tag">Ingresos netos · {point.key}</small>
            <Wallet />
          </div>
          <h2>{usd(point.total)}</h2>
          <div
            className="bars"
            style={{
              background:
                'linear-gradient(to top, transparent ' +
                zero +
                '%, #dedee3 ' +
                zero +
                '%, #dedee3 calc(' +
                zero +
                '% + 1px), transparent calc(' +
                zero +
                '% + 1px))',
            }}
          >
            {series.map((s) => (
              <button
                key={s.key}
                aria-pressed={point === s}
                aria-label={s.key + ' ' + usd(s.total)}
                onClick={() => select(s.key)}
              >
                <span
                  style={{
                    position: 'absolute',
                    bottom: zero + (Math.min(0, s.total) / span) * 100 + '%',
                    height: Math.max(s.total ? 1 : 0, (Math.abs(s.total) / span) * 100) + '%',
                    borderRadius: s.total < 0 ? '2px 2px 6px 6px' : undefined,
                  }}
                />
                <small>{s.label}</small>
              </button>
            ))}
          </div>
          <small>Pagos menos reembolsos · UTC · antes de comisiones e impuestos</small>
        </section>
        <section className="panel stack">
          <div className="row between">
            <h3>Más entrenados</h3>
            <Activity />
          </div>
          <small>Sesiones completadas en 30 días</small>
          {top.length ? (
            top.map(([id, n]) => {
              const w = site.workouts.find((w) => w.id === id)
              return (
                <div key={id} className="ranking">
                  {w && <img src={w.image} alt="" />}
                  <div>
                    {w?.title || id}
                    <progress max={top[0][1]} value={n} />
                  </div>
                  <strong>{n}</strong>
                </div>
              )
            })
          ) : (
            <Empty>Aún no hay actividad.</Empty>
          )}
        </section>
      </div>
      <div className="grid metrics">
        {[
          [recent, 'Con actividad · 30 días', users.length - recent + ' sin actividad'],
          [rate(repeats.length), 'Recompra', repeats.length + ' con dos o más compras'],
          [rate(cancelled.length), 'Cancelación', cancelled.length + ' con baja registrada'],
        ].map(([n, t, s]) => (
          <button
            className="panel"
            key={t}
            onClick={() =>
              selectTab(
                'users',
                t === 'Recompra' ? t : t === 'Cancelación' ? 'Con baja' : 'Con actividad',
              )
            }
          >
            <small>{t}</small>
            <h3>{n}</h3>
            <small>{s}</small>
          </button>
        ))}
      </div>
      <small>
        Las tasas históricas se calculan sobre {paid.length} cuentas con algún pago sin reembolso.
        La recompra incluye cambios de plan. El vencimiento natural no cuenta como baja.
      </small>
    </div>
  )
}
export function Refund({ item, done }) {
  const { run, busy, error } = useTask()
  return (
    <div className="stack">
      <h2>{item.title}</h2>
      <p>
        {item.email} · {date(item.at)}
      </p>
      <h3>{usd(item.amount / 100)}</h3>
      <Review item={item} done={done} />
      {item.refunded || item.pending || item.id.startsWith('manual-') ? null : (
        <Button
          disabled={busy}
          onClick={() => {
            if (
              confirm(
                '¿Devolver el pago completo de ' +
                  usd(item.amount / 100) +
                  '? Se recalculará el acceso.',
              )
            )
              run(async () => {
                await api('admin/refund', { uid: item.uid, payment: item.id })
                await done()
              })
          }}
        >
          <RotateCcw />
          {item.id.startsWith('demo-') ? 'Simular devolución' : 'Reembolsar pago completo'}
        </Button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
