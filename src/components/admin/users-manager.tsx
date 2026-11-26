'use client'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { KeyRound, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { createUser, deleteUser, editUser, setRolePermission, updateUser } from '@/features/users/actions'
import { PasswordField } from './password-field'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input, Label, Select } from '@/components/ui/input'
import { MODULE_LABELS, ACTIONS, ACTION_LABELS, groupModules } from '@/lib/permissions'
import { formatDate } from '@/lib/utils'

export interface UserRow { id: string; email: string | null; full_name: string | null; role_id: string | null; is_active: boolean; created_at: string }
export interface RoleRow { id: string; key: string; name: string; description: string | null }
export interface PermRow { id: string; code: string; module: string; action: string }

export function UsersManager({ users, roles, permissions, rolePerms, me, isSuper, canCreate, canUpdate, canDelete }: {
  users: UserRow[]; roles: RoleRow[]; permissions: PermRow[]; rolePerms: Record<string, string[]>; me: string; isSuper: boolean; canCreate: boolean; canUpdate: boolean; canDelete: boolean
}) {
  const router = useRouter()
  const [, start] = useTransition()
  const [add, setAdd] = useState(false)
  const [del, setDel] = useState<UserRow | null>(null)
  const [editing, setEditing] = useState<UserRow | null>(null)
  const [newPass, setNewPass] = useState('')
  const [tab, setTab] = useState<'users' | 'roles'>('users')
  const [matrixRole, setMatrixRole] = useState(roles.find((r) => r.key === 'editor')?.id ?? roles[0]?.id)
  const [granted, setGranted] = useState<Record<string, Set<string>>>(() => Object.fromEntries(Object.entries(rolePerms).map(([k, v]) => [k, new Set(v)])))
  const act = (fn: () => Promise<{ ok: boolean; error?: string }>, msg = 'Tersimpan') => start(async () => { const r = await fn(); if (r.ok) { toast.success(msg); router.refresh() } else toast.error(r.error) })
  const modules = [...new Set(permissions.map((p) => p.module))]
  const role = roles.find((r) => r.id === matrixRole)

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">{(['users', 'roles'] as const).map((t) => <button key={t} onClick={() => setTab(t)} aria-pressed={tab === t} className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === t ? 'bg-forest text-white' : 'bg-white text-forest'}`}>{t === 'users' ? 'Pengguna' : 'Permission per Role'}</button>)}</div>
        {tab === 'users' && canCreate && <Button onClick={() => { setNewPass(''); setAdd(true) }}><Plus />Tambah pengguna</Button>}
      </div>

      {tab === 'users' ? (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-line bg-ivory text-xs uppercase tracking-wider text-ink-soft"><tr><th className="px-4 py-3">Pengguna</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Bergabung</th><th className="px-4 py-3" /></tr></thead>
            <tbody className="divide-y divide-line">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3"><p className="font-medium">{u.full_name || '—'} {u.id === me && <Badge variant="sage">Anda</Badge>}</p><p className="text-xs text-ink-soft">{u.email}</p></td>
                  <td className="px-4 py-3">{canUpdate && u.id !== me ? <Select aria-label={`Role ${u.email}`} className="h-9 w-44" value={u.role_id ?? ''} onChange={(e) => act(() => updateUser(u.id, { role_id: e.target.value }), 'Role diperbarui')}><option value="" disabled>Tanpa role</option>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select> : roles.find((r) => r.id === u.role_id)?.name ?? <Badge variant="review">Tanpa role</Badge>}</td>
                  <td className="px-4 py-3"><button disabled={!canUpdate || u.id === me} onClick={() => act(() => updateUser(u.id, { is_active: !u.is_active }), u.is_active ? 'Dinonaktifkan' : 'Diaktifkan')}><Badge variant={u.is_active ? 'published' : 'archived'}>{u.is_active ? 'Aktif' : 'Nonaktif'}</Badge></button></td>
                  <td className="px-4 py-3 text-ink-soft">{formatDate(u.created_at)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    {canUpdate && (isSuper || roles.find((r) => r.id === u.role_id)?.key !== 'super_admin') && <Button size="icon" variant="ghost" aria-label={`Edit ${u.email}`} onClick={() => { setNewPass(''); setEditing(u) }}><Pencil /></Button>}
                    {canDelete && isSuper && u.id !== me && <Button size="icon" variant="ghost" className="text-red-700" aria-label="Hapus pengguna" onClick={() => setDel(u)}><Trash2 /></Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-2xl border border-line bg-white p-5">
          <div className="mb-5 flex flex-wrap items-center gap-3"><Label className="mb-0">Role:</Label><Select className="w-56" value={matrixRole} onChange={(e) => setMatrixRole(e.target.value)}>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select>{role && <span className="text-sm text-ink-soft">{role.description}</span>}</div>
          {role?.key === 'super_admin' && <p className="mb-4 rounded-xl bg-forest-50 px-4 py-3 text-sm text-forest">Super Admin selalu memiliki akses penuh dan tidak dapat dibatasi.</p>}
          {!isSuper && <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">Hanya Super Admin yang dapat mengubah permission.</p>}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead><tr className="text-left text-xs uppercase tracking-wider text-ink-soft"><th className="py-2">Modul</th>{ACTIONS.map((a) => <th key={a} className="px-2 py-2 text-center">{ACTION_LABELS[a]}</th>)}</tr></thead>
              {groupModules(modules).map((g) => (
              <tbody key={g.title} className="divide-y divide-line">
                <tr><th colSpan={ACTIONS.length + 1} scope="colgroup" className="bg-ivory px-2 pb-2 pt-5 text-left text-xs font-bold uppercase tracking-[0.15em] text-leaf">{g.title}</th></tr>
                {g.modules.map((m) => (
                  <tr key={m}><td className="py-2.5 pl-2 font-medium">{MODULE_LABELS[m] ?? m}</td>
                    {ACTIONS.map((a) => {
                      const p = permissions.find((x) => x.module === m && x.action === a)
                      if (!p || !role) return <td key={a} />
                      const on = role.key === 'super_admin' || granted[role.id]?.has(p.id)
                      return <td key={a} className="text-center"><input type="checkbox" aria-label={`${MODULE_LABELS[m] ?? m}: ${ACTION_LABELS[a]}`} checked={!!on} disabled={!isSuper || role.key === 'super_admin'} className="size-4 accent-[#174C3C]"
                        onChange={(e) => { const next = new Set(granted[role.id] ?? []); if (e.target.checked) next.add(p.id); else next.delete(p.id); setGranted({ ...granted, [role.id]: next }); act(() => setRolePermission(role.id, p.id, e.target.checked), 'Permission diperbarui') }} /></td>
                    })}
                  </tr>
                ))}
              </tbody>
              ))}
            </table>
          </div>
        </div>
      )}

      <Dialog open={add} onOpenChange={setAdd}>
        <DialogContent>
          <DialogTitle className="font-display text-2xl text-forest">Tambah pengguna</DialogTitle>
          <DialogDescription className="mb-4 text-sm text-ink-soft">Akun langsung aktif. Sampaikan kata sandi awal melalui kanal aman, lalu minta pengguna menggantinya.</DialogDescription>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); act(async () => { const r = await createUser(Object.fromEntries(f)); if (r.ok) setAdd(false); return r }, 'Pengguna dibuat') }}>
            <div><Label htmlFor="u-name">Nama lengkap</Label><Input id="u-name" name="full_name" required /></div>
            <div><Label htmlFor="u-email">Email</Label><Input id="u-email" name="email" type="email" required /></div>
            <div><Label htmlFor="u-pass">Kata sandi awal</Label><PasswordField id="u-pass" name="password" value={newPass} onChange={setNewPass} required /></div>
            <div><Label htmlFor="u-role">Role</Label><Select id="u-role" name="role_id" required defaultValue={roles.find((r) => r.key === 'contributor')?.id}>{roles.filter((r) => isSuper || r.key !== 'super_admin').map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></div>
            <Button type="submit" size="lg" className="w-full">Buat pengguna</Button>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogTitle className="font-display text-2xl text-forest">Edit pengguna</DialogTitle>
          <DialogDescription className="mb-4 text-sm text-ink-soft">{editing?.email}</DialogDescription>
          {editing && (() => {
            const self = editing.id === me
            return (
              <form key={editing.id} className="space-y-4" onSubmit={(e) => {
                e.preventDefault()
                const f = new FormData(e.currentTarget)
                const payload = { full_name: String(f.get('full_name') ?? ''), email: String(f.get('email') ?? ''), password: newPass,
                  ...(self ? {} : { role_id: String(f.get('role_id') ?? ''), is_active: f.get('is_active') === 'on' }) }
                act(async () => { const r = await editUser(editing.id, payload); if (r.ok) setEditing(null); return r }, newPass ? 'Pengguna & kata sandi diperbarui' : 'Pengguna diperbarui')
              }}>
                <div><Label htmlFor="e-name">Nama lengkap</Label><Input id="e-name" name="full_name" defaultValue={editing.full_name ?? ''} required minLength={2} /></div>
                <div><Label htmlFor="e-email">Email (dipakai untuk masuk)</Label><Input id="e-email" name="email" type="email" defaultValue={editing.email ?? ''} required /></div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div><Label htmlFor="e-role">Role</Label>
                    <Select id="e-role" name="role_id" defaultValue={editing.role_id ?? ''} disabled={self}>
                      <option value="" disabled>Tanpa role</option>
                      {roles.filter((r) => isSuper || r.key !== 'super_admin').map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                    </Select>
                  </div>
                  <label className="flex items-center gap-2 self-end pb-2.5 text-sm">
                    <input type="checkbox" name="is_active" defaultChecked={editing.is_active} disabled={self} className="size-4 accent-[#174C3C]" />Akun aktif
                  </label>
                </div>
                {self && <p className="text-xs text-ink-soft">Role dan status akun Anda sendiri tidak dapat diubah.</p>}
                <fieldset className="rounded-2xl border border-line p-4">
                  <legend className="flex items-center gap-2 px-1 text-sm font-semibold"><KeyRound className="size-4" />Atur ulang kata sandi</legend>
                  <p className="mb-3 text-xs text-ink-soft">Kosongkan bila tidak diubah. Isi manual atau klik <strong>Buat otomatis</strong>, lalu sampaikan kata sandi baru ke pengguna lewat kanal aman.</p>
                  <PasswordField id="e-pass" value={newPass} onChange={setNewPass} />
                </fieldset>
                <Button type="submit" size="lg" className="w-full">Simpan perubahan</Button>
              </form>
            )
          })()}
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} destructive title={`Hapus ${del?.email}?`} description="Akun dihapus permanen. Konten yang pernah dibuatnya tetap ada." confirmLabel="Hapus pengguna" onConfirm={() => { const u = del!; setDel(null); act(() => deleteUser(u.id), 'Pengguna dihapus') }} />
    </>
  )
}
