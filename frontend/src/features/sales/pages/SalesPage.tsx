import { useCallback, useState } from 'react'
import { useCanManage } from '@shared/auth/session'
import { businessDate, formatMoney } from '@shared/lib/format'
import { Button } from '@shared/ui/Button'
import { Dialog } from '@shared/ui/Dialog'
import { ExportButton } from '@shared/ui/ExportButton'
import { PageHeader } from '@shared/ui/PageHeader'
import { Toast } from '@shared/ui/Toast'
import { exportSales, registerSale, voidSale, type Sale, type SaleRequest } from '../api/sales'
import { SaleForm } from '../components/SaleForm'
import { SaleHistory } from '../components/SaleHistory'
import { rangeErrorOf, type SaleFilters } from '../lib/saleFilters'
import { SaleReceipt } from '../components/SaleReceipt'
import { VoidSaleForm } from '../components/VoidSaleForm'
import './SalesPage.css'

/**
 * Ventas: registrar una venta en pocos pasos (HU-14), consultar el historial (HU-16) y, solo el `ADMIN`,
 * anular una venta desde su comprobante (HU-15). Para `ADMIN` y `EMPLEADO`.
 */
export function SalesPage() {
  const [filters, setFilters] = useState<SaleFilters>(() => {
    const today = businessDate(new Date())
    return { from: `${today.slice(0, 8)}01`, to: today, sellerId: '' }
  })
  const [formKey, setFormKey] = useState(0)
  const [version, setVersion] = useState(0)
  const admin = useCanManage()
  const [receipt, setReceipt] = useState<Sale>()
  const [voiding, setVoiding] = useState(false)
  const [notice, setNotice] = useState<string>()
  const dismissNotice = useCallback(() => setNotice(undefined), [])

  async function handleRegister(request: SaleRequest) {
    const sale = await registerSale(request)
    setFormKey((value) => value + 1)
    setVersion((value) => value + 1)
    setReceipt(sale)
    setNotice(`Venta ${sale.number} registrada por ${formatMoney(sale.total)}.`)
  }

  function openReceipt(sale: Sale) {
    setReceipt(sale)
    setVoiding(false)
  }

  async function handleVoid(reason: string) {
    if (!receipt) return
    const voided = await voidSale(receipt.id, reason)
    setReceipt(voided)
    setVoiding(false)
    setVersion((value) => value + 1)
    setNotice(`Venta ${voided.number} anulada; el stock volvió al inventario.`)
  }

  return (
    <section className="page">
      <PageHeader
        title="Ventas"
        subtitle={
          admin
            ? 'Lo que vendieron tus trabajadoras desde su caja.'
            : 'Registra una venta y consulta tu historial.'
        }
      />

      {admin ? null : (
        <div className="card sales__new">
          <h2>Nueva venta</h2>
          <SaleForm key={formKey} onSubmit={handleRegister} />
        </div>
      )}

      <SaleHistory
        filters={filters}
        onFiltersChange={setFilters}
        version={version}
        onOpen={openReceipt}
        actions={
          admin ? (
            <ExportButton
              onExport={() => exportSales(filters.from, filters.to, filters.sellerId)}
              disabled={Boolean(rangeErrorOf(filters))}
            />
          ) : null
        }
      />

      {receipt ? (
        <Dialog
          title={voiding ? `Anular la venta ${receipt.number}` : `Comprobante ${receipt.number}`}
          onClose={() => setReceipt(undefined)}
        >
          {voiding ? (
            <VoidSaleForm onSubmit={handleVoid} onCancel={() => setVoiding(false)} />
          ) : (
            <SaleReceipt
              sale={receipt}
              actions={
                admin && receipt.status === 'REGISTERED' ? (
                  <Button variant="secondary" onClick={() => setVoiding(true)}>
                    Anular venta
                  </Button>
                ) : null
              }
            />
          )}
        </Dialog>
      ) : null}

      {notice ? <Toast message={notice} onDismiss={dismissNotice} /> : null}
    </section>
  )
}
