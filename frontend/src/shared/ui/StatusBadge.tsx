import type { ReactNode } from 'react'
import './StatusBadge.css'

export type StatusTone = 'success' | 'warning' | 'danger' | 'neutral'

interface StatusBadgeProps {
  /** `success`: registrada, activa, normal. `warning`: anulada, crítico. `danger`: error, agotado. */
  tone?: StatusTone
  children: ReactNode
  /** Motivo del estado («Cliente devolvió la compra»): se ve al pasar el cursor, nunca con un borde punteado. */
  reason?: string
}

/** Estado en una cápsula con punto de color; el mismo componente en toda la app. */
export function StatusBadge({ tone = 'neutral', children, reason }: StatusBadgeProps) {
  return (
    <span className={`status-badge status-badge--${tone}`} title={reason}>
      <span className="status-badge__dot" aria-hidden="true" />
      {children}
    </span>
  )
}
