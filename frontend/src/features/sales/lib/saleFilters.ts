export interface SaleFilters {
  from: string
  to: string
  sellerId: string
}

/** Rango inválido (fecha inicial posterior a la final), o `undefined` si está bien. */
export function rangeErrorOf(filters: SaleFilters): string | undefined {
  return filters.from && filters.to && filters.from > filters.to
    ? 'La fecha inicial no puede ser posterior a la final.'
    : undefined
}
