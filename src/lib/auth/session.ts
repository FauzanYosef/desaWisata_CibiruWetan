import 'server-only'
import { cache } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/env'
import { can, type PermissionAction } from '@/lib/permissions'

export interface CurrentUser {
  id: string
  email: string
  fullName: string | null
  avatarUrl: string | null
  roleKey: string | null
  roleName: string | null
  permissions: string[]
}

/** Pengguna + permission dari DATABASE (bukan dari klaim JWT yang bisa usang). Di-cache per request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  if (!isSupabaseConfigured) return null
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getUser() // memverifikasi token ke server Auth
  if (!auth.user) return null
  const [{ data: profile }, { data: perms }] = await Promise.all([
    supabase.from('profiles').select('full_name, avatar_url, is_active, roles(key, name)').eq('id', auth.user.id).maybeSingle(),
    supabase.rpc('my_permissions'),
  ])
  if (!profile || !profile.is_active) return null
  const role = Array.isArray(profile.roles) ? profile.roles[0] : profile.roles
  return {
    id: auth.user.id,
    email: auth.user.email ?? '',
    fullName: profile.full_name,
    avatarUrl: profile.avatar_url,
    roleKey: role?.key ?? null,
    roleName: role?.name ?? null,
    permissions: (perms as string[] | null) ?? [],
  }
})

export async function requireUser() {
  const user = await getCurrentUser()
  if (!user) redirect('/admin/login')
  return user
}

/** Wajib dipanggil di setiap halaman/aksi admin. Mengalihkan bila tidak berhak. */
export async function requirePermission(module: string, action: PermissionAction = 'read') {
  const user = await requireUser()
  if (!can(user.permissions, module, action)) redirect('/admin/forbidden')
  return user
}

export class AuthError extends Error {}

/** Versi untuk Server Action: melempar error alih-alih redirect. */
export async function assertPermission(module: string, action: PermissionAction) {
  const user = await getCurrentUser()
  if (!user) throw new AuthError('Sesi berakhir. Silakan masuk kembali.')
  if (!can(user.permissions, module, action)) throw new AuthError('Anda tidak memiliki izin untuk tindakan ini.')
  return user
}
