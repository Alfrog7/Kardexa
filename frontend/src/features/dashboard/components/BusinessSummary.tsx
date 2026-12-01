import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ApiError } from '@shared/api/http'
import { formatMoney } from '@shared/lib/format'
import { Button } from '@shared/ui/Button'
import { KpiStrip } from '@shared/ui/KpiStrip'
import { getDashboard, type Dashboard } from '../api/dashboard'
import { FROM_PARAM, TO_PARAM, formatBusinessDate, rangeFromParams, type DateRange } from '../lib/range'
import { RangePicker } from './RangePicker'
import { CriticalStock } from './CriticalStock'
import { SalesChart } from './SalesChart'
import { ShiftsPanel } from './ShiftsPanel'
import { TopProducts } from './TopProducts'

interface Loaded {
  key: string
  dashboard?: Dashboard
  error?: string
}

function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'No se pudieron cargar los indicadores. Inténtalo otra vez.'
}

/** Indicadores del negocio para el `ADMIN` (HU-17): el rango se guarda en la URL para que una recarga lo conserve. */
export function BusinessSummary({ today }: { today: string }) {
  const [params, setParams] = useSearchParams()
  const range = rangeFromParams(params, today)
  const [attempt, setAttempt] = useState(0)
  const [loaded, setLoaded] = useState<Loaded>()

  const rangeError = range.from > range.to ? 'La fecha inicial no puede ser posterior a la final.' : undefined
  const key = `${range.from}|${range.to}|${attempt}`

  const { from, to } = range

  useEffect(() => {
    if (rangeError) return
    const request = new AbortController()
    getDashboard(from, to)
      .then((dashboard) => {
        if (!request.signal.aborted) setLoaded({ key, dashboard })
      })
      .catch((error: unknown) => {
        if (!request.signal.aborted) setLoaded({ key, error: messageOf(error) })
      })
    return () => request.abort()
  }, [key, from, to, rangeError])

  function change(next: DateRange) {
    setParams(
      (previous) => {
        const updated = new URLSearchParams(previous)
        updated.set(FROM_PARAM, next.from)
        updated.set(TO_PARAM, next.to)
        return updated
      },
      { replace: true },
    )
  }

  const shown = loaded?.key === key ? loaded : undefined
  const summary = shown?.dashboard?.summary
  const dayCount = Math.max(shown?.dashboard?.salesByDay?.length ?? 1, 1)
  const perDay = summary ? (summary.count / dayCount).toFixed(1) : '0.0'

  return (
    <section className="home__summary" aria-labelledby="home-summary-title">
      <div className="home__summary-header">
        <h2 id="home-summary-title" className="visually-hidden">
          Resumen del negocio
        </h2>
        <RangePicker range={range} today={today} onChange={change} />
        {summary ? (
          <p className="home__period">
            Del {formatBusinessDate(range.from)} al {formatBusinessDate(range.to)}
            {summary.count === 0 ? ' · No hubo ventas en este rango.' : ''}
          </p>
        ) : null}
      </div>

      {rangeError ? (
        <p className="alert" role="alert">
          {rangeError}
        </p>
      ) : null}

      {!rangeError && !shown ? (
        <p className="muted" role="status">
          Cargando indicadores…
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

      {summary ? (
        <>
          <KpiStrip
            label="Indicadores"
            items={[
              { label: 'Total vendido', icon: 'trend', accent: 'green', value: formatMoney(summary.total), hint: `En ${summary.count === 1 ? '1 venta cerrada' : `${summary.count} ventas cerradas`}` },
              { label: 'Ventas', icon: 'list', accent: 'blue', value: summary.count, hint: `Promedio: ${perDay} por día` },
              { label: 'Ticket promedio', icon: 'table', accent: 'purple', value: formatMoney(summary.averageTicket), hint: 'Total vendido entre ventas' },
              {
                label: 'Stock crítico (hoy)',
                value: summary.criticalCount,
                hint: 'Productos en el mínimo o agotados',
                tone: summary.criticalCount > 0 ? 'alert' : undefined,
              },
            ]}
          />
          <SalesChart days={shown?.dashboard?.salesByDay ?? []} />
          {shown?.dashboard ? <ShiftsPanel dashboard={shown.dashboard} /> : null}
          <div className="home__panels">
            <TopProducts products={shown?.dashboard?.topProducts ?? []} />
            <CriticalStock products={shown?.dashboard?.criticalStock ?? []} />
          </div>
        </>
      ) : null}
    </section>
  )
}
