import React, { useState } from 'react'
import { ArrowUpRight, UsersRound, CheckCircle2, Clock3 } from 'lucide-react'
import { api, Button, Field, useTask, date, usd } from './ui'

export const waiting = (p) => p.review === 'waiting' && !p.refunded && !p.pending
export const paymentLabel = (p) =>
  p.refunded
    ? 'Reembolsado'
    : p.pending
      ? 'Devolución pendiente'
      : waiting(p)
        ? 'Por aprobar'
        : p.review === 'rejected'
          ? 'No aprobado'
          : 'Aprobado'
const moment = (at) =>
  new Date(at).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' })
export function Plans({ plans, users, open, edit }) {
  return (
    <section className="grid plan-admin">
      {plans.map((p) => {
        const list = users.filter((u) => u.membership?.plan === p.id)
        return (
          <article className="panel stack" key={p.id}>
            <button className="stack" onClick={() => open(p.id)}>
              <div className={'pass ' + p.id}>
                <small>{p.published ? 'Publicado' : 'Borrador'}</small>
                <h3>{p.title}</h3>
                <span>
                  {usd(p.price)} · {p.months ? p.months + ' meses' : 'Pago único'}
                </span>
              </div>
              <div className="between">
                <span className="inline">
                  <UsersRound size={18} />
                  {list.length} suscriptores
                </span>
                <ArrowUpRight />
              </div>
              <small>
                {list.filter((u) => u.active).length} activos ·{' '}
                {list.filter((u) => !u.active).length} inactivos
              </small>
            </button>
            <Button className="line" onClick={() => edit(p)}>
              Editar plan
            </Button>
          </article>
        )
      })}
    </section>
  )
}

export function Review({ item, done }) {
  const [reason, set] = useState('')
  const { run, busy, error } = useTask()
  function submit(action) {
    if (
      !confirm(
        action === 'approve'
          ? '¿Activar ' + item.title + ' para ' + item.email + '?'
          : '¿Denegar la activación? El dinero no se devuelve automáticamente.',
      )
    )
      return
    run(async () => {
      await api('admin/membership/' + item.uid, { payment: item.id, action, reason })
      await done(action === 'approve' ? 'Membresía activada' : 'Acceso no aprobado')
    })
  }
  return (
    <div className="stack review">
      <div className="inline">
        {waiting(item) ? <Clock3 size={17} /> : <CheckCircle2 size={17} />}
        {paymentLabel(item)}
      </div>
      <small>
        {item.method
          ? (item.id.startsWith('demo-') ? 'Simulación · ' : '') + item.method
          : item.id.startsWith('demo-')
            ? 'Pago simulado'
            : 'Cobro confirmado por Stripe'}{' '}
        · {item.id}
      </small>
      {item.method && (
        <div className="info">
          <b>Referencia declarada · {item.receiptNumber}</b>
          <p>
            Comprueba la referencia y el importe en la cuenta receptora antes de aprobar. Verifica
            que el mismo pago no se haya utilizado para otra cuenta.
          </p>
        </div>
      )}
      {item.receipt && (
        <a className="text-link" href={item.receipt} target="_blank" rel="noreferrer">
          Abrir recibo
        </a>
      )}
      {item.reviewedAt && <small>Revisión · {moment(item.reviewedAt)}</small>}
      {waiting(item) && (
        <>
          <p>
            Comprueba el importe y la cuenta. El plazo empieza al aprobar y se conserva el tiempo
            vigente en renovaciones.
          </p>
          <Field
            label="Nota interna (obligatoria para rechazar)"
            maxLength={240}
            value={reason}
            onChange={(e) => set(e.target.value)}
          />
          <Button className="coral" disabled={busy} onClick={() => submit('approve')}>
            Aprobar y activar
          </Button>
          <Button
            className="line"
            disabled={busy || reason.trim().length < 4}
            onClick={() => submit('reject')}
          >
            Rechazar activación
          </Button>
          <small>Rechazar no genera un reembolso. Gestiona la devolución por separado.</small>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
export function Dossier({ user: u, data, done, showPayment }) {
  const [plan, choose] = useState(''),
    [reason, set] = useState('')
  const { run, error, busy } = useTask()
  const m = u.membership,
    plans = data.site.plans
  const target = plans.find((p) => p.id === plan)
  const history = [
    { at: u.created, title: 'Alta de la cuenta' },
    ...u.changes,
    ...u.enrollments.map((e) => ({
      at: e.since,
      title:
        'Primera inscripción · ' + (data.site.programs.find((p) => p.id === e.id)?.title || e.id),
    })),
    ...u.payments.flatMap((p) => [
      {
        at: p.at,
        title:
          (p.method
            ? 'Pago informado por ' + p.method
            : p.id.startsWith('demo-')
              ? 'Pago simulado'
              : 'Cobro verificado') +
          ' · ' +
          p.title +
          ' · ' +
          usd(p.amount / 100),
      },
      ...(p.refundedAt ? [{ at: p.refundedAt, title: 'Reembolso · ' + p.title }] : []),
    ]),
    ...u.decisions.map((d) => ({
      at: d.at,
      title:
        { approve: 'Activación', reject: 'Rechazo', change: 'Cambio de plan' }[d.action] +
        ' · ' +
        d.from +
        ' → ' +
        d.to,
      detail: [data.users.find((x) => x.uid === d.actor)?.name, d.payment, d.reason]
        .filter(Boolean)
        .join(' · '),
    })),
    ...data.events
      .filter(
        (e) =>
          e.resource === u.uid &&
          e.status === 200 &&
          ['cancel', 'extend', 'disable', 'enable', 'editor', 'member', 'logout'].includes(
            e.action,
          ),
      )
      .map((e) => ({
        at: e.at,
        title: {
          cancel: 'Fin de membresía',
          extend: 'Ampliación de 7 días',
          enable: 'Cuenta habilitada',
          disable: 'Cuenta suspendida',
          editor: 'Permisos de edición',
          member: 'Retirada de edición',
          logout: 'Cierre de sesiones',
        }[e.action],
      })),
  ].sort((a, b) => b.at - a.at)
  return (
    <>
      <small>
        {[
          u.place,
          u.level,
          u.days?.length && u.days.length + ' días por semana',
          u.monthly && u.monthly + ' sesiones al mes',
          u.completed + ' entrenamientos completados',
        ]
          .filter(Boolean)
          .join(' · ')}
      </small>
      {u.payments.length > 0 && (
        <div>
          <b>Pagos y validación</b>
          {u.payments.map((p) => (
            <button
              className="listrow"
              key={p.id}
              onClick={() => showPayment({ ...p, uid: u.uid, email: u.email })}
            >
              <div>
                {p.title} · {usd(p.amount / 100)}
                <small>
                  {moment(p.at)} · {paymentLabel(p)}
                </small>
              </div>
              <ArrowUpRight size={18} />
            </button>
          ))}
        </div>
      )}
      {u.active && !u.admin && m.payment && (
        <details>
          <summary>Cambiar membresía</summary>
          <div className="stack review">
            <label className="field">
              Nuevo plan
              <select value={plan} onChange={(e) => choose(e.target.value)}>
                <option value="">Elige un plan</option>
                {plans
                  .filter((p) => p.published && p.id !== m.plan)
                  .map((p) => (
                    <option value={p.id} key={p.id}>
                      {p.title}
                    </option>
                  ))}
              </select>
            </label>
            {target && (
              <p>
                Reemplaza el plazo actual por{' '}
                {target.months ? target.months + ' meses desde hoy' : 'acceso sin vencimiento'}.
                Máximo de {target.devices} equipos. Se cerrarán las sesiones que excedan ese límite.
                Sin nuevo cobro.
              </p>
            )}
            <Field
              label="Motivo del cambio"
              maxLength={240}
              value={reason}
              onChange={(e) => set(e.target.value)}
            />
            <Button
              disabled={!target || busy || reason.trim().length < 4}
              onClick={() => {
                if (
                  confirm('¿Cambiar ' + m.title + ' por ' + target.title + ' para ' + u.email + '?')
                )
                  run(async () => {
                    await api('admin/membership/' + u.uid, {
                      action: 'change',
                      payment: m.payment,
                      current: m.plan,
                      plan,
                      reason,
                    })
                    await done('Membresía actualizada')
                  })
              }}
            >
              Confirmar cambio
            </Button>
            {error && <p role="alert">{error}</p>}
          </div>
        </details>
      )}
      <details open>
        <summary>Historial de la cuenta</summary>
        <ol className="timeline">
          {history.map((h, i) => (
            <li key={i}>
              <small>{moment(h.at)}</small>
              {h.title}
              {h.detail && <small>{h.detail}</small>}
            </li>
          ))}
        </ol>
      </details>
    </>
  )
}
