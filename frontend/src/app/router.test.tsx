import { fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { type Session } from '@shared/auth/session'
import { SessionProvider } from '@shared/auth/SessionProvider'
import { setActiveSite } from '@shared/site/activeSite'
import { appRoutes } from './router'

const adminSession: Session = {
  token: 'token-de-prueba',
  user: { id: '1', fullName: 'Ana Pérez', email: 'ana@correo.com', role: 'ADMIN', active: true },
}

const employeeSession: Session = {
  token: 'token-empleada',
  user: { id: '2', fullName: 'Luis Gómez', email: 'luis@correo.com', role: 'EMPLOYEE', active: true },
}

function renderAt(path: string, session: Session | null = adminSession) {
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] })
  render(
    <SessionProvider initialSession={session ?? undefined}>
      <RouterProvider router={router} />
    </SessionProvider>,
  )
}

describe('rutas del panel', () => {
  beforeEach(() => setActiveSite({ id: 'sede-1', name: 'Galeno' }))

  it('muestra el inicio dentro del layout con la navegación de módulos', () => {
    renderAt('/')

    expect(screen.getByRole('heading', { level: 1, name: 'Inicio' })).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Módulos' })
    for (const label of ['Inicio', 'Ventas', 'Productos', 'Categorías', 'Inventario']) {
      expect(nav).toHaveTextContent(label)
    }
    // El administrador supervisa: no lleva caja ni compra mercadería.
    for (const label of ['Mi turno', 'Compras', 'Proveedores']) {
      expect(nav).not.toHaveTextContent(label)
    }
  })

  it('/ventas muestra el historial y, a la trabajadora, el buscador para vender', () => {
    renderAt('/ventas', employeeSession)

    expect(screen.getByRole('heading', { level: 1, name: 'Ventas' })).toBeInTheDocument()
    expect(screen.getByLabelText('Agregar producto')).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Módulos' })).toHaveTextContent('Mi turno')
  })

  it('/inventario muestra la pantalla de inventario', () => {
    renderAt('/inventario')

    expect(screen.getByRole('heading', { level: 1, name: 'Inventario' })).toBeInTheDocument()
    expect(screen.getByLabelText('Producto')).toBeInTheDocument()
  })

  it('/compras es solo del administrador', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 })))
    renderAt('/compras')
    expect(screen.getByRole('heading', { level: 1, name: 'Compras' })).toBeInTheDocument()
    expect(await screen.findByText('No hay compras en estas fechas.')).toBeInTheDocument()
    vi.unstubAllGlobals()
  })

  it('/sedes es solo del administrador: se ve en su menú y no en el del empleado', () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json([])))
    renderAt('/sedes')
    expect(screen.getByRole('heading', { level: 1, name: 'Sedes' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Módulos' })).toHaveTextContent('Sedes')
    vi.unstubAllGlobals()
  })

  it('un empleado que entra a /sedes vuelve al inicio y no ve el enlace', () => {
    renderAt('/sedes', { ...adminSession, user: { ...adminSession.user, role: 'EMPLOYEE' } })

    expect(screen.getByRole('heading', { level: 1, name: 'Inicio' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Módulos' })).not.toHaveTextContent('Sedes')
  })

  it('un empleado que entra a /compras vuelve al inicio y no ve el enlace', () => {
    renderAt('/compras', { ...adminSession, user: { ...adminSession.user, role: 'EMPLOYEE' } })

    expect(screen.getByRole('heading', { level: 1, name: 'Inicio' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Módulos' })).not.toHaveTextContent('Compras')
  })

  it('/productos muestra la pantalla de productos', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 })))
    renderAt('/productos')

    expect(screen.getByRole('heading', { level: 1, name: 'Productos' })).toBeInTheDocument()
    expect(await screen.findByText('Aún no tienes productos.')).toBeInTheDocument()
    vi.unstubAllGlobals()
  })

  it('marca como activo el módulo actual', () => {
    renderAt('/ventas')

    expect(screen.getByRole('link', { name: 'Ventas' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Inicio' })).not.toHaveAttribute('aria-current')
  })

  it('sin sesión, cualquier ruta del panel lleva a /ingresar', () => {
    renderAt('/productos', null)

    expect(screen.getByRole('heading', { level: 1, name: 'Ingresa a tu negocio' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Módulos' })).not.toBeInTheDocument()
  })

  it('muestra el nombre del usuario y un botón para cerrar sesión', () => {
    renderAt('/')

    expect(screen.getByText('Ana Pérez')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Menú de la cuenta' }))
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeInTheDocument()
  })

  it('muestra el inicio de sesión fuera del layout, con campos accesibles', () => {
    renderAt('/ingresar', null)

    expect(screen.queryByRole('navigation', { name: 'Módulos' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Usuario o Correo')).toHaveAttribute('type', 'email')
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('type', 'password')
    expect(screen.getByRole('button', { name: 'Ingresar a Kardexa' })).toBeEnabled()
  })

  it('el administrador sin sede elegida pasa por la elección de sede', () => {
    setActiveSite(undefined)
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => undefined)))
    renderAt('/')

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('¿Con qué sede quieres trabajar')
    expect(screen.queryByRole('navigation', { name: 'Módulos' })).not.toBeInTheDocument()
    vi.unstubAllGlobals()
  })

  it('el administrador ve su sede en el panel y puede cambiarla', () => {
    renderAt('/')

    const site = screen.getByRole('link', { name: /Galeno/ })
    expect(site).toHaveAttribute('href', '/elegir-sede')
  })

  it('el empleado no elige sede: entra directo al panel', () => {
    setActiveSite(undefined)
    renderAt('/', {
      token: 't',
      user: { id: '2', fullName: 'Luis Soto', email: 'luis@correo.com', role: 'EMPLOYEE', active: true },
    })

    expect(screen.getByRole('navigation', { name: 'Módulos' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Sede/ })).not.toBeInTheDocument()
  })

  it('la trabajadora ve el nombre de su sede, sin poder cambiarla', async () => {
    setActiveSite(undefined)
    // Una respuesta nueva por llamada: la campana también consulta sus avisos y un cuerpo solo se lee una vez.
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) =>
      String(input).includes('/notifications')
        ? Response.json({ items: [], unread: 0 })
        : Response.json({ id: 'sede-2', name: 'Monserrate', address: null, active: true }),
    )
    renderAt('/', {
      token: 't',
      user: { id: '2', fullName: 'Luis Soto', email: 'luis@correo.com', role: 'EMPLOYEE', active: true },
    })

    expect(await screen.findByText('Monserrate')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Monserrate/ })).not.toBeInTheDocument()
    vi.restoreAllMocks()
  })

  it('responde a rutas desconocidas con una página 404', () => {
    renderAt('/no-existe')

    expect(screen.getByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument()
  })
})
