'use client'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { createUser, deleteUser, setRolePermission, updateUser } from '@/features/users/actions'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input, Label, Select } from '@/components/ui/input'
import { MODULE_LABELS, ACTIONS } from '@/lib/permissions'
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
        {tab === 'users' && canCreate && <Button onClick={() => setAdd(true)}><Plus />Tambah pengguna</Button>}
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
                  <td className="px-4 py-3 text-right">{canDelete && isSuper && u.id !== me && <Button size="icon" variant="ghost" className="text-red-700" aria-label="Hapus pengguna" onClick={() => setDel(u)}><Trash2 /></Button>}</td>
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
            <table className="w-full min-w-[560px] text-sm">
              <thead><tr className="text-left text-xs uppercase tracking-wider text-ink-soft"><th className="py-2">Modul</th>{ACTIONS.map((a) => <th key={a} className="px-3 py-2 text-center">{a}</th>)}</tr></thead>
              <tbody className="divide-y divide-line">
                {modules.map((m) => (
                  <tr key={m}><td className="py-2.5 font-medium">{MODULE_LABELS[m] ?? m}</td>
                    {ACTIONS.map((a) => {
                      const p = permissions.find((x) => x.module === m && x.action === a)
                      if (!p || !role) return <td key={a} />
                      const on = role.key === 'super_admin' || granted[role.id]?.has(p.id)
                      return <td key={a} className="text-center"><input type="checkbox" aria-label={`${MODULE_LABELS[m] ?? m} ${a}`} checked={!!on} disabled={!isSuper || role.key === 'super_admin'} className="size-4 accent-[#174C3C]"
                        onChange={(e) => { const next = new Set(granted[role.id] ?? []); if (e.target.checked) next.add(p.id); else next.delete(p.id); setGranted({ ...granted, [role.id]: next }); act(() => setRolePermission(role.id, p.id, e.target.checked), 'Permission diperbarui') }} /></td>
                    })}
                  </tr>
                ))}
              </tbody>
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
            <div><Label htmlFor="u-pass">Kata sandi awal (min. 10 karakter)</Label><Input id="u-pass" name="password" type="password" minLength={10} required autoComplete="new-password" /></div>
            <div><Label htmlFor="u-role">Role</Label><Select id="u-role" name="role_id" required defaultValue={roles.find((r) => r.key === 'contributor')?.id}>{roles.filter((r) => isSuper || r.key !== 'super_admin').map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></div>
            <Button type="submit" size="lg" className="w-full">Buat pengguna</Button>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} destructive title={`Hapus ${del?.email}?`} description="Akun dihapus permanen. Konten yang pernah dibuatnya tetap ada." confirmLabel="Hapus pengguna" onConfirm={() => { const u = del!; setDel(null); act(() => deleteUser(u.id), 'Pengguna dihapus') }} />
    </>
  )
}
