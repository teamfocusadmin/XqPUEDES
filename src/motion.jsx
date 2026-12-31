import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Sparkles, X } from 'lucide-react'
import { useApp } from './ui'

export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
export const scrollBehavior = () => (reduced() ? 'instant' : 'smooth')

// Visible by default, including when observers or animation support are unavailable.
export function RevealGrid({ children, className = '' }) {
  const el = useRef(null)
  useLayoutEffect(() => {
    if (reduced() || !window.IntersectionObserver) return
    const grid = el.current
    const observer = new IntersectionObserver(
      (entries) => {
        let step = 0
        for (const { target, isIntersecting } of entries) {
          if (!isIntersecting) continue
          observer.unobserve(target)
          target.style.setProperty('--delay', Math.min(step++, 2) * 70 + 'ms')
          target.classList.remove('waiting')
          target.classList.add('arrived')
        }
      },
      { rootMargin: '0px 0px 16px' },
    )
    for (const card of grid.children) {
      if (card.classList.contains('arrived')) continue
      card.classList.add('waiting')
      observer.observe(card)
    }
    return () => observer.disconnect()
  }, [children])
  return (
    <div className={'grid reveal ' + className} ref={el}>
      {children}
    </div>
  )
}

export function Count({ value }) {
  const [shown, set] = useState(value)
  useLayoutEffect(() => {
    if (!value || reduced()) {
      set(value)
      return
    }
    let frame
    const start = performance.now()
    function step(time) {
      const t = Math.min(1, Math.max(0, (time - start) / 800))
      set(Math.round(value * (1 - (1 - t) ** 3)))
      if (t < 1) frame = requestAnimationFrame(step)
    }
    step(start)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return (
    <span className={value >= 1000 ? 'long-number' : undefined} aria-label={String(value)}>
      <span aria-hidden="true">{shown}</span>
    </span>
  )
}

export function Assistant({ children }) {
  const { path, user } = useApp()
  const panel = useRef(null)
  const trigger = useRef(null)
  const [opened, setOpen] = useState(false)
  const [initiated, init] = useState(false)
  useLayoutEffect(() => {
    if (opened) panel.current.showModal()
  }, [opened])
  const [hidden, setHidden] = useState(path === '/')
  useEffect(() => {
    if (path !== '/') return
    const hero = document.querySelector('.hero')
    const check = () => setHidden(hero?.getBoundingClientRect().bottom > window.innerHeight - 84)
    check()
    window.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    return () => {
      window.removeEventListener('scroll', check)
      window.removeEventListener('resize', check)
    }
  }, [path])
  function close() {
    const dialog = panel.current
    if (!dialog.open) return
    if (reduced() || !dialog.animate) {
      dialog.close()
      return
    }
    const animation = dialog.animate(
      [
        { opacity: 1, transform: 'scale(1)' },
        { opacity: 0, transform: 'translateY(12px) scale(.95)' },
      ],
      { duration: 155, easing: 'ease-in' },
    )
    animation.onfinish = () => dialog.close()
  }
  if (['/chat', '/admin', '/cuenta', '/privacidad'].includes(path) || path.startsWith('/sesion/'))
    return null
  return (
    <>
      <button
        ref={trigger}
        className="assistant-launch"
        aria-label="Abrir asistente"
        aria-haspopup="dialog"
        aria-expanded={opened}
        hidden={hidden}
        onClick={() => {
          init(true)
          setOpen(true)
        }}
      >
        <Sparkles size={20} />
        <span>Asistente</span>
      </button>
      {initiated && (
        <dialog
          ref={panel}
          className="assistant-sheet"
          aria-label="Asistente personal"
          onClose={() => {
            setOpen(false)
            if (!document.querySelector('dialog[open]'))
              trigger.current?.focus({ preventScroll: true })
          }}
          onCancel={(e) => {
            e.preventDefault()
            close()
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) close()
            else if (!user && e.target.closest('.gate button')) panel.current.close()
          }}
        >
          <div className="assistant-surface">
            <div className="between assistant-head">
              <div className="inline">
                <Sparkles size={20} />
                Tu asistente
              </div>
              <button className="circle" aria-label="Cerrar asistente" onClick={close}>
                <X />
              </button>
            </div>
            {children}
          </div>
        </dialog>
      )}
    </>
  )
}
