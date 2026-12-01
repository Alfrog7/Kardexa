import type { ButtonHTMLAttributes } from 'react'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /**
   * `primary`: la acción principal de la pantalla (máximo una por vista). `secondary`: acciones complementarias de la
   * barra. `ghost`: acciones dentro de una fila, sin borde.
   */
  variant?: ButtonVariant
  /** Cuadrado de un solo icono (h-8 w-8 en `ghost`); exige `aria-label`. */
  icon?: boolean
}

/** Clases del botón del sistema de diseño. */
function buttonClass(variant: ButtonVariant = 'primary', icon = false, extra?: string) {
  return ['button', `button--${variant}`, icon ? 'button--icon' : '', extra ?? ''].filter(Boolean).join(' ')
}

/** Botón del sistema de diseño: 36 px de alto, texto de 13 px y tres niveles de jerarquía. */
export function Button({ variant = 'primary', icon = false, className, type = 'button', ...rest }: ButtonProps) {
  return <button type={type} className={buttonClass(variant, icon, className)} {...rest} />
}
