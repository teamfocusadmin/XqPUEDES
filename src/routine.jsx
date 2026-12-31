import React, { useRef, useState, useEffect, useImperativeHandle } from 'react'
import { Play, Pause, Check, RotateCcw, RefreshCw } from 'lucide-react'
import { api, useApp, Button, Field, two } from './ui'
export function Routine({ item, detail, saved, requestId, complete, ref }) {
  const { setUser, notify, user } = useApp()
  const blocks = detail.blocks
  const initial = {
    index: 0,
    set: 1,
    rest: false,
    remaining: blocks[0].seconds,
    alternate: false,
    logs: [],
    requestId,
  }
  const [s, update] = useState(saved && blocks[saved.index] ? saved : initial)
  const block = blocks[s.index]
  const [running, toggle] = useState(false),
    [reps, repsSet] = useState(block.reps),
    [kg, load] = useState(0)
  const last = useRef(s),
    queue = useRef(Promise.resolve()),
    mounted = useRef(true)
  const remaining = useRef(s.remaining)
  function persist(draft) {
    if (!user?.active) return
    queue.current = queue.current
      .catch(() => {})
      .then(() => api('routine/' + item.id, { draft }, 'PUT'))
      .then((u) => {
        if (mounted.current) setUser(u)
      })
      .catch(() => notify('No se guardó el punto de pausa. Revisa la conexión.'))
  }
  function save(next, play = false) {
    last.current = next
    remaining.current = next.remaining
    update(next)
    toggle(play)
    persist(next)
  }
  function pause() {
    save({ ...last.current, remaining: remaining.current })
  }
  useImperativeHandle(ref, () => ({ pause, logs: s.logs }))
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const nextBlock = s.set === block.sets
  const nextIndex = s.index + Number(nextBlock)
  function advance() {
    const target = blocks[nextIndex]
    const next = {
      ...s,
      rest: false,
      set: nextBlock ? 1 : s.set + 1,
      index: nextIndex,
      remaining: target.seconds,
      alternate: !nextBlock && s.alternate,
    }
    if (nextBlock) {
      repsSet(target.reps)
      load(0)
    }
    save(next, true)
  }
  function record() {
    const logs = [
      ...s.logs,
      { index: s.index, set: s.set, reps: Number(reps), kg: Number(kg), alternate: s.alternate },
    ]
    if (nextIndex >= blocks.length) {
      save({ ...s, remaining: 0, logs })
      if (user?.active) complete()
      else notify('¡Hoy cumpliste! Sesión terminada.')
      return
    }
    if (!nextBlock && block.rest) {
      save({ ...s, logs, rest: true, remaining: block.rest }, true)
      return
    }
    const target = blocks[nextIndex]
    if (nextBlock) {
      repsSet(target.reps)
      load(0)
    }
    save(
      {
        ...s,
        logs,
        set: nextBlock ? 1 : s.set + 1,
        index: nextIndex,
        remaining: target.seconds,
        alternate: !nextBlock && s.alternate,
      },
      false,
    )
  }
  useEffect(() => {
    if (!running) return
    const until = Date.now() + remaining.current * 1000
    const tick = setInterval(() => {
      const n = Math.max(0, Math.ceil((until - Date.now()) / 1000))
      if (n === remaining.current) return
      remaining.current = n
      const state = { ...last.current, remaining: n }
      update(state)
      if (!n) {
        clearInterval(tick)
        if (s.rest) advance()
        else save(state)
      } else if (n % 10 === 0) persist(state)
    }, 200)
    const hide = () => {
      if (document.hidden) pause()
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      clearInterval(tick)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [running, s.index, s.set, s.rest])
  const finished = s.logs.length === blocks.reduce((n, b) => n + b.sets, 0)
  const valid =
    kg !== '' &&
    reps !== '' &&
    Number.isInteger(Number(reps)) &&
    reps >= 0 &&
    reps <= 500 &&
    kg >= 0 &&
    kg <= 1000
  return (
    <section className="training">
      <div className="timer">
        <img className="cover" src={item.image} alt="" />
        <small>
          {s.rest
            ? 'DESCANSO · SIGUE LA SERIE ' + (s.set + 1)
            : 'BLOQUE ' + (s.index + 1) + ' / ' + blocks.length}
        </small>
        <span>
          {two(Math.floor(s.remaining / 60))}:{two(s.remaining % 60)}
        </span>
        <div className="row">
          {!!s.remaining && (
            <Button className="coral" onClick={() => (running ? pause() : save(s, true))}>
              {running ? (
                <>
                  <Pause />
                  Pausar
                </>
              ) : (
                <>
                  <Play />
                  {s.remaining === block.seconds && !s.rest ? 'Empezar' : 'Continuar'}
                </>
              )}
            </Button>
          )}
          <button
            className="circle"
            aria-label="Reiniciar entrenamiento"
            onClick={() => {
              if (confirm('¿Reiniciar y borrar las series de esta sesión?')) {
                save(initial)
                repsSet(blocks[0].reps)
                load(0)
              }
            }}
          >
            <RotateCcw />
          </button>
        </div>
      </div>
      <div className="panel stack">
        <small className="tag">
          {finished
            ? 'Sesión terminada'
            : s.rest
              ? 'Recuperación'
              : 'Serie ' + s.set + ' de ' + block.sets}
        </small>
        <h3>{s.alternate ? block.alt : block.title}</h3>
        <progress
          aria-label="Series completadas"
          max={blocks.reduce((n, b) => n + b.sets, 0)}
          value={s.logs.length}
        />
        {finished ? (
          user?.active ? (
            <Button onClick={complete}>Guardar sesión</Button>
          ) : (
            <Button to="/entrenamientos">Ver más entrenamientos</Button>
          )
        ) : s.rest ? (
          <Button onClick={advance}>Omitir descanso</Button>
        ) : (
          <>
            {block.alt && (
              <button
                className="inline"
                onClick={() => {
                  load(0)
                  save({ ...s, alternate: !s.alternate, remaining: block.seconds })
                }}
              >
                <RefreshCw size={16} />
                {s.alternate ? 'Volver al ejercicio original' : 'Alternativa sin equipo'}
              </button>
            )}
            <div className="pair">
              <Field
                label="Repeticiones"
                type="number"
                value={reps}
                min="0"
                max="500"
                onChange={(e) => repsSet(e.target.value)}
              />
              <Field
                label="Carga (kg)"
                type="number"
                min="0"
                max="1000"
                step="0.5"
                value={kg}
                onChange={(e) => load(e.target.value)}
              />
            </div>
            <small>
              Confirma lo que hiciste. Deja en cero lo que no corresponda. Descansa cuando lo
              necesites.
            </small>
            <Button disabled={!valid} onClick={record}>
              <Check />
              Completar serie
            </Button>
          </>
        )}
        <small>
          {s.logs.length} series registradas ·{' '}
          {user?.active ? 'Guardado automático' : 'Sin guardar en tu cuenta'}
        </small>
      </div>
    </section>
  )
}
