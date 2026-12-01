import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ForgotPasswordPage } from './ForgotPasswordPage'
import { ResetPasswordPage } from './ResetPasswordPage'

function mockFetch(response: () => Response) {
  const fetchMock = vi.fn(async () => response())
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function renderReset(url: string) {
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/restablecer-contrasena" element={<ResetPasswordPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('Recuperar contraseña', () => {
  it('pide el correo y confirma el envío sin revelar si existe', async () => {
    const fetchMock = mockFetch(() => new Response(null, { status: 204 }))
    render(<ForgotPasswordPage />, { wrapper: MemoryRouter })

    fireEvent.change(screen.getByLabelText('Correo'), { target: { value: 'ana@correo.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar enlace' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Si ese correo pertenece a una cuenta activa')
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toContain('/auth/forgot-password')
    expect(JSON.parse(String(init.body))).toEqual({ email: 'ana@correo.com' })
  })
})

describe('Restablecer contraseña', () => {
  it('sin token en el enlace ofrece pedir uno nuevo', () => {
    renderReset('/restablecer-contrasena')

    expect(screen.getByRole('link', { name: 'Pedir un enlace nuevo' })).toBeInTheDocument()
  })

  it('exige que las dos contraseñas coincidan antes de enviar', async () => {
    const fetchMock = mockFetch(() => new Response(null, { status: 204 }))
    renderReset('/restablecer-contrasena?token=abc')

    fireEvent.change(screen.getByLabelText('Contraseña nueva'), { target: { value: 'nuevaclave99' } })
    fireEvent.change(screen.getByLabelText('Repite la contraseña'), { target: { value: 'otraclave99' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar contraseña' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Las contraseñas no coinciden.')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('con el enlace válido cambia la contraseña y avisa', async () => {
    const fetchMock = mockFetch(() => new Response(null, { status: 204 }))
    renderReset('/restablecer-contrasena?token=abc')

    fireEvent.change(screen.getByLabelText('Contraseña nueva'), { target: { value: 'nuevaclave99' } })
    fireEvent.change(screen.getByLabelText('Repite la contraseña'), { target: { value: 'nuevaclave99' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar contraseña' }))

    expect(await screen.findByText('Listo: cambiaste tu contraseña.')).toBeInTheDocument()
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(JSON.parse(String(init.body))).toEqual({ token: 'abc', newPassword: 'nuevaclave99' })
  })

  it('con un enlace vencido muestra el error de la API', async () => {
    mockFetch(() =>
      Response.json(
        { title: 'Enlace no válido', status: 422, detail: 'El enlace ya no es válido. Pide uno nuevo.' },
        { status: 422, headers: { 'Content-Type': 'application/problem+json' } },
      ),
    )
    renderReset('/restablecer-contrasena?token=viejo')

    fireEvent.change(screen.getByLabelText('Contraseña nueva'), { target: { value: 'nuevaclave99' } })
    fireEvent.change(screen.getByLabelText('Repite la contraseña'), { target: { value: 'nuevaclave99' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar contraseña' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('El enlace ya no es válido')
  })
})
