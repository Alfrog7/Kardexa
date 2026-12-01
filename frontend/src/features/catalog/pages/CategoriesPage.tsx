import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '@shared/api/http'
import { useCanEdit } from '@shared/auth/session'
import { Button } from '@shared/ui/Button'
import { DataTableContainer } from '@shared/ui/DataTableContainer'
import { Dialog } from '@shared/ui/Dialog'
import { FilterToolbar, SearchField } from '@shared/ui/FilterToolbar'
import { KpiStrip } from '@shared/ui/KpiStrip'
import { PageHeader } from '@shared/ui/PageHeader'
import { Toast } from '@shared/ui/Toast'
import { createCategory, listCategories, updateCategory, type Category } from '../api/categories'
import { ActionButton } from '@shared/ui/ActionButton'
import { Icon } from '@shared/ui/Icon'
import { CategoryForm } from '../components/CategoryForm'
import './CategoriesPage.css'

/** La modal está cerrada, crea una categoría o edita la indicada. */
type FormMode = { kind: 'closed' } | { kind: 'create' } | { kind: 'edit'; category: Category }

function sortByName(categories: Category[]): Category[] {
  return [...categories].sort((a, b) => a.name.localeCompare(b.name, 'es'))
}

function productsLabel(count: number): string {
  return count === 1 ? '1 producto' : `${count} productos`
}

function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Algo salió mal. Inténtalo otra vez.'
}

/** Gestión de categorías (HU-05): listar, crear, renombrar, desactivar y reactivar. */
export function CategoriesPage() {
  const canManage = useCanEdit()
  const [categories, setCategories] = useState<Category[]>()
  const [loadError, setLoadError] = useState<string>()
  const [actionError, setActionError] = useState<string>()
  const [form, setForm] = useState<FormMode>({ kind: 'closed' })
  const [togglingId, setTogglingId] = useState<string>()
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [notice, setNotice] = useState<string>()
  const [query, setQuery] = useState('')
  const dismissNotice = useCallback(() => setNotice(undefined), [])

  useEffect(() => {
    let current = true
    listCategories()
      .then((loaded) => {
        if (current) setCategories(sortByName(loaded))
      })
      .catch((error: unknown) => {
        if (current) setLoadError(messageOf(error))
      })
    return () => {
      current = false
    }
  }, [loadAttempt])

  function retryLoad() {
    setLoadError(undefined)
    setLoadAttempt((attempt) => attempt + 1)
  }

  function replace(updated: Category) {
    setCategories((current) => sortByName((current ?? []).map((item) => (item.id === updated.id ? updated : item))))
  }

  async function handleSubmit(name: string) {
    if (form.kind === 'edit') {
      const productCount = form.category.productCount
      replace({ ...(await updateCategory(form.category.id, name, form.category.active)), productCount })
    } else {
      const created = await createCategory(name)
      setCategories((current) => sortByName([...(current ?? []), { ...created, productCount: 0 }]))
    }
    setForm({ kind: 'closed' })
    setNotice(`Categoría ${name.trim()} guardada.`)
  }

  async function handleToggle(category: Category) {
    setActionError(undefined)
    setTogglingId(category.id)
    try {
      replace({ ...(await updateCategory(category.id, category.name, !category.active)), productCount: category.productCount })
    } catch (error) {
      setActionError(messageOf(error))
    } finally {
      setTogglingId(undefined)
    }
  }

  const needle = query.trim().toLowerCase()
  const visible = (categories ?? []).filter((category) => !needle || category.name.toLowerCase().includes(needle))

  return (
    <section className="page">
      <PageHeader
        title="Categorías"
        subtitle="Agrupan tus productos para buscarlos y filtrarlos rápido."
        primary={
          canManage ? (
            <Button onClick={() => setForm({ kind: 'create' })}>
              <Icon name="plus" size={16} />
              Nueva categoría
            </Button>
          ) : null
        }
      />

      {form.kind !== 'closed' ? (
        <Dialog
          title={form.kind === 'edit' ? `Editar ${form.category.name}` : 'Nueva categoría'}
          onClose={() => setForm({ kind: 'closed' })}
        >
          <CategoryForm category={form.kind === 'edit' ? form.category : undefined} onSubmit={handleSubmit} />
        </Dialog>
      ) : null}

      {notice ? <Toast message={notice} onDismiss={dismissNotice} /> : null}

      {actionError ? (
        <p className="alert" role="alert">
          {actionError}
        </p>
      ) : null}

      {loadError ? (
        <div className="alert" role="alert">
          <p>{loadError}</p>
          <Button variant="secondary" onClick={retryLoad}>
            Reintentar
          </Button>
        </div>
      ) : categories === undefined ? (
        <p className="muted" role="status">
          Cargando categorías…
        </p>
      ) : categories.length === 0 ? (
        <div className="category-empty card">
          <p>Aún no tienes categorías. Agrupan tus productos, por ejemplo «Bebidas» o «Abarrotes».</p>
          {canManage ? (
            <Button onClick={() => setForm({ kind: 'create' })}>Crear la primera categoría</Button>
          ) : null}
        </div>
      ) : (
        <>
          <KpiStrip
            items={[
              { label: 'Categorías', value: categories.length },
              { label: 'Activas', value: categories.filter((category) => category.active).length },
              { label: 'Productos', value: categories.reduce((sum, category) => sum + (category.productCount ?? 0), 0) },
            ]}
          />
          <FilterToolbar
            label="Filtros de categorías"
            aside={`Mostrando ${visible.length} ${visible.length === 1 ? 'categoría' : 'categorías'}`}
          >
            <SearchField
              label="Buscar categoría"
              placeholder="Buscar categoría…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </FilterToolbar>
          {visible.length === 0 ? <p className="muted">Ninguna categoría coincide con la búsqueda.</p> : null}
          <DataTableContainer>
            <table className="data-table" aria-label="Categorías">
              <thead>
                <tr>
                  <th scope="col">Categoría</th>
                  <th scope="col" className="data-table__number">
                    Productos asociados
                  </th>
                  <th scope="col">Estado</th>
                  {canManage ? (
                    <th scope="col" className="data-table__number">
                      Acciones
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {visible.map((category) => (
                  <tr key={category.id}>
                    <td data-label="Categoría" className="category-list__name">
                      {category.name}
                    </td>
                    <td data-label="Productos asociados" className="data-table__number">
                      {productsLabel(category.productCount ?? 0)}
                    </td>
                    <td data-label="Estado">
                      <label className="switch">
                        <input
                          type="checkbox"
                          role="switch"
                          aria-label={`${category.name} activa`}
                          checked={category.active}
                          disabled={!canManage || togglingId === category.id}
                          onChange={() => void handleToggle(category)}
                        />
                        <span aria-hidden="true">{category.active ? 'Activa' : 'Desactivada'}</span>
                      </label>
                    </td>
                    {canManage ? (
                      <td data-label="Acciones" className="data-table__number">
                        <ActionButton icon="pencil" label={`Editar ${category.name}`} onClick={() => setForm({ kind: 'edit', category })} />
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </DataTableContainer>
        </>
      )}
    </section>
  )
}
