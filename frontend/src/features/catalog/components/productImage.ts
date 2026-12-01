const MAX_IMAGE_BYTES = 2 * 1024 * 1024
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']

/** Mismas reglas que la API (`ProductImage`): devuelve el motivo del rechazo, si lo hay. */
export function imageProblem(file: File): string | undefined {
  if (!IMAGE_TYPES.includes(file.type)) return 'La imagen debe ser PNG, JPG o WebP.'
  if (file.size > MAX_IMAGE_BYTES) return 'La imagen debe pesar como máximo 2 MB.'
  return undefined
}
