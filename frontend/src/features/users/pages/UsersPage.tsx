import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '@shared/api/http'
import { Button } from '@shared/ui/Button'
import { DataTableContainer } from '@shared/ui/DataTableContainer'
import { Dialog } from '@shared/ui/Dialog'
import { FilterToolbar, SearchField, SelectField } from '@shared/ui/FilterToolbar'
import { Icon } from '@shared/ui/Icon'
import { PageHeader } from '@shared/ui/PageHeader'
import { StatusBadge } from '@shared/ui/StatusBadge'
import { Toast } from '@shared/ui/Toast'
import { listSiteOptions, type SiteOption } from '../api/sites'
import { createUser, listUsers, updateUser, type User } from '../api/users'
import { UserForm, type UserFormValues } from '../components/UserForm'

/** La ventana está cerrada, crea un usuario o edita el indicado. */
type FormMode = { kind: 'closed' } | { kind: 'create' } | { kind: 'edit'; user: User }

const ROLE_LABEL = { ADMIN: 'Administrador', EMPLOYEE: 'Empleado' } as const

function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Algo salió mal. Inténtalo otra vez.'
}

/** Un administrador opera en todas las sedes; un empleado, en la suya. */
function siteLabel(user: User, sites: SiteOption[]): string {
  if (user.role === 'ADMIN') return 'Todas las sedes'
  return sites.find((site) => site.id === user.siteId)?.name ?? '—'
}

function sortByName(users: User[]): User[] {
  return [...users].sort((a, b) => a.fullName.localeCompare(b.fullName, 'es'))
}

/** Gestión de usuarios (HU-03): listar, crear, cambiar nombre y rol, activar y desactivar. Solo ADMIN. */
export function UsersPage() {
  const [users, setUsers] = useState<User[]>()
  const [sites, setSites] = useState<SiteOption[]>([])
  const [loadError, setLoadError] = useState<string>()
  const [actionError, setActionError] = useState<string>()
  const [form, setForm] = useState<FormMode>({ kind: 'closed' })
  const [togglingId, setTogglingId] = useState<string>()
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [notice, setNotice] = useState<string>()
  const [query, setQuery] = useState('')
  const [role, setRole] = useState('')
  const dismissNotice = useCallback(() => setNotice(undefined), [])

  useEffect(() => {
    let current = true
    listUsers()
      .then((loaded) => {
        if (current) setUsers(sortByName(loaded))
      })
      .catch((error: unknown) => {
        if (current) setLoadError(messageOf(error))
      })
    return () => {
      current = false
    }
  }, [loadAttempt])

  useEffect(() => {
    void listSiteOptions().then(setSites)
  }, [])

  function retryLoad() {
    setLoadError(undefined)
    setLoadAttempt((attempt) => attempt + 1)
  }

  function replace(updated: User) {
    setUsers((current) => sortByName((current ?? []).map((item) => (item.id === updated.id ? updated : item))))
  }

  async function handleSubmit(values: UserFormValues) {
    if (form.kind === 'edit') {
      replace(await updateUser(form.user.id, { fullName: values.fullName, role: values.role, siteId: values.siteId }))
    } else {
      const created = await createUser(values)
      setUsers((current) => sortByName([...(current ?? []), created]))
    }
    setForm({ kind: 'closed' })
    setNotice(`Usuario ${values.fullName.trim()} guardado.`)
  }

  async function handleToggle(user: User) {
    setActionError(undefined)
    setTogglingId(user.id)
    try {
      replace(await updateUser(user.id, { active: !user.active }))
    } catch (error) {
      // RN-11: el último administrador activo no se puede desactivar; la API explica por qué.
      setActionError(messageOf(error))
    } finally {
      setTogglingId(undefined)
    }
  }

  const needle = query.trim().toLowerCase()
  const visible = (users ?? []).filter(
    (user) =>
      (!role || user.role === role) && (!needle || `${user.fullName} ${user.email}`.toLowerCase().includes(needle)),
  )

  return (
    <section className="page">
      <PageHeader
        title="Usuarios"
        subtitle="Quién puede ingresar al sistema, con qué rol y en qué sede."
        primary={
          <Button onClick={() => setForm({ kind: 'create' })}>
            <Icon name="plus" size={16} />
            Nuevo usuario
          </Button>
        }
      />

      {form.kind !== 'closed' ? (
        <Dialog
          variant="drawer"
          title={form.kind === 'edit' ? `Editar ${form.user.fullName}` : 'Nuevo usuario'}
          onClose={() => setForm({ kind: 'closed' })}
        >
          <UserForm
            user={form.kind === 'edit' ? form.user : undefined}
            sites={sites.filter((site) => site.active)}
            onSubmit={handleSubmit}
          />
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
      ) : !users ? (
        <p className="muted">Cargando usuarios…</p>
      ) : (
        <>
          <FilterToolbar
            label="Filtros de usuarios"
            aside={`Mostrando ${visible.length} ${visible.length === 1 ? 'usuario' : 'usuarios'}`}
          >
            <SearchField
              label="Buscar usuario"
              placeholder="Buscar por nombre o correo…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <SelectField label="Rol" value={role} onChange={(event) => setRole(event.target.value)}>
              <option value="">Todos los roles</option>
              <option value="ADMIN">Administrador</option>
              <option value="EMPLOYEE">Empleado</option>
            </SelectField>
          </FilterToolbar>
          {visible.length === 0 ? <p className="muted">Ningún usuario coincide con la búsqueda.</p> : null}
          <DataTableContainer>
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Nombre</th>
                  <th scope="col">Correo</th>
                  <th scope="col">Rol</th>
                  <th scope="col">Sede</th>
                  <th scope="col">Activo</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((user) => (
                  <tr key={user.id}>
                    <td data-label="Nombre">
                      <button className="link-button" type="button" onClick={() => setForm({ kind: 'edit', user })}>
                        {user.fullName}
                      </button>
                    </td>
                    <td data-label="Correo">{user.email}</td>
                    <td data-label="Rol">
                      <StatusBadge tone={user.role === 'ADMIN' ? 'success' : 'neutral'}>{ROLE_LABEL[user.role]}</StatusBadge>
                    </td>
                    <td data-label="Sede">{siteLabel(user, sites)}</td>
                    <td data-label="Activo">
                      <label className="switch">
                        <input
                          type="checkbox"
                          role="switch"
                          aria-label={`${user.fullName} activo`}
                          checked={user.active}
                          disabled={togglingId === user.id}
                          onChange={() => void handleToggle(user)}
                        />
                      </label>
                    </td>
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
