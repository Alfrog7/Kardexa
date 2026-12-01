import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { setAccessToken, setUnauthorizedHandler } from '@shared/api/http'
import { SessionContext, type Session, type SessionUser } from './session'
import { setActiveSite } from '@shared/site/activeSite'
import { clearSession, loadSession, saveSession } from './sessionStore'

interface SessionProviderProps {
  children: ReactNode
  /** Sesión ya abierta, para los tests. */
  initialSession?: Session
}

export function SessionProvider({ children, initialSession }: SessionProviderProps) {
  // Sin sesión de prueba, se restaura la guardada: recargar la página no obliga a ingresar de nuevo.
  // El token se entrega a las peticiones una sola vez, al montar: si se hiciera en cada render, al vencer la sesión
  // volvería a instalarse el token viejo y el ingreso siguiente saldría con él (la API lo rechazaría con 401).
  const [restored] = useState(() => {
    const session = initialSession ?? loadSession()
    if (session) setAccessToken(session.token)
    return session
  })
  const [user, setUser] = useState<SessionUser | undefined>(restored?.user)
  const [expired, setExpired] = useState(false)

  const start = useCallback((session: Session) => {
    setAccessToken(session.token)
    saveSession(session)
    setActiveSite(undefined)
    setExpired(false)
    setUser(session.user)
  }, [])

  const end = useCallback(() => {
    setAccessToken(undefined)
    clearSession()
    setActiveSite(undefined)
    setUser(undefined)
  }, [])

  // Un 401 con la sesión abierta significa que el token venció: se vuelve al ingreso con un aviso.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAccessToken(undefined)
      clearSession()
      setActiveSite(undefined)
      setUser(undefined)
      setExpired(true)
    })
    return () => setUnauthorizedHandler(undefined)
  }, [])

  const value = useMemo(() => ({ user, expired, start, end }), [user, expired, start, end])
  return <SessionContext value={value}>{children}</SessionContext>
}
