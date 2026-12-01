import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { ApiError } from '@shared/api/http'
import { useSession } from '@shared/auth/session'
import { setActiveSite, useActiveSite } from '@shared/site/activeSite'
import { Dialog } from '@shared/ui/Dialog'
import { Icon } from '@shared/ui/Icon'
import { Logo } from '@shared/ui/Logo'
import { countStaffBySite, createSite, getShiftResponsible, listSites, type Site, type SiteData } from '../api/sites'
import { SiteForm } from '../components/SiteForm'
import './SitePickerPage.css'

/** Id fijo de la «Sede principal» (`MainSite.ID` en el backend). */
const MAIN_SITE_ID = '00000000-0000-0000-0000-000000000001'

/**
 * Elección de sede del administrador: después de ingresar ve sus sedes en tarjetas y elige con cuál trabajar
 * (o «Todas», solo para consultar). El panel muestra siempre la sede elegida y deja cambiarla.
 */
export function SitePickerPage() {
  const { user, end } = useSession()
  const active = useActiveSite()
  const navigate = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from
  const [sites, setSites] = useState<Site[]>()
  const [error, setError] = useState<string>()
  const [creating, setCreating] = useState(false)
  const [staff, setStaff] = useState<Record<string, number>>()
  const [shifts, setShifts] = useState<Record<string, string | null>>({})
  const firstName = user?.fullName.split(' ')[0]

  useEffect(() => {
    listSites().then(
      (all) => {
        const enabled = all.filter((site) => site.active)
        setSites(enabled)
        // Datos de apoyo: si fallan, la tarjeta sale sin ellos y la sede se puede elegir igual.
        for (const site of enabled) {
          getShiftResponsible(site.id).then(
            (responsible) => setShifts((current) => ({ ...current, [site.id]: responsible })),
            () => {},
          )
        }
      },
      (failure: unknown) => setError(failure instanceof ApiError ? failure.message : 'No se pudieron cargar las sedes.'),
    )
    countStaffBySite().then(setStaff, () => {})
  }, [])

  /** Crea la sede con el mismo formulario de «Sedes» y la deja a la vista para elegirla. */
  async function handleCreate(data: SiteData) {
    const created = await createSite(data)
    setSites((current) => [...(current ?? []), created])
    setShifts((current) => ({ ...current, [created.id]: null }))
    setCreating(false)
  }

  function choose(id: string | null, name: string) {
    setActiveSite({ id, name })
    navigate(from ?? '/', { replace: true })
  }

  function staffLabel(siteId: string) {
    const count = staff?.[siteId] ?? 0
    return count === 1 ? '1 colaborador' : `${count} colaboradores`
  }

  return (
    <main className="site-picker">
      <header className="site-picker__top">
        <Logo height={30} />
        <button className="button button--secondary" type="button" onClick={end}>
          <Icon name="logout" size={16} />
          Cerrar sesión
        </button>
      </header>
      <div className="site-picker__body">
        <section className="site-picker__intro">
          <p className="site-picker__eyebrow">Panel de administración</p>
          <h1 className="site-picker__title">¿Con qué sede quieres trabajar{firstName ? `, ${firstName}` : ''}?</h1>
          <p className="site-picker__lead">
            Cada sede tiene su propio stock, sus ventas y sus trabajadores. Puedes cambiar de sede cuando quieras.
          </p>
          <div className="site-picker__note">
            <span className="site-card__icon">
              <Icon name="refresh" size={20} />
            </span>
            <p>
              <strong>Multisede centralizada</strong>
              Stock, ventas y trabajadores de cada sede en un solo lugar.
            </p>
          </div>
        </section>
        <section className="site-picker__sites" aria-labelledby="site-picker-sites">
          <header className="site-picker__bar">
            <h2 id="site-picker-sites" className="site-picker__heading">
              Sedes disponibles
            </h2>
            {sites ? (
              <span className="site-picker__count">
                {sites.length === 1 ? '1 sede activa' : `${sites.length} sedes activas`}
              </span>
            ) : null}
          </header>
          {error ? (
            <p className="auth__error" role="alert">
              {error}
            </p>
          ) : null}
          {sites === undefined && !error ? <p className="muted">Cargando sedes…</p> : null}
          {sites ? (
            <ul className="site-picker__grid">
              {sites.map((site) => (
                <li key={site.id}>
                  <button
                    className="site-card"
                    type="button"
                    aria-current={active?.id === site.id ? 'true' : undefined}
                    onClick={() => choose(site.id, site.name)}
                  >
                    <span className="site-card__top">
                      <span className="site-card__icon">
                        <Icon name="store" size={20} />
                      </span>
                      <span className="site-card__title">
                        <span className="site-card__name">{site.name}</span>
                        <span className="site-card__text">
                          <Icon name="pin" size={14} />
                          {site.address ?? 'Sin dirección'}
                        </span>
                      </span>
                      <span className="site-card__tags">
                        {site.id === MAIN_SITE_ID ? <span className="site-card__tag">Principal</span> : null}
                        {active?.id === site.id ? (
                          <span className="site-card__tag site-card__tag--on">Sede actual</span>
                        ) : null}
                      </span>
                    </span>
                    <span className="site-card__facts">
                      {staff ? (
                        <span className="site-card__fact">
                          <Icon name="users" size={15} />
                          {staffLabel(site.id)}
                        </span>
                      ) : null}
                      {shifts[site.id] !== undefined ? (
                        <span className={`site-card__fact${shifts[site.id] ? ' site-card__fact--live' : ''}`}>
                          <span className="site-card__dot" aria-hidden="true" />
                          {shifts[site.id] ? `En turno: ${shifts[site.id]}` : 'Sin turno abierto'}
                        </span>
                      ) : null}
                    </span>
                    <span className="site-card__action">
                      Seleccionar
                      <Icon name="chevronRight" size={16} />
                    </span>
                  </button>
                </li>
              ))}
              <li>
                <button
                  className="site-card site-card--all"
                  type="button"
                  aria-current={active && active.id === null ? 'true' : undefined}
                  onClick={() => choose(null, 'Todas las sedes')}
                >
                  <span className="site-card__top">
                    <span className="site-card__icon">
                      <Icon name="grid" size={20} />
                    </span>
                    <span className="site-card__title">
                      <span className="site-card__name">Todas las sedes</span>
                      <span className="site-card__text">El negocio completo</span>
                    </span>
                    <span className="site-card__tags">
                      {active && active.id === null ? (
                        <span className="site-card__tag site-card__tag--on">Vista actual</span>
                      ) : (
                        <span className="site-card__tag">Global</span>
                      )}
                    </span>
                  </span>
                  <span className="site-card__facts">
                    <span className="site-card__fact">Solo consulta: no se registra nada</span>
                  </span>
                  <span className="site-card__action">
                    Ver resumen
                    <Icon name="trend" size={16} />
                  </span>
                </button>
              </li>
              <li>
                <button className="site-card site-card--new" type="button" onClick={() => setCreating(true)}>
                  <span className="site-card__top">
                    <span className="site-card__icon">
                      <Icon name="plus" size={20} />
                    </span>
                    <span className="site-card__title">
                      <span className="site-card__name">Agregar nueva sede</span>
                      <span className="site-card__text">Otro punto de venta</span>
                    </span>
                  </span>
                  <span className="site-card__facts">
                    <span className="site-card__fact">Con su propio stock y trabajadores</span>
                  </span>
                  <span className="site-card__action site-card__action--primary">
                    <Icon name="plus" size={16} />
                    Crear nueva sede
                  </span>
                </button>
              </li>
            </ul>
          ) : null}
        </section>
      </div>
      {creating ? (
        <Dialog title="Nueva sede" onClose={() => setCreating(false)}>
          <SiteForm onSubmit={handleCreate} onCancel={() => setCreating(false)} />
        </Dialog>
      ) : null}
    </main>
  )
}
