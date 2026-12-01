import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NotificationsBell } from './NotificationsBell'
import { timeAgo } from './notifications'

const feed = {
  unread: 2,
  items: [
    { id: 'n1', type: 'SALE', severity: 'SUCCESS', title: 'Venta V-000012', message: 'Ana vendió S/ 12.50 en Galeno.', link: '/ventas', createdAt: new Date().toISOString(), unread: true },
    { id: 'n2', type: 'SHIFT_CLOSE', severity: 'DANGER', title: 'Turno con faltante', message: 'Luis cerró el turno y faltan S/ 5.00.', link: '/', createdAt: new Date().toISOString(), unread: true },
    { id: 'n3', type: 'STOCK_LOW', severity: 'WARNING', title: 'Stock bajo', message: 'Arroz llegó a 2.', link: null, createdAt: new Date().toISOString(), unread: false },
  ],
}

function mockApi(initial = feed) {
  const calls: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push(`${init?.method ?? 'GET'} ${String(input)}`)
      if (init?.method === 'POST') return new Response(null, { status: 204 })
      return Response.json(initial)
    }),
  )
  return calls
}

afterEach(() => vi.unstubAllGlobals())

describe('Campana de notificaciones', () => {
  it('muestra cuántos avisos faltan por leer y los lista al abrirla', async () => {
    mockApi()
    render(<NotificationsBell />, { wrapper: MemoryRouter })

    const bell = await screen.findByRole('button', { name: 'Notificaciones, 2 sin leer' })
    fireEvent.click(bell)

    const list = await screen.findByRole('list', { name: 'Avisos recientes' })
    expect(list).toHaveTextContent('Venta V-000012')
    expect(list).toHaveTextContent('Turno con faltante')
    expect(list).toHaveTextContent('Stock bajo')
  })

  it('«Marcar todo como leído» envía la lectura y quita el contador', async () => {
    const calls = mockApi()
    render(<NotificationsBell />, { wrapper: MemoryRouter })
    fireEvent.click(await screen.findByRole('button', { name: /Notificaciones, 2 sin leer/ }))

    fireEvent.click(await screen.findByRole('button', { name: 'Marcar todo como leído' }))

    await waitFor(() => expect(screen.getByRole('button', { name: 'Notificaciones' })).toBeInTheDocument())
    expect(calls).toContain('POST /api/v1/notifications/read')
    expect(screen.queryByRole('button', { name: 'Marcar todo como leído' })).not.toBeInTheDocument()
  })

  it('sin avisos muestra «Todo al día»', async () => {
    mockApi({ items: [], unread: 0 })
    render(<NotificationsBell />, { wrapper: MemoryRouter })

    fireEvent.click(await screen.findByRole('button', { name: 'Notificaciones' }))

    expect(await screen.findByText('Todo al día')).toBeInTheDocument()
  })
})

describe('timeAgo', () => {
  const now = Date.parse('2026-11-16T12:00:00Z')

  it('resume la antigüedad en minutos, horas y días', () => {
    expect(timeAgo('2026-11-16T11:59:40Z', now)).toBe('ahora')
    expect(timeAgo('2026-11-16T11:55:00Z', now)).toBe('hace 5 min')
    expect(timeAgo('2026-11-16T09:00:00Z', now)).toBe('hace 3 h')
    expect(timeAgo('2026-11-14T12:00:00Z', now)).toBe('hace 2 d')
  })
})
