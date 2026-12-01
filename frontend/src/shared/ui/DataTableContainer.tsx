import type { ReactNode } from 'react'

/**
 * Contenedor único de toda tabla o listado de registros. Dentro va un `<table className="data-table">`; sus
 * columnas de cifras llevan `data-table__number` tanto en el `<th>` como en el `<td>` (alineadas a la derecha y con
 * números tabulares). El estilo (encabezado de 40 px en mayúsculas de 11 px, filas de 48 px) vive en `global.css`.
 */
export function DataTableContainer({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={['data-table-card', className].filter(Boolean).join(' ')}>{children}</div>
}
