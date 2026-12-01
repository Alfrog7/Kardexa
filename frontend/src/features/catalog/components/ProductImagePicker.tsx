import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { apiResourceUrl } from '@shared/api/http'
import { Icon } from '@shared/ui/Icon'
import { IMAGE_TYPES, imageProblem } from './productImage'
import { RemoveImageButton } from './RemoveImageButton'

interface ProductImagePickerProps {
  name: string
  current?: string | null
  /** Archivo elegido, `null` si se quitó la imagen o `undefined` si no cambió. */
  image: File | null | undefined
  onChange: (image: File | null | undefined) => void
}

/** Imagen opcional dentro del alta y la edición: se previsualiza y se sube al guardar. */
export function ProductImagePicker({ name, current, image, onChange }: ProductImagePickerProps) {
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string>()
  const preview = useMemo(
    () => (image && typeof URL.createObjectURL === 'function' ? URL.createObjectURL(image) : undefined),
    [image],
  )

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview)
    },
    [preview],
  )

  const source = image === undefined ? (current ? apiResourceUrl(current) : undefined) : preview

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const problem = imageProblem(file)
    setError(problem)
    if (!problem) onChange(file)
  }

  return (
    <div className="product-media">
      <div className="product-media__frame">
        {source ? (
          <img src={source} alt={`Vista previa de ${name || 'la imagen'}`} />
        ) : (
          <span>
            <Icon name="image" size={28} />
            {image ? image.name : 'Sin imagen (opcional)'}
          </span>
        )}
      </div>
      <div className="product-media__actions">
      <input
        ref={input}
        className="visually-hidden"
        type="file"
        accept={IMAGE_TYPES.join(',')}
        aria-label="Elegir imagen del producto"
        onChange={handleFile}
      />
      <button className="button button--secondary" type="button" onClick={() => input.current?.click()}>
        <Icon name="image" size={16} />
        {source ? 'Cambiar imagen' : 'Subir imagen'}
      </button>
      {source ? (
        <RemoveImageButton
          warning={current ? 'La imagen se quitará al guardar los cambios.' : 'Se descartará la imagen que elegiste.'}
          onConfirm={() => onChange(current ? null : undefined)}
        />
      ) : null}
      <p className="field__hint">PNG, JPG o WebP de hasta 2 MB.</p>
      {error ? (
        <p className="field__error" role="alert">
          {error}
        </p>
      ) : null}
      </div>
    </div>
  )
}
