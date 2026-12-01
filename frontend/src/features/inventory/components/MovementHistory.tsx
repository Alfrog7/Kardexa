import { useEffect, useMemo, useState } from 'react'
import { ApiError } from '@shared/api/http'
import { formatDateTime, formatQuantity } from '@shared/lib/format'
import { ActionButton } from '@shared/ui/ActionButton'
import { Button } from '@shared/ui/Button'
import { DataTableContainer } from '@shared/ui/DataTableContainer'
import { Icon } from '@shared/ui/Icon'
import { StatusBadge } from '@shared/ui/StatusBadge'
import { listMovements, type MovementPage, type MovementType, type ProductOption } from '../api/inventory'
import { MOVEMENT_LABELS } from './movementLabels'

interface HistoryResult {
  query: object
  page?: MovementPage
  error?: string
}

interface MovementHistoryProps {
  from: string
  to: string
  type: MovementType | ''
  /** Cambia para volver a consultar (botón «Recargar» de la cabecera). */
  attempt: number
  /** Abre el kárdex del producto del movimiento. */
  onOpenProduct: (product: ProductOption) => void
}

/** Historial general del inventario: qué entró y salió, de qué producto, cuándo y quién lo hizo. Los filtros viven en la página. */
export function MovementHistory({ from, to, type, attempt: outerAttempt, onOpenProduct }: MovementHistoryProps) {
  const [page, setPage] = useState(0)
  const [retry, setRetry] = useState(0)
  const [result, setResult] = useState<HistoryResult>()

  const invalidRange = Boolean(from && to && from > to)
  const query = useMemo(() => ({ from, to, type, page, attempt: outerAttempt + retry }), [from, to, type, page, outerAttempt, retry])

  useEffect(() => {
    if (query.from && query.to && query.from > query.to) return
    let current = true
    listMovements(query.from, query.to, query.type, query.page)
      .then((found) => {
        if (current) setResult({ query, page: found })
      })
      .catch((error: unknown) => {
        if (current) {
          setResult({ query, error: error instanceof ApiError ? error.message : 'No pudimos cargar el historial.' })
        }
      })
    return () => {
      current = false
    }
  }, [query])

  const loading = !invalidRange && result?.query !== query
  const found = invalidRange ? undefined : result?.page

  return (
    <section className="inventory__history" aria-label="Historial general">
      {loading ? (
        <p className="muted" role="status">
          Cargando historial…
        </p>
      ) : null}

      {result?.error && !loading && !invalidRange ? (
        <div className="alert" role="alert">
          <p>{result.error}</p>
          <Button variant="secondary" onClick={() => setRetry((value) => value + 1)}>
            Reintentar
          </Button>
        </div>
      ) : null}

      {found && found.content.length === 0 && !loading ? (
        <p className="muted">No hay movimientos en estas fechas. Las compras, ventas y ajustes aparecerán aquí.</p>
      ) : null}

      {found && found.content.length > 0 ? (
        <DataTableContainer>
          <table className="data-table" aria-label="Historial de movimientos">
            <thead>
              <tr>
                <th scope="col">Fecha</th>
                <th scope="col">Producto</th>
                <th scope="col">Tipo</th>
                <th scope="col" className="data-table__number">
                  Cantidad
                </th>
                <th scope="col" className="data-table__number">
                  Saldo
                </th>
                <th scope="col">Usuario</th>
                <th scope="col" className="data-table__number">
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody>
              {found.content.map(({ productId, productCode, productName, movement }) => (
                <tr key={movement.id}>
                  <td data-label="Fecha">{formatDateTime(movement.occurredAt)}</td>
                  <td data-label="Producto">
                    {productName}
                    <span className="inventory__code">{productCode}</span>
                  </td>
                  <td data-label="Tipo">
                    <StatusBadge tone={movement.direction === 'IN' ? 'success' : 'neutral'}>
                      {MOVEMENT_LABELS[movement.type]}
                    </StatusBadge>
                  </td>
                  <td data-label="Cantidad" className="data-table__number">
                    <span className={movement.direction === 'IN' ? 'inventory__in' : 'inventory__out'}>
                      {movement.direction === 'IN' ? '+' : '−'}
                      {formatQuantity(movement.quantity)}
                    </span>
                  </td>
                  <td data-label="Saldo" className="data-table__number">
                    {formatQuantity(movement.balanceAfter)}
                  </td>
                  <td data-label="Usuario">{movement.user}</td>
                  <td data-label="Acciones" className="data-table__number">
                    <ActionButton
                      icon="history"
                      label={`Ver kárdex de ${productName}`}
                      onClick={() => onOpenProduct({ id: productId, code: productCode, name: productName })}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {found.totalPages > 1 ? (
            <nav className="inventory__pagination" aria-label="Páginas del historial">
              <span>
                Página {found.page + 1} de {found.totalPages} · {found.totalElements} movimientos
              </span>
              <Button
                variant="ghost"
                icon
                aria-label="Anterior"
                title="Anterior"
                disabled={found.page === 0 || loading}
                onClick={() => setPage(found.page - 1)}
              >
                <Icon name="chevronLeft" size={16} />
              </Button>
              <Button
                variant="ghost"
                icon
                aria-label="Siguiente"
                title="Siguiente"
                disabled={found.page + 1 >= found.totalPages || loading}
                onClick={() => setPage(found.page + 1)}
              >
                <Icon name="chevronRight" size={16} />
              </Button>
            </nav>
          ) : null}
        </DataTableContainer>
      ) : null}
    </section>
  )
}
