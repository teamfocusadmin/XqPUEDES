import { base, env, preview, now, day, token } from './config.js'
const escape = (v) =>
  String(v)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const date = (t) => new Date(t).toLocaleDateString('es', { dateStyle: 'long', timeZone: 'UTC' })
const templates = {
  otp: ['Código de acceso al panel', 'Tu código caduca en cinco minutos. No lo compartas.'],
  verify: [
    'Verifica tu correo',
    'Confirma tu dirección para entrar a #XqPUEDES. El enlace dura 24 horas.',
    'Verificar correo',
  ],
  reset: [
    'Cambia tu contraseña',
    'Este enlace dura 30 minutos. Si no lo solicitaste, puedes ignorarlo.',
    'Crear contraseña',
  ],
  invite: [
    'Tu cuenta en #XqPUEDES',
    'La administración te ha invitado. Crea tu contraseña en los próximos 30 minutos.',
    'Crear contraseña',
  ],
  security: [
    'Aviso de seguridad',
    'Detectamos un acceso desde otro navegador o un cambio de seguridad. Revisa tus equipos y cambia la contraseña si no lo reconoces.',
  ],
  received: [
    'Pago en revisión',
    'El equipo revisará el pago antes de activar tu membresía. No necesitas volver a pagar.',
  ],
  rejected: [
    'Revisión de tu pago',
    'No se ha activado la membresía de esta compra. Contacta con soporte para revisar el pago y su devolución.',
  ],
  welcome: [
    '¡Te damos la bienvenida a #XqPUEDES! Tu evolución comienza hoy.',
    'Pago recibido y membresía activada. Elige un programa, explora las recetas y registra tu primer entrenamiento en Mi progreso.',
  ],
  renewed: [
    'Renovación exitosa',
    'Pago recibido. Tu membresía se ha renovado y tu progreso se conserva.',
  ],
  changed: [
    'Cambio de membresía',
    'El plan asociado a tu cuenta ha cambiado. Revisa tus fechas en Mi cuenta.',
  ],
  soon: [
    'Tu membresía está por vencer',
    'Puedes renovarla desde tu cuenta para seguir entrenando.',
  ],
  expired: ['Tu membresía ha vencido', 'Tu progreso se conserva. Puedes volver cuando quieras.'],
  declined: [
    'Pago rechazado',
    'No pudimos confirmar tu compra. Revisa el método de pago e inténtalo de nuevo.',
  ],
  refund: [
    'Reembolso confirmado',
    'Se ha reembolsado tu compra. Si necesitas ayuda, contacta con soporte.',
  ],
}
export async function send(
  to,
  name,
  kind,
  link = '/cuenta',
  membership = null,
  id = token(),
  otp = '',
) {
  const [subject, copy, button = 'Entrar a mi cuenta'] = templates[kind]
  const info = membership
    ? '<p><b>' +
      escape(membership.title) +
      '</b><br>Inicio · ' +
      date(membership.start) +
      '<br>' +
      (membership.end ? 'Vencimiento · ' + date(membership.end) : 'Pago único') +
      '</p>'
    : ''
  const html =
    '<div style="background:#f4f4f5;padding:30px;font:16px/1.6 Arial;color:#18181b"><div style="max-width:510px;background:white;padding:32px;border-radius:15px;margin:auto"><b style="font-size:22px"><span style="color:#fc5f2b">#</span>XqPUEDES</b><h1 style="font-weight:400">Hola, ' +
    escape(name) +
    '</h1><p>' +
    copy +
    (otp ? '<h2>' + escape(otp) + '</h2>' : '') +
    '</p>' +
    info +
    '<p style="padding:20px 0"><a style="border-radius:30px;padding:14px 22px;background:#18181b;color:white;text-decoration:none" href="' +
    escape(base + link) +
    '">' +
    button +
    ' →</a></p><small>Equipo #XqPUEDES · ' +
    escape(env.SUPPORT_EMAIL || 'Soporte') +
    '</small></div></div>'
  if (preview) return
  if (!env.RESEND_API_KEY) {
    console.info('[Correo local]', kind, otp || base + link)
    return
  }
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + env.RESEND_API_KEY,
      'Content-Type': 'application/json',
      'Idempotency-Key': id,
    },
    body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, html }),
    signal: AbortSignal.timeout(12000),
  })
  if (!r.ok) throw Error('Correo no disponible')
}
export function queue(user, kind) {
  if (user.deleted || preview) return
  user.outbox.push({ kind, id: token(), membership: user.membership })
}
export async function deliver(db, u) {
  for (const m of u.outbox) {
    try {
      await send(u.email, u.name, m.kind, '/cuenta', m.membership, m.id)
      await db.update('users', u._id, (v) => {
        v.outbox = v.outbox.filter((x) => x.id !== m.id)
        return v
      })
    } catch {
      console.warn('Correo pendiente de reintento')
      break
    }
  }
}
function reminder(u) {
  const end = u.membership?.end
  if (!end || u.disabled) return
  const kind = end <= now() ? 'expired' : end - now() <= 5 * day ? 'soon' : null
  if (kind && u.reminded !== kind + end) return kind
}
export async function dispatch(db) {
  for await (let u of db.mailCandidates(now() + 5 * day)) {
    if (reminder(u))
      u = await db.update('users', u._id, (v) => {
        const kind = reminder(v)
        if (!kind) return
        v.reminded = kind + v.membership.end
        queue(v, kind)
        return v
      })
    if (u.outbox.length) await deliver(db, u)
  }
}
