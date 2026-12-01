import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Button } from './Button'
import { DataTableContainer } from './DataTableContainer'
import { DateField, FilterToolbar, SearchField, SelectField } from './FilterToolbar'
import { PageHeader } from './PageHeader'
import { StatusBadge } from './StatusBadge'

describe('componentes base del sistema de diseño', () => {
  it('PageHeader pone las acciones secundarias antes del botón primario', () => {
    render(
      <PageHeader
        title="Ventas"
        subtitle="Historial de ventas"
        actions={<Button variant="secondary">Exportar CSV</Button>}
        primary={<Button>Nueva venta</Button>}
      />,
    )

    expect(screen.getByRole('heading', { level: 1, name: 'Ventas' })).toBeInTheDocument()
    const [secondary, primary] = screen.getAllByRole('button')
    expect(secondary).toHaveTextContent('Exportar CSV')
    expect(secondary).toHaveClass('button--secondary')
    expect(primary).toHaveTextContent('Nueva venta')
    expect(primary).toHaveClass('button--primary')
  })

  it('Button usa la variante primaria por defecto y no envía formularios sin pedirlo', () => {
    render(<Button>Guardar</Button>)

    expect(screen.getByRole('button', { name: 'Guardar' })).toHaveClass('button', 'button--primary')
    expect(screen.getByRole('button', { name: 'Guardar' })).toHaveAttribute('type', 'button')
  })

  it('FilterToolbar agrupa buscador, select y fechas con su etiqueta accesible', () => {
    render(
      <FilterToolbar aside="Mostrando 3 ventas">
        <SearchField label="Buscar venta" />
        <SelectField label="Vendedor" defaultValue="">
          <option value="">Todos</option>
        </SelectField>
        <DateField label="Desde" />
      </FilterToolbar>,
    )

    expect(screen.getByRole('group', { name: 'Filtros' })).toHaveTextContent('Mostrando 3 ventas')
    expect(screen.getByRole('searchbox', { name: 'Buscar venta' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Vendedor' })).toBeInTheDocument()
    expect(screen.getByLabelText('Desde')).toHaveAttribute('type', 'date')
  })

  it('DataTableContainer envuelve la tabla en la tarjeta estándar', () => {
    const { container } = render(
      <DataTableContainer>
        <table className="data-table" />
      </DataTableContainer>,
    )

    expect(container.firstElementChild).toHaveClass('data-table-card')
  })

  it('StatusBadge muestra el tono y el motivo al pasar el cursor', () => {
    render(
      <StatusBadge tone="warning" reason="Cliente devolvió la compra">
        Anulada
      </StatusBadge>,
    )

    expect(screen.getByText('Anulada')).toHaveClass('status-badge--warning')
    expect(screen.getByTitle('Cliente devolvió la compra')).toBeInTheDocument()
  })
})
