import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { ApiError } from '@shared/api/http'
import { useCanEdit, useCanManage } from '@shared/auth/session'
import { formatQuantity } from '@shared/lib/format'
import { Button } from '@shared/ui/Button'
import { Dialog } from '@shared/ui/Dialog'
import { FilterToolbar, SearchField, SelectField } from '@shared/ui/FilterToolbar'
import { PageHeader } from '@shared/ui/PageHeader'
import { Toast } from '@shared/ui/Toast'
import { useViewMode } from '@shared/ui/useViewMode'
import { ViewToggle } from '@shared/ui/ViewToggle'
import { listCategories, type Category } from '../api/categories'
import {
  createProduct,
  deleteProduct,
  registerInitialStock,
  removeProductImage,
  searchProducts,
  updateProduct,
  uploadProductImage,
  type Product,
  type ProductPage,
  type ProductRequest,
} from '../api/products'
import { Icon } from '@shared/ui/Icon'
import { ProductDetail } from '../components/ProductDetail'
import { ProductForm } from '../components/ProductForm'
import { ProductView } from '../components/ProductViews'
import './ProductsPage.css'

const SEARCH_DELAY_MS = 300

interface SearchResult {
  /** Consulta que produjo este resultado: si no es la actual, hay otra en curso. */
  query: object
  page?: ProductPage
  error?: string
}

/** Panel lateral cerrado, creando, editando o mostrando la ficha de un producto. */
type FormMode =
  | { kind: 'closed' }
  | { kind: 'create' }
  | { kind: 'edit'; product: Product }
  | { kind: 'view'; product: Product }

/** Producto que se quiere eliminar; `error` explica por qué no se pudo (tiene historial). */
interface Removal {
  product: Product
  error?: string
  busy?: boolean
}

function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Algo salió mal. Inténtalo otra vez.'
}

/** Formulario de ajuste que aporta `app` (es de Inventario; una funcionalidad no importa de otra, ADR 0005). */
export type RenderStockAdjustment = (
  product: Product,
  actions: { done: () => void; cancel: () => void },
) => ReactNode

/** Productos (HU-06, HU-07, HU-10): búsqueda, filtros, marca de stock crítico, alta y edición. */
export function ProductsPage({ stockAdjustment }: { stockAdjustment?: RenderStockAdjustment }) {
  const [adjusting, setAdjusting] = useState<Product>()
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [searchParams] = useSearchParams()
  // El inicio enlaza con `?critico=1` para abrir la lista ya filtrada por stock crítico.
  const [criticalOnly, setCriticalOnly] = useState(() => searchParams.get('critico') === '1')
  const [page, setPage] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<SearchResult>()
  const [categories, setCategories] = useState<Category[]>([])
  const [categoriesError, setCategoriesError] = useState<string>()
  const canManage = useCanManage()
  const canEdit = useCanEdit()
  const [form, setForm] = useState<FormMode>({ kind: 'closed' })
  const [notice, setNotice] = useState<string>()
  const [view, setView] = useViewMode('products', 'table')
  const [removal, setRemoval] = useState<Removal>()
  const dismissNotice = useCallback(() => setNotice(undefined), [])

  const query = useMemo(
    // Un producto inhabilitado no requiere reposición: el filtro de stock crítico solo muestra activos.
    () => ({ q, categoryId, criticalOnly, includeInactive: !criticalOnly, page, attempt }),
    [q, categoryId, criticalOnly, page, attempt],
  )

  useEffect(() => {
    let current = true
    listCategories()
      .then((loaded) => {
        if (current) setCategories([...loaded].sort((a, b) => a.name.localeCompare(b.name, 'es')))
      })
      .catch((error: unknown) => {
        if (current) setCategoriesError(messageOf(error))
      })
    return () => {
      current = false
    }
  }, [])

  // Espera a que el usuario deje de escribir antes de consultar.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQ(text.trim())
      setPage(0)
    }, SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [text])

  // Solo la última consulta actualiza la tabla: una respuesta atrasada se descarta.
  useEffect(() => {
    let current = true
    searchProducts(query)
      .then((found) => {
        if (current) setResult({ query, page: found })
      })
      .catch((error: unknown) => {
        if (current) setResult({ query, error: messageOf(error) })
      })
    return () => {
      current = false
    }
  }, [query])

  const loading = result?.query !== query
  const found = result?.page

  async function handleSubmit(request: ProductRequest, initialStock?: string, image?: File | null) {
    let message = `Producto ${request.name} guardado.`
    let id: string
    if (form.kind === 'edit') {
      id = form.product.id
      await updateProduct(id, request)
    } else {
      const created = await createProduct(request)
      id = created.id
      message = `Producto ${created.name} creado con el código ${created.code}.`
      if (initialStock) {
        try {
          await registerInitialStock(created.id, initialStock)
          message += ` Stock inicial: ${formatQuantity(initialStock)}.`
        } catch (error) {
          message += ` No se registró el stock inicial: ${messageOf(error)} Agrégalo desde Inventario.`
        }
      }
    }
    // El producto ya está guardado: si la imagen falla, se avisa y se puede subir desde su ficha.
    try {
      if (image) await uploadProductImage(id, image)
      else if (image === null) await removeProductImage(id)
    } catch (error) {
      message += ` No se guardó la imagen: ${messageOf(error)}`
    }
    setNotice(message)
    setAttempt((value) => value + 1)
    setForm({ kind: 'closed' })
  }

  /** Reemplaza un producto en la lista y en el panel abierto, sin volver a buscar. */
  function replaceProduct(updated: Product) {
    setResult((current) =>
      current?.page
        ? { ...current, page: { ...current.page, content: current.page.content.map((p) => (p.id === updated.id ? updated : p)) } }
        : current,
    )
    setForm((current) => (current.kind === 'view' && current.product.id === updated.id ? { kind: 'view', product: updated } : current))
  }

  async function confirmRemoval() {
    if (!removal) return
    setRemoval({ ...removal, busy: true, error: undefined })
    try {
      await deleteProduct(removal.product.id)
      setRemoval(undefined)
      setNotice(`Producto ${removal.product.name} eliminado.`)
      setAttempt((value) => value + 1)
    } catch (error) {
      setRemoval({ ...removal, busy: false, error: messageOf(error) })
    }
  }

  /** Alternativa cuando el producto tiene historial: inhabilitarlo para que no se venda más. */
  async function deactivateInstead() {
    if (!removal) return
    const { product } = removal
    setRemoval({ ...removal, busy: true })
    try {
      await updateProduct(product.id, {
        code: product.code,
        name: product.name,
        categoryId: product.categoryId,
        unit: product.unit,
        salePrice: product.salePrice,
        minStock: product.minStock,
        active: false,
      })
      setRemoval(undefined)
      setNotice(`Producto ${product.name} inhabilitado: ya no aparece en las ventas.`)
      setAttempt((value) => value + 1)
    } catch (error) {
      setRemoval({ ...removal, busy: false, error: messageOf(error) })
    }
  }

  const handlers = {
    canEdit,
    canManage,
    onView: (product: Product) => setForm({ kind: 'view', product }),
    onEdit: (product: Product) => setForm({ kind: 'edit', product }),
    onDelete: (product: Product) => setRemoval({ product }),
    onAdjust: stockAdjustment ? (product: Product) => setAdjusting(product) : undefined,
  }

  const drawerTitle =
    form.kind === 'edit' ? `Editar ${form.product.name}` : form.kind === 'view' ? form.product.name : 'Nuevo producto'

  return (
    <section className="page">
      <PageHeader
        title="Productos"
        subtitle="Tu catálogo: precios, stock y estado de cada producto."
        primary={
          canEdit ? (
            <Button onClick={() => setForm({ kind: 'create' })}>
              <Icon name="plus" size={16} />
              Nuevo producto
            </Button>
          ) : null
        }
      />

      {form.kind !== 'closed' ? (
        <Dialog variant="drawer" className="dialog--product" title={drawerTitle} onClose={() => setForm({ kind: 'closed' })}>
          {form.kind === 'view' ? (
            <ProductDetail
              product={form.product}
              canEdit={canEdit}
              canManage={canManage}
              onEdit={() => setForm({ kind: 'edit', product: form.product })}
              onChanged={replaceProduct}
            />
          ) : (
            <ProductForm
              product={form.kind === 'edit' ? form.product : undefined}
              categories={categories}
              onSubmit={handleSubmit}
              onCancel={() => setForm({ kind: 'closed' })}
            />
          )}
        </Dialog>
      ) : null}

      {adjusting && stockAdjustment ? (
        <Dialog
          variant="drawer"
          className="dialog--product"
          title={`Ajustar stock de ${adjusting.name}`}
          onClose={() => setAdjusting(undefined)}>
          {stockAdjustment(adjusting, {
            cancel: () => setAdjusting(undefined),
            done: () => {
              setNotice(`Stock de ${adjusting.name} ajustado.`)
              setAdjusting(undefined)
              setAttempt((value) => value + 1)
            },
          })}
        </Dialog>
      ) : null}

      {removal ? (
        <Dialog title={`Eliminar ${removal.product.name}`} onClose={() => setRemoval(undefined)}>
          <div className="form">
            {removal.error ? (
              <>
                <p className="alert" role="alert">
                  {removal.error}
                </p>
                <p>Al inhabilitarlo deja de aparecer en las ventas, pero su historial se conserva y puedes reactivarlo cuando quieras.</p>
                <div className="dialog__actions">
                  <Button variant="secondary" onClick={() => setRemoval(undefined)}>
                    Cancelar
                  </Button>
                  {removal.product.active ? (
                    <Button disabled={removal.busy} onClick={() => void deactivateInstead()}>
                      Inhabilitar producto
                    </Button>
                  ) : null}
                </div>
              </>
            ) : (
              <>
                <p>
                  Se eliminará <strong>{removal.product.name}</strong> ({removal.product.code}) del catálogo. Esta acción no se
                  puede deshacer.
                </p>
                <p className="muted">Solo se puede eliminar un producto que nunca tuvo compras, ventas ni ajustes.</p>
                <div className="dialog__actions">
                  <Button variant="secondary" onClick={() => setRemoval(undefined)}>
                    Cancelar
                  </Button>
                  <Button className="button--danger" disabled={removal.busy} onClick={() => void confirmRemoval()}>
                    Eliminar producto
                  </Button>
                </div>
              </>
            )}
          </div>
        </Dialog>
      ) : null}

      {notice ? <Toast message={notice} onDismiss={dismissNotice} /> : null}

      {categoriesError ? (
        <p className="alert" role="alert">
          {categoriesError}
        </p>
      ) : null}

      <FilterToolbar
        label="Filtros de productos"
        aside={
          <>
            {found && found.content.length > 0 ? (
              <span>{found.totalElements === 1 ? '1 producto' : `${found.totalElements} productos`}</span>
            ) : null}
            <ViewToggle value={view} onChange={setView} />
          </>
        }
      >
        <SearchField
          label="Buscar por nombre o código"
          placeholder="Buscar por nombre o código…"
          value={text}
          maxLength={100}
          onChange={(event) => setText(event.target.value)}
        />
        <SelectField
          label="Categoría"
          value={categoryId}
          onChange={(event) => {
            setCategoryId(event.target.value)
            setPage(0)
          }}
        >
          <option value="">Todas</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.active ? category.name : `${category.name} (desactivada)`}
            </option>
          ))}
        </SelectField>
        <label className="check filter-check">
          <input
            type="checkbox"
            checked={criticalOnly}
            onChange={(event) => {
              setCriticalOnly(event.target.checked)
              setPage(0)
            }}
          />
          Solo stock crítico
        </label>
      </FilterToolbar>

      {loading ? (
        <p className="muted" role="status">
          Cargando productos…
        </p>
      ) : null}

      {result?.error && !loading ? (
        <div className="alert" role="alert">
          <p>{result.error}</p>
          <Button variant="secondary" onClick={() => setAttempt((value) => value + 1)}>
            Reintentar
          </Button>
        </div>
      ) : null}

      {found && found.content.length === 0 && !loading ? (
        <div className="empty-state card">
          <p>{q || categoryId || criticalOnly ? 'No hay productos con estos filtros.' : 'Aún no tienes productos.'}</p>
          {canEdit && !q && !categoryId && !criticalOnly ? (
            <Button onClick={() => setForm({ kind: 'create' })}>Crear el primer producto</Button>
          ) : null}
        </div>
      ) : null}

      {found && found.content.length > 0 ? <ProductView mode={view} products={found.content} handlers={handlers} /> : null}

      {found && (found.totalPages > 1 || found.page > 0) ? (
        <nav className="products__pagination" aria-label="Páginas de productos">
          <span>
            Página {found.page + 1} de {Math.max(found.totalPages, found.page + 1)}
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
    </section>
  )
}
