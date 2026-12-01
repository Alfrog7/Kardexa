import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { ApiError } from '@shared/api/http'
import { useSession } from '@shared/auth/session'
import { isSetupPending, login } from '../api/auth'
import { routes } from '@app/navigation'
import { Icon } from '@shared/ui/Icon'
import { PasswordInput } from '@shared/ui/PasswordInput'
import { AuthLayout } from '../components/AuthLayout'

/** Inicio de sesión (HU-02): `POST /api/v1/auth/login`. Si ya hay sesión, va al panel. */
export function LoginPage() {
  const { user, expired, start } = useSession()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string>()
  const [sending, setSending] = useState(false)
  const [setupPending, setSetupPending] = useState(false)

  // El acceso inicial solo se ofrece mientras el sistema no tiene ningún usuario.
  useEffect(() => {
    let current = true
    void isSetupPending().then((pending) => current && setSetupPending(pending === true))
    return () => {
      current = false
    }
  }, [])

  if (user) {
    const from = (location.state as { from?: string } | null)?.from
    return <Navigate to={from ?? '/'} replace />
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(undefined)
    setSending(true)
    try {
      start(await login(email, password))
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'Algo salió mal. Inténtalo otra vez.')
      setSending(false)
    }
  }

  return (
    <AuthLayout title="Ingresa a tu negocio" description="Controla tu inventario y tus ventas en un solo lugar.">
      {expired && !error ? (
        <p className="auth__notice" role="status">
          Tu sesión venció. Ingresa de nuevo para continuar.
        </p>
      ) : null}
      <form className="auth__form" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="email">Usuario o Correo</label>
          <div className="auth__control">
            <Icon name="mail" size={16} />
            <input
              id="email"
              name="email"
              type="email"
              placeholder="correo@ejemplo.com"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
        </div>
        <div className="field">
          <div className="auth__label-row">
            <label htmlFor="password">Contraseña</label>
            <Link className="auth__link" to={routes.forgot}>
              ¿Olvidaste tu contraseña?
            </Link>
          </div>
          <div className="auth__control">
            <Icon name="key" size={16} />
            <PasswordInput
              id="password"
              name="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
        </div>
        {error ? (
          <p className="auth__error" role="alert">
            {error}
          </p>
        ) : null}
        <button className="button" type="submit" disabled={sending}>
          {sending ? 'Ingresando…' : 'Ingresar a Kardexa'}
          {sending ? null : <Icon name="arrowRight" size={16} />}
        </button>
      </form>
      {setupPending ? (
        <p className="muted auth__alt">
          ¿Aún no hay cuentas? <Link to="/registro-inicial">Configura el acceso inicial</Link>
        </p>
      ) : null}
    </AuthLayout>
  )
}
