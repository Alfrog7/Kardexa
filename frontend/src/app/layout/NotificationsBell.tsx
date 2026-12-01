import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Icon, type IconName } from '@shared/ui/Icon'
import {
  getNotifications,
  markNotificationsRead,
  timeAgo,
  type AppNotification,
  type NotificationFeed,
  type NotificationSeverity,
} from './notifications'
import './NotificationsBell.css'

/** Cada cuánto se consulta si hay avisos nuevos mientras la pestaña está visible. */
const REFRESH_MS = 30_000

const ICONS: Record<NotificationSeverity, IconName> = {
  SUCCESS: 'check',
  INFO: 'bell',
  WARNING: 'archive',
  DANGER: 'close',
}

/**
 * Campana de notificaciones de la cabecera: ventas, anulaciones, turnos (con su faltante), stock bajo y compras.
 * Los avisos los crea el servidor; aquí se consultan cada 30 segundos y al abrir el panel.
 */
export function NotificationsBell() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [feed, setFeed] = useState<NotificationFeed>()
  const [failed, setFailed] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const refresh = useCallback(() => {
    getNotifications()
      .then((loaded) => {
        setFeed(loaded)
        setFailed(false)
      })
      .catch(() => setFailed(true))
  }, [])

  useEffect(() => {
    refresh()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh()
    }, REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [refresh])

  useEffect(() => {
    if (!open) return
    function onPointerDown(event: PointerEvent) {
      if (!ref.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
        ref.current?.querySelector('button')?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  function toggle() {
    if (!open) refresh()
    setOpen((value) => !value)
  }

  async function readAll() {
    try {
      await markNotificationsRead()
      setFeed((current) =>
        current ? { items: current.items.map((item) => ({ ...item, unread: false })), unread: 0 } : current,
      )
    } catch {
      // Si falla, los avisos siguen sin leer y se puede intentar de nuevo.
    }
  }

  function go(item: AppNotification) {
    setOpen(false)
    if (item.link) navigate(item.link)
  }

  const unread = feed?.unread ?? 0
  const items = feed?.items ?? []

  return (
    <div className="bell" ref={ref}>
      <button
        className="bell__button"
        type="button"
        aria-label={unread > 0 ? `Notificaciones, ${unread} sin leer` : 'Notificaciones'}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={toggle}
      >
        <Icon name="bell" size={20} />
        {unread > 0 ? (
          <span className="bell__badge" aria-hidden="true">
            {unread > 9 ? '9+' : unread}
          </span>
        ) : null}
      </button>
      {open ? (
        <div className="bell__panel" role="group" aria-label="Avisos">
          <div className="bell__head">
            <p className="bell__title">Notificaciones</p>
            {unread > 0 ? (
              <button className="bell__read" type="button" onClick={() => void readAll()}>
                Marcar todo como leído
              </button>
            ) : null}
          </div>
          {failed && !feed ? <p className="bell__note">No se pudieron cargar los avisos.</p> : null}
          {items.length === 0 && !failed ? (
            <div className="bell__empty">
              <span className="bell__empty-icon">
                <Icon name="bell" size={22} />
              </span>
              <p>Todo al día</p>
              <small>Aquí verás las ventas, los turnos y el stock bajo apenas ocurran.</small>
            </div>
          ) : null}
          {items.length > 0 ? (
            <ul className="bell__list" aria-label="Avisos recientes">
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`bell__item bell__item--${item.severity.toLowerCase()}${item.unread ? ' bell__item--unread' : ''}`}
                    onClick={() => go(item)}
                  >
                    <span className="bell__icon" aria-hidden="true">
                      <Icon name={ICONS[item.severity]} size={14} />
                    </span>
                    <span className="bell__body">
                      <strong>{item.title}</strong>
                      <span>{item.message}</span>
                      <small>{timeAgo(item.createdAt)}</small>
                    </span>
                    {item.unread ? <span className="bell__dot" aria-label="Sin leer" /> : null}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
