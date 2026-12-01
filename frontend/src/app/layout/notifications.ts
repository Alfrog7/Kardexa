import { apiRequest } from '@shared/api/http'

export type NotificationSeverity = 'INFO' | 'SUCCESS' | 'WARNING' | 'DANGER'

/** Esquema `Notification` de `GET /notifications`. */
export interface AppNotification {
  id: string
  type: string
  severity: NotificationSeverity
  title: string
  message: string
  link: string | null
  createdAt: string
  unread: boolean
}

export interface NotificationFeed {
  items: AppNotification[]
  unread: number
}

/** Los avisos recientes: el administrador ve todo el negocio; el empleado, los de stock de su sede. */
export function getNotifications(): Promise<NotificationFeed> {
  return apiRequest<NotificationFeed>('/notifications')
}

export function markNotificationsRead(): Promise<void> {
  return apiRequest<void>('/notifications/read', { method: 'POST' })
}

/** «ahora», «hace 5 min», «hace 3 h» o «hace 2 d». */
export function timeAgo(iso: string, now: number = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000))
  if (minutes < 1) return 'ahora'
  if (minutes < 60) return `hace ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `hace ${hours} h`
  return `hace ${Math.floor(hours / 24)} d`
}
