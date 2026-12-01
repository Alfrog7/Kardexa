import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { routes } from '@app/navigation'
import { ApiError } from '@shared/api/http'
import { Icon } from '@shared/ui/Icon'
import { AuthLayout } from '../components/AuthLayout'
import { requestPasswordReset } from '../api/auth'

/**
 * Recuperar contraseña: se pide el correo y, si pertenece a una cuenta activa, llega un enlace (vale 30 minutos) para
 * elegir una contraseña nueva. La respuesta es la misma exista o no el correo.
 */
export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string>()

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(undefined)
    setSending(true)
    try {
      await requestPasswordReset(email.trim())
      setSent(true)
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'Algo salió mal. Inténtalo otra vez.')
    } finally {
      setSending(false)
    }
  }

  return (
    <AuthLayout
      title="Recupera tu acceso"
      description="Escribe el correo de tu cuenta y te enviaremos un enlace para elegir una contraseña nueva."
    >
      {sent ? (
        <p className="auth__notice" role="status">
          Si ese correo pertenece a una cuenta activa, te enviamos un enlace para restablecer la contraseña. Revisa tu
          bandeja de entrada (y el correo no deseado); el enlace vale 30 minutos.
        </p>
      ) : (
        <form className="auth__form" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="email">Correo</label>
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
          {error ? (
            <p className="auth__error" role="alert">
              {error}
            </p>
          ) : null}
          <button className="button" type="submit" disabled={sending}>
            {sending ? 'Enviando…' : 'Enviar enlace'}
            {sending ? null : <Icon name="arrowRight" size={16} />}
          </button>
        </form>
      )}
      <p className="auth__alt">
        <Link to={routes.login}>
          <Icon name="chevronLeft" size={14} />
          Volver a ingresar
        </Link>
      </p>
    </AuthLayout>
  )
}
