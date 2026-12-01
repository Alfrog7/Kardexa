import { useState } from 'react'
import { Button } from '@shared/ui/Button'
import { Dialog } from '@shared/ui/Dialog'
import { Icon } from '@shared/ui/Icon'

interface RemoveImageButtonProps {
  /** Qué pasa al confirmar (cambia entre la ficha y el formulario). */
  warning: string
  disabled?: boolean
  onConfirm: () => void
}

/** «Quitar imagen» siempre pregunta antes, para no perder la foto por un clic equivocado. */
export function RemoveImageButton({ warning, disabled, onConfirm }: RemoveImageButtonProps) {
  const [asking, setAsking] = useState(false)

  return (
    <>
      <Button variant="secondary" className="button--danger-soft" disabled={disabled} onClick={() => setAsking(true)}>
        <Icon name="trash" size={16} />
        Quitar imagen
      </Button>
      {asking ? (
        <Dialog title="¿Quitar la imagen?" onClose={() => setAsking(false)}>
          <div className="form">
            <p>{warning}</p>
            <div className="dialog__actions">
              <Button variant="secondary" data-autofocus onClick={() => setAsking(false)}>
                Cancelar
              </Button>
              <Button
                className="button--danger"
                onClick={() => {
                  setAsking(false)
                  onConfirm()
                }}
              >
                Sí, quitar
              </Button>
            </div>
          </div>
        </Dialog>
      ) : null}
    </>
  )
}
