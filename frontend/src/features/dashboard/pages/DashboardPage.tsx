import { useState } from 'react'
import { Link } from 'react-router'
import { routes } from '@app/navigation'
import { NavIcon } from '@app/layout/NavIcon'
import { Icon } from '@shared/ui/Icon'
import { useSession } from '@shared/auth/session'
import { businessDate } from '@shared/lib/format'
import { PageHeader } from '@shared/ui/PageHeader'
import { BusinessSummary } from '../components/BusinessSummary'
import './DashboardPage.css'

/** Accesos del `EMPLEADO`: no ve indicadores del negocio. */
const SHORTCUTS = [
  { to: routes.shift, label: 'Mi turno', hint: 'Marca tu ingreso, cuenta lo que te quedó y cierra tu caja.' },
  { to: routes.sales, label: 'Registrar venta', hint: 'Agrega los productos, cobra y entrega el comprobante.' },
  { to: routes.products, label: 'Productos', hint: 'Busca productos y mira su precio y stock.' },
  { to: routes.inventory, label: 'Inventario', hint: 'Registra entradas y salidas y mira el stock de cada producto.' },
]

function greeting(hour: number) {
  if (hour < 12) return 'Buenos días'
  if (hour < 19) return 'Buenas tardes'
  return 'Buenas noches'
}

/** Inicio: el `ADMIN` ve los indicadores del negocio (HU-17); el `EMPLEADO`, accesos rápidos. */
export function DashboardPage() {
  const { user } = useSession()
  const [now] = useState(() => new Date())
  const firstName = user?.fullName.split(' ')[0]
  const today = new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Lima' }).format(now)
  const admin = user?.role === 'ADMIN'

  return (
    <section className="page home">
      <PageHeader
        title="Inicio"
        subtitle={`${greeting(now.getHours())}${firstName ? `, ${firstName}` : ''}. ${today.charAt(0).toUpperCase()}${today.slice(1)}.`}
      />
      {admin ? (
        <BusinessSummary today={businessDate(now)} />
      ) : (
        <nav className="home__shortcuts" aria-label="Accesos rápidos">
          <ul>
            {SHORTCUTS.map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="home__shortcut">
                  <span className="home__shortcut-icon">
                    <NavIcon to={item.to} />
                  </span>
                  <span className="home__shortcut-name">{item.label}</span>
                  <span className="home__shortcut-hint">{item.hint}</span>
                  <span className="home__shortcut-go">
                    <Icon name="arrowRight" size={18} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </section>
  )
}
