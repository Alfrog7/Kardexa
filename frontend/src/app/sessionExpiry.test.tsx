import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setAccessToken } from '@shared/api/http'
import { SessionProvider } from '@shared/auth/SessionProvider'
import { clearSession } from '@shared/auth/sessionStore'
import { setActiveSite } from '@shared/site/activeSite'
import { appRoutes } from './router'

const admin = { id: '1', fullName: 'Ana Pérez', email: 'ana@correo.com', role: 'ADMIN', active: true }

describe('sesión vencida y nuevo ingreso', () => {
  beforeEach(() => {
    clearSession()
    setActiveSite({ id: 'sede-1', name: 'Galeno' })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    setAccessToken(undefined)
    clearSession()
  })

  it('al volver a ingresar tras vencer la sesión, el ingreso no lleva el token vencido y abre el panel', async () => {
    const loginAuthorization: Array<string | null> = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        const authorization = new Headers(init?.headers).get('Authorization')
        if (url.endsWith('/auth/login')) {
          loginAuthorization.push(authorization)
          // La API rechaza con 401 un ingreso que llega con un token vencido en la cabecera.
          if (authorization) return Response.json({ title: 'No autenticado', status: 401 }, { status: 401 })
          return Response.json({ accessToken: 'token-nuevo', tokenType: 'Bearer', expiresIn: 3600, user: admin })
        }
        if (authorization === 'Bearer token-viejo') {
          // Con la persona inactiva solo consulta la campana de avisos: es la única petición que recibe el 401.
          if (url.endsWith('/notifications')) return Response.json({ title: 'No autenticado', status: 401 }, { status: 401 })
          return new Promise<Response>(() => undefined)
        }
        if (url.endsWith('/auth/setup-status')) return Response.json({ pending: false })
        return Response.json([])
      }),
    )

    const router = createMemoryRouter(appRoutes, { initialEntries: ['/'] })
    render(
      <SessionProvider initialSession={{ token: 'token-viejo', user: admin as never }}>
        <RouterProvider router={router} />
      </SessionProvider>,
    )

    expect(await screen.findByText('Tu sesión venció. Ingresa de nuevo para continuar.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Usuario o Correo'), { target: { value: 'ana@correo.com' } })
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'una-clave-larga-123' } })
    fireEvent.click(screen.getByRole('button', { name: /Ingresar a Kardexa/ }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/elegir-sede'))
    expect(loginAuthorization).toEqual([null])
    expect(screen.queryByText('Tu sesión venció. Ingresa de nuevo para continuar.')).not.toBeInTheDocument()
  })
})
