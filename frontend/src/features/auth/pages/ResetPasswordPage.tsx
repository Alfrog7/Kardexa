import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { routes } from '@app/navigation'
import { ApiError } from '@shared/api/http'
import { Icon } from '@shared/ui/Icon'
import { PasswordInput } from '@shared/ui/PasswordInput'
import { AuthLayout } from '../components/AuthLayout'
import { resetPassword } from '../api/auth'

/** Elegir la contraseña nueva con el enlace del correo (`?token=`). El enlace sirve una vez y vence a los 30 minutos. */
export function ResetPasswordPage() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string>()

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(undefined)
    if (password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.')
      return
    }
    if (password !== confirm) {
      setError('Las contraseñas no coinciden.')
      return
    }
    setSending(true)
    try {
      await resetPassword(token, password)
      setDone(true)
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'Algo salió mal. Inténtalo otra vez.')
    } finally {
      setSending(false)
    }
  }

  const login = (
    <p className="auth__alt">
      <Link to={routes.login}>
        <Icon name="chevronLeft" size={14} />
        Volver a ingresar
      </Link>
    </p>
  )

  if (!token) {
    return (
      <AuthLayout title="Enlace no válido" description="Este enlace está incompleto. Pide uno nuevo para continuar.">
        <p className="auth__alt">
          <Link to={routes.forgot}>Pedir un enlace nuevo</Link>
        </p>
        {login}
      </AuthLayout>
    )
  }

  if (done) {
    return (
      <AuthLayout title="Contraseña actualizada" description="Ya puedes ingresar con tu contraseña nueva.">
        <p className="auth__notice" role="status">
          Listo: cambiaste tu contraseña.
        </p>
        {login}
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Elige una contraseña nueva" description="Usa al menos 8 caracteres.">
      <form className="auth__form" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="new-password">Contraseña nueva</label>
          <div className="auth__control">
            <Icon name="lock" size={16} />
            <PasswordInput
              id="new-password"
              name="new-password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
        </div>
        <div className="field">
          <label htmlFor="confirm-password">Repite la contraseña</label>
          <div className="auth__control">
            <Icon name="lock" size={16} />
            <PasswordInput
              id="confirm-password"
              name="confirm-password"
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
            />
          </div>
        </div>
        {error ? (
          <p className="auth__error" role="alert">
            {error}
          </p>
        ) : null}
        <button className="button" type="submit" disabled={sending}>
          {sending ? 'Guardando…' : 'Guardar contraseña'}
          {sending ? null : <Icon name="arrowRight" size={16} />}
        </button>
      </form>
      {login}
    </AuthLayout>
  )
}
