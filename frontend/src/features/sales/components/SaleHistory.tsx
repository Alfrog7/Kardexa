import { useEffect, useState, type ReactNode } from 'react'
import { ApiError } from '@shared/api/http'
import { useCanManage } from '@shared/auth/session'
import { formatDateTime, formatMoney, formatQuantity } from '@shared/lib/format'
import { Button } from '@shared/ui/Button'
import { DataTableContainer } from '@shared/ui/DataTableContainer'
import { DateField, FilterToolbar, SearchField, SelectField } from '@shared/ui/FilterToolbar'
import { Icon } from '@shared/ui/Icon'
import { StatusBadge } from '@shared/ui/StatusBadge'
import { useActiveSite, setActiveSite } from '@shared/site/activeSite'
import { rangeErrorOf, type SaleFilters } from '../lib/saleFilters'
import { listSales, listSellers, listSiteOptions, type Sale, type SalePage, type Seller, type SiteOption } from '../api/sales'

interface Loaded {
  key: string
  page?: SalePage
  error?: string
}

interface SaleHistoryProps {
  filters: SaleFilters
  onFiltersChange: (filters: SaleFilters) => void
  /** Cambia cuando se registra o se anula una venta, para volver a cargar la lista. */
  version: number
  onOpen: (sale: Sale) => void
  /** Acciones al final de la barra de filtros (exportar). */
  actions?: ReactNode
}

function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Algo salió mal. Inténtalo otra vez.'
}

function itemsText(sale: Sale): string {
  return sale.items.map((item) => `${item.productName} × ${formatQuantity(item.quantity)}`).join(', ')
}

/** Historial de ventas (HU-16): por fechas y, para el `ADMIN`, por vendedor. El `EMPLEADO` solo ve las suyas. */
export function SaleHistory({ filters, onFiltersChange, version, onOpen, actions }: SaleHistoryProps) {
  const admin = useCanManage()
  const [page, setPage] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const [loaded, setLoaded] = useState<Loaded>()
  const [sellers, setSellers] = useState<Seller[]>([])
  const [query, setQuery] = useState('')
  const [sites, setSites] = useState<SiteOption[]>([])
  const activeSite = useActiveSite()

  /** La sede elegida aquí es la misma del chip de la cabecera: así las ventas de una sede no se mezclan con las de otra. */
  function chooseSite(id: string) {
    const site = sites.find((candidate) => candidate.id === id)
    setActiveSite(site ? { id: site.id, name: site.name } : { id: null, name: 'Todas las sedes' })
    setPage(0)
  }

  const rangeError = rangeErrorOf(filters)
  const key = `${filters.from}|${filters.to}|${filters.sellerId}|${page}|${attempt}|${version}|${activeSite?.id ?? ''}`

  useEffect(() => {
    if (!admin) return
    let current = true
    listSiteOptions()
      .then((found) => {
        if (current) setSites(found.filter((site) => site.active))
      })
      .catch(() => {
        // Sin la lista de sedes se usa la del chip de la cabecera.
      })
    listSellers()
      .then((found) => {
        if (current) setSellers(found)
      })
      .catch(() => {
        // Sin la lista de vendedores el historial sigue funcionando; solo falta el filtro.
      })
    return () => {
      current = false
    }
  }, [admin])

  useEffect(() => {
    if (!filters.from || !filters.to || rangeError) return
    let current = true
    listSales(filters.from, filters.to, filters.sellerId, page)
      .then((found) => {
        if (current) setLoaded({ key, page: found })
      })
      .catch((error: unknown) => {
        if (current) setLoaded({ key, error: messageOf(error) })
      })
    return () => {
      current = false
    }
  }, [key, filters.from, filters.to, filters.sellerId, page, rangeError])

  const shown = loaded?.key === key ? loaded : undefined
  const found = shown?.page
  const needle = query.trim().toLowerCase()
  const rows = found?.content.filter((sale) => !needle || `${sale.number} ${itemsText(sale)}`.toLowerCase().includes(needle))

  function change(next: Partial<SaleFilters>) {
    onFiltersChange({ ...filters, ...next })
    setPage(0)
  }

  return (
    <div className="sales__history">
      <FilterToolbar
        label="Filtros de ventas"
        aside={
          <>
            {rows ? <span>{`Mostrando ${rows.length} ${rows.length === 1 ? 'venta' : 'ventas'}`}</span> : null}
            {actions}
          </>
        }
      >
        <SearchField
          label="Buscar por número o producto"
          placeholder="Buscar por N.º o producto…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {admin && sites.length > 1 ? (
          <SelectField label="Sede" value={activeSite?.id ?? ''} onChange={(event) => chooseSite(event.target.value)}>
            <option value="">Todas las sedes</option>
            {sites.map((site) => (
              <option key={site.id} value={site.id}>
                {site.name}
              </option>
            ))}
          </SelectField>
        ) : null}
        {admin ? (
          <SelectField label="Vendedor" value={filters.sellerId} onChange={(event) => change({ sellerId: event.target.value })}>
            <option value="">Todos los vendedores</option>
            {sellers.map((seller) => (
              <option key={seller.id} value={seller.id}>
                {seller.fullName}
              </option>
            ))}
          </SelectField>
        ) : null}
        <DateField label="Desde" value={filters.from} max={filters.to} onChange={(event) => change({ from: event.target.value })} />
        <DateField label="Hasta" value={filters.to} min={filters.from} onChange={(event) => change({ to: event.target.value })} />
      </FilterToolbar>

      {rangeError ? (
        <p className="alert" role="alert">
          {rangeError}
        </p>
      ) : null}

      {!rangeError && !shown ? (
        <p className="muted" role="status">
          Cargando ventas…
        </p>
      ) : null}

      {shown?.error ? (
        <div className="alert" role="alert">
          <p>{shown.error}</p>
          <Button variant="secondary" onClick={() => setAttempt((value) => value + 1)}>
            Reintentar
          </Button>
        </div>
      ) : null}

      {found && found.content.length === 0 ? <p className="muted">No hay ventas en estas fechas.</p> : null}
      {found && found.content.length > 0 && rows?.length === 0 ? <p className="muted">Ninguna venta coincide con la búsqueda.</p> : null}

      {rows && rows.length > 0 ? (
        <DataTableContainer>
          <table className="data-table" aria-label="Ventas">
            <thead>
              <tr>
                <th scope="col">Número</th>
                <th scope="col">Fecha</th>
                <th scope="col">Vendedor</th>
                <th scope="col">Productos</th>
                <th scope="col" className="data-table__number">
                  Total
                </th>
                <th scope="col">Estado</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((sale) => (
                <tr key={sale.id} className={sale.status === 'VOIDED' ? 'sales__row--voided' : undefined}>
                  <td data-label="Número">
                    <button className="link-button" type="button" aria-label={`Ver comprobante ${sale.number}`} onClick={() => onOpen(sale)}>
                      {sale.number}
                    </button>
                  </td>
                  <td data-label="Fecha">{formatDateTime(sale.soldAt)}</td>
                  <td data-label="Vendedor">{sale.seller}</td>
                  <td data-label="Productos" className="sales__items">
                    {itemsText(sale)}
                  </td>
                  <td data-label="Total" className="data-table__number">
                    {formatMoney(sale.total)}
                  </td>
                  <td data-label="Estado">
                    <StatusBadge tone={sale.status === 'VOIDED' ? 'warning' : 'success'}>
                      {sale.status === 'VOIDED' ? 'Anulada' : 'Registrada'}
                    </StatusBadge>
                    {sale.voidReason ? <span className="sales__reason">{sale.voidReason}</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {found && (found.totalPages > 1 || found.page > 0) ? (
            <nav className="sales__pagination" aria-label="Páginas de ventas">
              <span>
                Página {found.page + 1} de {Math.max(found.totalPages, found.page + 1)}
              </span>
              <Button
                variant="ghost"
                icon
                aria-label="Anterior"
                title="Anterior"
                disabled={found.page === 0}
                onClick={() => setPage(found.page - 1)}
              >
                <Icon name="chevronLeft" size={16} />
              </Button>
              <Button
                variant="ghost"
                icon
                aria-label="Siguiente"
                title="Siguiente"
                disabled={found.page + 1 >= found.totalPages}
                onClick={() => setPage(found.page + 1)}
              >
                <Icon name="chevronRight" size={16} />
              </Button>
            </nav>
          ) : null}
        </DataTableContainer>
      ) : null}
    </div>
  )
}
