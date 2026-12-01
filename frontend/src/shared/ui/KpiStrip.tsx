import { Icon, type IconName } from './Icon'
import './KpiStrip.css'

interface Kpi {
  label: string
  value: string | number
  /** Línea breve bajo la cifra (por ejemplo, el rango o la comparación). */
  hint?: string
  /** `alert` pinta la tarjeta en rojo (por ejemplo, stock crítico mayor que cero). */
  tone?: 'alert'
  /** Icono en una cápsula de color en la esquina de la tarjeta. */
  icon?: IconName
  accent?: 'green' | 'blue' | 'purple'
}

/** Franja de métricas a todo el ancho: N tarjetas iguales, cifra grande con números tabulares, sin enlaces. */
export function KpiStrip({ items, label }: { items: Kpi[]; label?: string }) {
  return (
    <dl className="kpi-strip" style={{ '--kpi-columns': items.length } as React.CSSProperties} aria-label={label}>
      {items.map((item) => (
        <div key={item.label} className={item.tone === 'alert' ? 'kpi-strip__item kpi-strip__item--alert' : 'kpi-strip__item'}>
          <dt>{item.label}</dt>
          {item.icon ? (
            <span className={`kpi-strip__icon kpi-strip__icon--${item.accent ?? 'green'}`} aria-hidden="true">
              <Icon name={item.icon} size={14} />
            </span>
          ) : null}
          <dd>{item.value}</dd>
          {item.hint ? <small>{item.hint}</small> : null}
        </div>
      ))}
    </dl>
  )
}
