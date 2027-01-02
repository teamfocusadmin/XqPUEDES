import React from 'react'
import { useApp } from './ui'
export function ContactLinks({ message = 'Hola, necesito ayuda con #XqPUEDES.' }) {
  const {
    config: { contact },
  } = useApp()
  return (
    <div className="stack contact-links">
      <a
        className="btn line"
        href={'https://wa.me/' + contact.phone.slice(1) + '?text=' + encodeURIComponent(message)}
        target="_blank"
        rel="noopener noreferrer"
      >
        WhatsApp {contact.phone.replace(/^(\+507)(\d{4})(\d{4})$/, '$1 $2-$3')}
      </a>
      <a
        className="text-link"
        href={
          'mailto:' +
          contact.email +
          '?subject=' +
          encodeURIComponent('#XqPUEDES') +
          '&body=' +
          encodeURIComponent(message)
        }
      >
        {contact.email}
      </a>
    </div>
  )
}
