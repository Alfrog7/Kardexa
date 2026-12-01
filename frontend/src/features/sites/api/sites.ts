import { ApiError, apiRequest } from '@shared/api/http'
import type { SessionUser } from '@shared/auth/session'

/** Esquema `Site` de docs/api/openapi.yaml. */
export interface Site {
  id: string
  name: string
  address: string | null
  active: boolean
}

/** Esquema `SiteRequest`: la dirección es opcional. */
export interface SiteData {
  name: string
  address: string | null
}

/** Todas las sedes, habilitadas e inhabilitadas, por nombre. */
export function listSites(): Promise<Site[]> {
  return apiRequest<Site[]>('/sites')
}

/** La sede de quien consulta: la de su sesión si es trabajadora; la principal si es administrador. */
export function getMySite(): Promise<Site> {
  return apiRequest<Site>('/sites/mine')
}

export function createSite(data: SiteData): Promise<Site> {
  return apiRequest<Site>('/sites', { method: 'POST', body: JSON.stringify(data) })
}

export function updateSite(id: string, data: SiteData): Promise<Site> {
  return apiRequest<Site>(`/sites/${id}`, { method: 'PUT', body: JSON.stringify(data) })
}

/** Elimina una sede que nunca se usó; con historial o trabajadores la API responde 409. */
export function deleteSite(id: string): Promise<void> {
  return apiRequest<void>(`/sites/${id}`, { method: 'DELETE' })
}

/** Inhabilita o vuelve a habilitar una sede; conserva su historial. */
export function setSiteActive(id: string, active: boolean): Promise<Site> {
  return apiRequest<Site>(`/sites/${id}`, { method: 'PATCH', body: JSON.stringify({ active }) })
}

/** Trabajadoras habilitadas de cada sede (`GET /users`, solo ADMIN; un negocio pequeño cabe en una página). */
export async function countStaffBySite(): Promise<Record<string, number>> {
  const page = await apiRequest<{ content: SessionUser[] }>('/users?size=100')
  const counts: Record<string, number> = {}
  for (const user of page.content) {
    if (user.active && user.siteId) counts[user.siteId] = (counts[user.siteId] ?? 0) + 1
  }
  return counts
}

/** Responsable del turno abierto en la sede, o `null` si no hay turno (la API responde 404). */
export async function getShiftResponsible(siteId: string): Promise<string | null> {
  try {
    return (await apiRequest<{ responsible: string }>(`/shifts/current?siteId=${siteId}`)).responsible
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
}
