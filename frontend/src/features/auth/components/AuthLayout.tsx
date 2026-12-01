import type { CSSProperties, ReactNode } from 'react'
import { Icon } from '@shared/ui/Icon'
import { Logo } from '@shared/ui/Logo'
import './AuthLayout.css'

interface AuthLayoutProps {
  title: string
  description: string
  children: ReactNode
}

/** Alturas (en %) de las barras de ejemplo de la vista previa; no vienen del sistema. */
const BARS = [38, 52, 44, 66, 58, 82, 100]
const DAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']

const POINTS = ['Stock al día en cada sede', 'Turnos que cuadran al sol', 'Ventas y pagos en un solo lugar']

/** Pantalla de ingreso: vista previa animada del panel sobre fondo de marca y, a la derecha, el formulario en una tarjeta. */
export function AuthLayout({ title, description, children }: AuthLayoutProps) {
  return (
    <div className="auth">
      <aside className="auth__stage">
        <div className="auth__top">
          <Logo height={30} onDark />
          <span className="auth__pill">
            <span className="auth__pill-dot" />
            Varias sedes sincronizadas
          </span>
        </div>

        <div className="auth__pitch">
          <p className="auth__headline">
            Tu negocio,
            <span> siempre al día.</span>
          </p>
          <p className="auth__lead">
            Inventario en tiempo real, ventas y turnos que cuadran al céntimo. Kardexa te avisa antes de que el estante
            se quede vacío.
          </p>
        </div>

        <div className="preview" aria-hidden="true">
          <div className="preview__card preview__main">
            <div className="preview__top">
              <span className="preview__label">
                <Icon name="trend" size={16} />
                Ventas de la semana
              </span>
              <span className="preview__trend">+12 %</span>
            </div>
            <p className="preview__amount">
              S/ 8,420.50 <small>PEN</small>
            </p>
            <div className="preview__bars">
              {BARS.map((height, index) => (
                <div key={index} className="preview__bar" style={{ '--h': `${height}%`, '--i': index } as CSSProperties}>
                  <span />
                  <small>{DAYS[index]}</small>
                </div>
              ))}
            </div>
          </div>
          <div className="preview__card preview__alert">
            <span className="preview__icon preview__icon--warn">
              <Icon name="archive" size={16} />
            </span>
            <div>
              <strong>Stock crítico: Arroz extra 5 kg</strong>
              <small>Quedan 5 · mínimo 8</small>
            </div>
          </div>
          <div className="preview__card preview__shift">
            <span className="preview__icon">
              <Icon name="check" size={14} />
            </span>
            <div>
              <strong>Turno cuadrado: Sede principal</strong>
              <small>Diferencia S/ 0.00 · Cuadre exacto</small>
            </div>
          </div>
        </div>

        <ul className="auth__points">
          {POINTS.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </aside>

      <main className="auth__main">
        <div className="auth__panel">
          <span className="auth__secure">
            <Icon name="lock" size={12} />
            Acceso seguro
          </span>
          <div className="auth__intro">
            <h1 className="auth__title">{title}</h1>
            <p className="auth__description">{description}</p>
          </div>
          {children}
        </div>
      </main>
    </div>
  )
}
