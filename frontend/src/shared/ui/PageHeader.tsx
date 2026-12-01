import type { ReactNode } from 'react'
import './PageHeader.css'

interface PageHeaderProps {
  title: string
  /** Una línea breve que explica qué se hace en la pantalla. */
  subtitle?: string
  /** Acciones secundarias (`Exportar CSV`, `Recargar`…), a la izquierda del botón primario. */
  actions?: ReactNode
  /** El único botón primario de la vista (`+ Nuevo producto`…), en el extremo derecho. */
  primary?: ReactNode
}

/** Cabecera de página en una sola línea: título y subtítulo a la izquierda, acciones a la derecha. */
export function PageHeader({ title, subtitle, actions, primary }: PageHeaderProps) {
  return (
    <header className="page-header">
      <div className="page-header__text">
        <h1 className="page-header__title">{title}</h1>
        {subtitle ? <p className="page-header__subtitle">{subtitle}</p> : null}
      </div>
      {actions || primary ? (
        <div className="page-header__actions">
          {actions}
          {primary}
        </div>
      ) : null}
    </header>
  )
}
