import { ProductsPage } from '@features/catalog'
import { AdjustmentForm, registerAdjustment } from '@features/inventory'
import { useActiveSite } from '@shared/site/activeSite'

/** Une Productos con el ajuste de Inventario para ajustar el stock sin salir de la lista (ADR 0005). */
export function ProductsRoute() {
  const site = useActiveSite()
  return (
    <ProductsPage
      stockAdjustment={(product, { done, cancel }) =>
        site && site.id === null ? (
          <p>Con «Todas las sedes» solo se consulta. Elige una sede concreta para ajustar su stock.</p>
        ) : (
          <AdjustmentForm
            productId={product.id}
            currentStock={product.stock}
            onCancel={cancel}
            onSubmit={async (request) => {
              await registerAdjustment(request)
              done()
            }}
          />
        )
      }
    />
  )
}
