import { useRef, useState, type ChangeEvent } from 'react'
import { Link } from 'react-router'
import { routes } from '@app/navigation'
import { ApiError } from '@shared/api/http'
import { formatMoney, formatQuantity } from '@shared/lib/format'
import { Icon } from '@shared/ui/Icon'
import { removeProductImage, uploadProductImage, type Product } from '../api/products'
import { unitLabel } from './productFormat'
import { IMAGE_TYPES, imageProblem } from './productImage'
import { ProductThumb } from '@shared/ui/ProductThumb'
import { ProductStatus } from './ProductViews'
import { RemoveImageButton } from './RemoveImageButton'


interface ProductDetailProps {
  product: Product
  /** Puede cambiar la imagen y editar; el costo de referencia solo lo ve quien administra. */
  canEdit: boolean
  canManage: boolean
  onEdit: () => void
  /** La imagen cambió: la página actualiza su lista con el producto devuelto. */
  onChanged: (product: Product) => void
}

/** Ficha del producto: imagen, datos, estado y accesos a editar y al historial. */
export function ProductDetail({ product, canEdit, canManage, onEdit, onChanged }: ProductDetailProps) {
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function run(action: () => Promise<Product>) {
    setError(undefined)
    setBusy(true)
    try {
      onChanged(await action())
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'No pudimos guardar la imagen. Inténtalo otra vez.')
    } finally {
      setBusy(false)
    }
  }

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const problem = imageProblem(file)
    if (problem) {
      setError(problem)
      return
    }
    void run(() => uploadProductImage(product.id, file))
  }

  return (
    <div className="product-detail">
      <div className="product-detail__media">
        <ProductThumb product={product} size="lg" />
        {canEdit ? (
          <div className="product-detail__image-actions">
            <input
              ref={input}
              className="visually-hidden"
              type="file"
              accept={IMAGE_TYPES.join(',')}
              aria-label="Elegir imagen del producto"
              onChange={handleFile}
            />
            <button className="button button--secondary" type="button" disabled={busy} onClick={() => input.current?.click()}>
              <Icon name="image" size={18} />
              {product.imageUrl ? 'Cambiar imagen' : 'Agregar imagen'}
            </button>
            {product.imageUrl ? (
              <RemoveImageButton
                warning={`${product.name} se quedará sin imagen. Podrás subir otra cuando quieras.`}
                disabled={busy}
                onConfirm={() => void run(() => removeProductImage(product.id))}
              />
            ) : null}
            <p className="muted">PNG, JPG o WebP de hasta 2 MB.</p>
          </div>
        ) : null}
        {error ? (
          <p className="alert product-detail__error" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      <dl className="product-detail__data">
        <div>
          <dt>Nombre</dt>
          <dd>{product.name}</dd>
        </div>
        <div>
          <dt>Código</dt>
          <dd>{product.code}</dd>
        </div>
        <div>
          <dt>Categoría</dt>
          <dd>{product.categoryName}</dd>
        </div>
        <div>
          <dt>Precio de venta</dt>
          <dd>{formatMoney(product.salePrice)}</dd>
        </div>
        <div>
          <dt>Stock actual</dt>
          <dd>
            {formatQuantity(product.stock)} {unitLabel(product)}
          </dd>
        </div>
        <div>
          <dt>Stock mínimo</dt>
          <dd>{formatQuantity(product.minStock)}</dd>
        </div>
        {canManage ? (
          <div>
            <dt>Último costo</dt>
            <dd>{formatMoney(product.referenceCost)}</dd>
          </div>
        ) : null}
        <div>
          <dt>Estado</dt>
          <dd>
            <ProductStatus product={product} />
          </dd>
        </div>
      </dl>

      <div className="dialog__actions product-detail__actions">
        <Link className="button button--secondary" to={`${routes.inventory}?producto=${product.id}`}>
          <Icon name="history" size={18} />
          Ver historial de stock
        </Link>
        {canEdit ? (
          <button className="button" type="button" onClick={onEdit}>
            <Icon name="pencil" size={18} />
            Editar
          </button>
        ) : null}
      </div>
    </div>
  )
}
