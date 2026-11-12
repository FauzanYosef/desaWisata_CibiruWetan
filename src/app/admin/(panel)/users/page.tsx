import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { can } from '@/lib/permissions'
import { PageHeader } from '@/components/admin/page-header'
import { UsersManager, type PermRow, type RoleRow, type UserRow } from '@/components/admin/users-manager'

export default async function UsersPage() {
  const user = await requirePermission('users', 'read')
  const supabase = await createClient()
  const [users, roles, perms, rp] = await Promise.all([
    supabase.from('profiles').select('id,email,full_name,role_id,is_active,created_at').order('created_at'),
    supabase.from('roles').select('id,key,name,description').order('created_at'),
    supabase.from('permissions').select('id,code,module,action').order('module'),
    supabase.from('role_permissions').select('role_id,permission_id'),
  ])
  const rolePerms: Record<string, string[]> = {}
  for (const r of rp.data ?? []) (rolePerms[r.role_id] ??= []).push(r.permission_id)
  return (
    <>
      <PageHeader title="Pengguna & Role" description="Kelola akun pengelola dan hak akses per modul. Seluruh pembatasan ditegakkan di server dan database." crumbs={[{ label: 'Pengguna & Role' }]} />
      <UsersManager users={(users.data as UserRow[]) ?? []} roles={(roles.data as RoleRow[]) ?? []} permissions={(perms.data as PermRow[]) ?? []} rolePerms={rolePerms} me={user.id} isSuper={user.roleKey === 'super_admin'}
        canCreate={can(user.permissions, 'users', 'create')} canUpdate={can(user.permissions, 'users', 'update')} canDelete={can(user.permissions, 'users', 'delete')} />
    </>
  )
}
