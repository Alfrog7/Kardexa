import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ApiError } from '@shared/api/http'
import { useCanEdit, useCanManage } from '@shared/auth/session'
import { businessDate, formatDateTime, formatQuantity } from '@shared/lib/format'
import { Button } from '@shared/ui/Button'
import { DataTableContainer } from '@shared/ui/DataTableContainer'
import { Dialog } from '@shared/ui/Dialog'
import { ExportButton } from '@shared/ui/ExportButton'
import { DateField, FilterToolbar, SelectField } from '@shared/ui/FilterToolbar'
import { Icon } from '@shared/ui/Icon'
import { KpiStrip } from '@shared/ui/KpiStrip'
import { PageHeader } from '@shared/ui/PageHeader'
import { StatusBadge } from '@shared/ui/StatusBadge'
import { Toast } from '@shared/ui/Toast'
import {
  exportKardex,
  exportMovements,
  getKardex,
  getProduct,
  registerAdjustment,
  type Kardex,
  type MovementType,
  type ProductOption,
  type StockAdjustmentRequest,
} from '../api/inventory'
import { AdjustmentForm } from '../components/AdjustmentForm'
import { MovementHistory } from '../components/MovementHistory'
import { MOVEMENT_LABELS } from '../components/movementLabels'
import { ProductPicker } from '../components/ProductPicker'
import { ReceiptForm } from '../components/ReceiptForm'
import './InventoryPage.css'

/** La API del kárdex no pagina: se empieza por un rango acotado. */
const DEFAULT_RANGE_DAYS = 30

const TYPES = Object.entries(MOVEMENT_LABELS) as [MovementType, string][]

interface KardexResult {
  /** Consulta que produjo este resultado: si no es la actual, hay otra en curso. */
  query: object
  kardex?: Kardex
  error?: string
}

function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Algo salió mal. Inténtalo otra vez.'
}

function daysAgo(days: number): string {
  return businessDate(new Date(Date.now() - days * 24 * 60 * 60 * 1000))
}

/**
 * Inventario (HU-08, HU-09): una sola vista. Arriba, las acciones de página; debajo, una barra con producto, fechas y
 * tipo. Sin producto elegido se ve el historial general; con uno, su kárdex precedido de un resumen.
 */
export function InventoryPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const linkedId = searchParams.get('producto')
  const [product, setProduct] = useState<ProductOption>()
  const [from, setFrom] = useState(() => daysAgo(DEFAULT_RANGE_DAYS))
  const [to, setTo] = useState(() => daysAgo(0))
  const [type, setType] = useState<MovementType | ''>('')
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<KardexResult>()
  const canManage = useCanManage()
  const canAdjust = useCanEdit()
  const [adjusting, setAdjusting] = useState(false)
  const [receiving, setReceiving] = useState(false)
  const [notice, setNotice] = useState<string>()
  const dismissNotice = useCallback(() => setNotice(undefined), [])

  // Desde Productos se llega con ?producto=<id>: se carga ese producto y, con &ajustar=1, se abre el ajuste.
  const openAdjustment = searchParams.get('ajustar') === '1' && canAdjust
  useEffect(() => {
    if (!linkedId) return
    const request = { active: true }
    getProduct(linkedId)
      .then((found) => {
        if (!request.active || !found) return
        setProduct(found)
        setAdjusting(openAdjustment)
      })
      .catch(() => undefined)
      .finally(() => {
        if (request.active) setSearchParams({}, { replace: true })
      })
    return () => {
      request.active = false
    }
  }, [linkedId, openAdjustment, setSearchParams])

  const productId = product?.id
  const query = useMemo(() => ({ productId, from, to, attempt }), [productId, from, to, attempt])
  const invalidRange = Boolean(from && to && from > to)

  useEffect(() => {
    if (!query.productId || (query.from && query.to && query.from > query.to)) return
    let current = true
    getKardex(query.productId, query.from, query.to)
      .then((kardex) => {
        if (current) setResult({ query, kardex })
      })
      .catch((error: unknown) => {
        if (current) setResult({ query, error: messageOf(error) })
      })
    return () => {
      current = false
    }
  }, [query])

  const loading = !invalidRange && result?.query !== query
  // Al cambiar de producto, o con un rango inválido, no se muestra el kárdex anterior.
  const kardex = !invalidRange && result?.kardex?.productId === productId ? result?.kardex : undefined
  const movements = kardex?.movements.filter((movement) => !type || movement.type === type) ?? []
  const entries = movements.filter((movement) => movement.direction === 'IN').reduce((sum, m) => sum + Number(m.quantity), 0)
  const exits = movements.filter((movement) => movement.direction === 'OUT').reduce((sum, m) => sum + Number(m.quantity), 0)

  /** Desde el historial: muestra el kárdex y completa el stock actual del producto. */
  function openProduct(option: ProductOption) {
    setProduct(option)
    getProduct(option.id)
      .then((found) => {
        if (found) setProduct((current) => (current?.id === option.id ? found : current))
      })
      .catch(() => undefined)
  }

  async function handleAdjustment(request: StockAdjustmentRequest) {
    await registerAdjustment(request)
    setAdjusting(false)
    setNotice('Ajuste registrado. Ya se actualizó el stock.')
    setAttempt((value) => value + 1)
    const adjusted = request.productId
    getProduct(adjusted)
      .then((found) => {
        if (found) setProduct((current) => (current?.id === adjusted ? found : current))
      })
      .catch(() => undefined)
  }

  return (
    <section className="page">
      <PageHeader
        title="Inventario"
        subtitle="Cada entrada, salida y ajuste de tu stock, con su saldo."
        actions={
          <>
            <Button variant="secondary" onClick={() => setAttempt((value) => value + 1)}>
              <Icon name="refresh" size={16} />
              Recargar
            </Button>
            {canManage ? (
              <ExportButton
                onExport={() => (product ? exportKardex(product.id, from, to) : exportMovements(from, to, type))}
                disabled={invalidRange}
              />
            ) : null}
          </>
        }
        primary={
          <Button onClick={() => setReceiving(true)}>
            <Icon name="plus" size={16} />
            Registrar entrada
          </Button>
        }
      />

      {adjusting && product ? (
        <Dialog title={`Ajustar stock de ${product.name}`} onClose={() => setAdjusting(false)}>
          <AdjustmentForm productId={product.id} onSubmit={handleAdjustment} />
        </Dialog>
      ) : null}

      {receiving ? (
        <Dialog
          variant="drawer"
          className="dialog--receipt"
          title="Registrar entrada de mercadería"
          onClose={() => setReceiving(false)}
        >
          <ReceiptForm
            onCancel={() => setReceiving(false)}
            onRegistered={(count) => {
              setReceiving(false)
              setNotice(count === 1 ? 'Entrada registrada: 1 producto.' : `Entrada registrada: ${count} productos.`)
              setAttempt((value) => value + 1)
              if (productId) {
                getProduct(productId)
                  .then((found) => {
                    if (found) setProduct((current) => (current?.id === productId ? found : current))
                  })
                  .catch(() => undefined)
              }
            }}
          />
        </Dialog>
      ) : null}

      {notice ? <Toast message={notice} onDismiss={dismissNotice} /> : null}

      <FilterToolbar
        label="Filtros del inventario"
        aside={kardex ? `Mostrando ${movements.length} ${movements.length === 1 ? 'movimiento' : 'movimientos'}` : undefined}
      >
        {product ? (
          <span className="inventory__chip">
            <strong>{product.name}</strong>
            <span>{product.code}</span>
          </span>
        ) : (
          <ProductPicker onSelect={setProduct} />
        )}
        <DateField label="Desde" value={from} onChange={(event) => setFrom(event.target.value)} />
        <DateField label="Hasta" value={to} onChange={(event) => setTo(event.target.value)} />
        <SelectField label="Tipo" value={type} onChange={(event) => setType(event.target.value as MovementType | '')}>
          <option value="">Todos</option>
          {TYPES.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
      </FilterToolbar>

      {invalidRange ? (
        <p className="alert" role="alert">
          La fecha inicial no puede ser posterior a la final.
        </p>
      ) : null}

      {product ? (
        <>
          <div className="inventory__banner">
            <div className="inventory__banner-head">
              <div>
                <p className="inventory__banner-title">{product.name}</p>
                <p className="inventory__banner-code">{product.code}</p>
              </div>
              {product.stock !== undefined ? (
                <dl className="inventory__stock">
                  <div>
                    <dt>Stock actual</dt>
                    <dd>{formatQuantity(product.stock)}</dd>
                  </div>
                </dl>
              ) : null}
              <div className="inventory__banner-actions">
                <Button variant="ghost" onClick={() => setProduct(undefined)}>
                  Cambiar producto
                </Button>
                {canAdjust ? (
                  <Button variant="secondary" onClick={() => setAdjusting(true)}>
                    <Icon name="sliders" size={16} />
                    Registrar ajuste
                  </Button>
                ) : null}
              </div>
            </div>
            {kardex ? (
              <KpiStrip
                items={[
                  { label: 'Saldo inicial', value: formatQuantity(kardex.openingBalance) },
                  { label: 'Entradas', value: formatQuantity(String(entries)) },
                  { label: 'Salidas', value: formatQuantity(String(exits)) },
                  { label: 'Saldo final', value: formatQuantity(kardex.closingBalance) },
                ]}
              />
            ) : null}
          </div>

          {loading && !invalidRange ? (
            <p className="muted" role="status">
              Cargando kárdex…
            </p>
          ) : null}

          {result?.error && !loading && !invalidRange ? (
            <div className="alert" role="alert">
              <p>{result.error}</p>
              <Button variant="secondary" onClick={() => setAttempt((value) => value + 1)}>
                Reintentar
              </Button>
            </div>
          ) : null}

          {kardex && movements.length === 0 ? (
            <p className="muted">
              No hay movimientos en este rango de fechas.
              {Number(kardex.closingBalance) === 0 ? ' Registra una compra o un ajuste de entrada para darle stock.' : null}
            </p>
          ) : null}

          {kardex && movements.length > 0 ? (
            <DataTableContainer>
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Fecha</th>
                    <th scope="col">Tipo</th>
                    <th scope="col">Documento</th>
                    <th scope="col" className="data-table__number">
                      Entrada
                    </th>
                    <th scope="col" className="data-table__number">
                      Salida
                    </th>
                    <th scope="col" className="data-table__number">
                      Saldo
                    </th>
                    <th scope="col">Usuario</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.map((movement) => (
                    <tr key={movement.id}>
                      <td data-label="Fecha">{formatDateTime(movement.occurredAt)}</td>
                      <td data-label="Tipo">
                        <StatusBadge tone={movement.direction === 'IN' ? 'success' : 'neutral'}>
                          {MOVEMENT_LABELS[movement.type]}
                        </StatusBadge>
                      </td>
                      <td data-label="Documento">{movement.sourceLabel ?? '—'}</td>
                      <td data-label="Entrada" className="data-table__number">
                        {movement.direction === 'IN' ? formatQuantity(movement.quantity) : '—'}
                      </td>
                      <td data-label="Salida" className="data-table__number">
                        {movement.direction === 'OUT' ? formatQuantity(movement.quantity) : '—'}
                      </td>
                      <td data-label="Saldo" className="data-table__number">
                        {formatQuantity(movement.balanceAfter)}
                      </td>
                      <td data-label="Usuario">{movement.user}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </DataTableContainer>
          ) : null}
        </>
      ) : (
        <MovementHistory key={`${from}|${to}|${type}`} from={from} to={to} type={type} attempt={attempt} onOpenProduct={openProduct} />
      )}
    </section>
  )
}
