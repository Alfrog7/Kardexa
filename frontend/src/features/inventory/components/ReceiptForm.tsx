import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { ApiError } from '@shared/api/http'
import { formatQuantity } from '@shared/lib/format'
import { Button } from '@shared/ui/Button'
import { Icon } from '@shared/ui/Icon'
import { ProductThumb } from '@shared/ui/ProductThumb'
import { listReceiptProducts, registerReceipt, type ReceiptProduct } from '../api/inventory'
import './ReceiptForm.css'

/** Acepta `2`, `2.5` o `2,5` con hasta 3 decimales; devuelve el número con punto o `undefined` si no es válido. */
function parseQuantity(text: string): string | undefined {
  const value = text.trim().replace(',', '.')
  return /^\d{1,9}(\.\d{1,3})?$/.test(value) && Number(value) > 0 ? value : undefined
}

/** Suma o resta `delta` a lo escrito; al llegar a 0 el campo queda vacío (el producto no entra). */
function step(text: string, delta: number): string {
  const next = Math.max(0, Math.round((Number(parseQuantity(text) ?? 0) + delta) * 1000) / 1000)
  return next === 0 ? '' : String(next)
}

/** Stock que quedará tras la entrada, sin arrastrar decimales de punto flotante. */
function resulting(stock: string, quantity: string): string {
  return formatQuantity(String(Math.round((Number(stock) + Number(quantity)) * 1000) / 1000))
}

interface ReceiptFormProps {
  /** Se llama con la cantidad de productos registrados. */
  onRegistered: (products: number) => void
  onCancel: () => void
}

/**
 * Registrar entrada (HU-21): se marca lo que llegó a la sede (pan, bocadillos), se revisa cómo queda el stock y
 * se confirma, sin costo ni proveedor.
 */
export function ReceiptForm({ onRegistered, onCancel }: ReceiptFormProps) {
  const [products, setProducts] = useState<ReceiptProduct[]>()
  const [quantities, setQuantities] = useState<Record<string, string>>({})
  const [search, setSearch] = useState('')
  const [reviewing, setReviewing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()

  useEffect(() => {
    listReceiptProducts()
      .then(setProducts)
      .catch(() => setError('No se pudieron cargar los productos. Cierra esta ventana e inténtalo de nuevo.'))
  }, [])

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return (products ?? []).filter(
      (product) => !term || product.name.toLowerCase().includes(term) || product.code.toLowerCase().includes(term),
    )
  }, [products, search])

  const filled = Object.entries(quantities).filter(([, text]) => text.trim() !== '')
  const invalid = filled.some(([, text]) => parseQuantity(text) === undefined)
  // Los productos que llegaron, en el orden de la lista, con su cantidad ya validada.
  const arrivals = (products ?? []).flatMap((product) => {
    const quantity = parseQuantity(quantities[product.id] ?? '')
    return quantity ? [{ product, quantity }] : []
  })

  function review() {
    if (filled.length === 0 || invalid) {
      setError('Indica una cantidad mayor que 0 (hasta 3 decimales) en cada producto que llegó.')
      return
    }
    setError(undefined)
    setReviewing(true)
  }

  async function confirm(event: FormEvent) {
    event.preventDefault()
    if (!reviewing) {
      review()
      return
    }
    setError(undefined)
    setSaving(true)
    try {
      await registerReceipt({ items: arrivals.map(({ product, quantity }) => ({ productId: product.id, quantity })) })
      onRegistered(arrivals.length)
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'No se pudo registrar la entrada. Inténtalo de nuevo.')
      setSaving(false)
    }
  }

  if (reviewing) {
    return (
      <form className="form receipts__form" noValidate onSubmit={(event) => void confirm(event)}>
        <p className="receipts__lead">
          Revisa cómo quedará el stock de <strong>{arrivals.length === 1 ? '1 producto' : `${arrivals.length} productos`}</strong>{' '}
          antes de confirmar.
        </p>
        <ul className="receipts__summary" aria-label="Entrada por registrar">
          {arrivals.map(({ product, quantity }) => (
            <li key={product.id} className="receipts__summary-row">
              <ProductThumb product={product} size="sm" />
              <span className="receipts__product">
                <strong>{product.name}</strong>
                <span className="muted">
                  {formatQuantity(product.stock)} → {resulting(product.stock, quantity)}
                </span>
              </span>
              <span className="receipts__added">+{formatQuantity(quantity)}</span>
            </li>
          ))}
        </ul>
        {error ? (
          <p className="alert" role="alert">
            {error}
          </p>
        ) : null}
        <div className="dialog__actions">
          <Button variant="secondary" disabled={saving} onClick={() => setReviewing(false)}>
            Volver
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Registrando…' : 'Confirmar entrada'}
          </Button>
        </div>
      </form>
    )
  }

  return (
    <form className="form receipts__form" noValidate onSubmit={(event) => void confirm(event)}>
      <p className="receipts__lead">Marca cuánto de cada producto llegó a la sede. El stock sube sin costo ni proveedor.</p>
      <label className="receipts__search">
        <span className="visually-hidden">Buscar producto</span>
        <Icon name="search" size={16} />
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar por nombre o código…"
        />
      </label>

      {products === undefined ? (
        <p className="muted">Cargando productos…</p>
      ) : visible.length === 0 ? (
        <p className="muted">No hay productos que coincidan.</p>
      ) : (
        <ul className="receipts__list" aria-label="Productos">
          {visible.map((product) => {
            const text = quantities[product.id] ?? ''
            const quantity = parseQuantity(text)
            const wrong = text.trim() !== '' && quantity === undefined
            return (
              <li key={product.id} className={`receipts__row${quantity ? ' receipts__row--filled' : ''}`}>
                <ProductThumb product={product} size="sm" />
                <label htmlFor={`receipt-${product.id}`} className="receipts__product">
                  <strong>{product.name}</strong>
                  <span className="muted">
                    {product.code} · Stock: {formatQuantity(product.stock)}
                    {quantity ? <span className="receipts__after"> → {resulting(product.stock, quantity)}</span> : null}
                  </span>
                </label>
                <span className="receipts__stepper">
                  <button
                    type="button"
                    className="receipts__step"
                    aria-label={`Restar 1 a ${product.name}`}
                    disabled={!quantity}
                    onClick={() => setQuantities((current) => ({ ...current, [product.id]: step(text, -1) }))}
                  >
                    <Icon name="minus" size={14} />
                  </button>
                  <input
                    id={`receipt-${product.id}`}
                    className="receipts__quantity"
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={text}
                    aria-invalid={wrong || undefined}
                    onChange={(event) => setQuantities((current) => ({ ...current, [product.id]: event.target.value }))}
                  />
                  <button
                    type="button"
                    className="receipts__step"
                    aria-label={`Sumar 1 a ${product.name}`}
                    onClick={() => setQuantities((current) => ({ ...current, [product.id]: step(text, 1) }))}
                  >
                    <Icon name="plus" size={14} />
                  </button>
                </span>
              </li>
            )
          })}
        </ul>
      )}

      {error ? (
        <p className="alert" role="alert">
          {error}
        </p>
      ) : null}
      <div className="dialog__actions">
        <span className="receipts__count" role="status">
          {filled.length === 0 ? 'Nada marcado todavía' : filled.length === 1 ? '1 producto marcado' : `${filled.length} productos marcados`}
        </span>
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={filled.length === 0}>
          Revisar entrada
        </Button>
      </div>
    </form>
  )
}
