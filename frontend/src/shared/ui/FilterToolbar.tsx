import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react'
import { Icon } from './Icon'
import './FilterToolbar.css'

interface FilterToolbarProps {
  /** Controles de filtro: `SearchField`, `SelectField`, `DateField`. */
  children: ReactNode
  /** A la derecha: el contador de resultados («Mostrando 11 ventas») o el selector de vista. */
  aside?: ReactNode
  label?: string
}

/** Barra horizontal única de búsqueda y filtros: todos los controles comparten la misma altura (36 px). */
export function FilterToolbar({ children, aside, label = 'Filtros' }: FilterToolbarProps) {
  return (
    <div className="filter-toolbar" role="group" aria-label={label}>
      <div className="filter-toolbar__controls">{children}</div>
      {aside ? <div className="filter-toolbar__aside">{aside}</div> : null}
    </div>
  )
}

/** Buscador con lupa; el `label` queda oculto pero sigue disponible para lectores de pantalla. */
export function SearchField({ label, ...rest }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="filter-search">
      <span className="visually-hidden">{label}</span>
      <Icon name="search" size={16} />
      <input type="search" {...rest} />
    </label>
  )
}

/** Select propio: sin la flecha nativa, con un `ChevronDown` dentro del control y con aire a la derecha. */
export function SelectField({
  label,
  children,
  ...rest
}: { label: string; children: ReactNode } & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className="filter-select">
      <span className="visually-hidden">{label}</span>
      <select {...rest}>{children}</select>
      <Icon name="chevronDown" size={16} />
    </label>
  )
}

/** Fecha en línea y compacta: «Desde [fecha]». */
export function DateField({ label, ...rest }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="filter-date">
      <span>{label}</span>
      <input type="date" {...rest} />
    </label>
  )
}
