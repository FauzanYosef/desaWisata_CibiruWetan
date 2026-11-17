'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { AuthError, assertPermission } from '@/lib/auth/session'
import { editUserSchema } from './schema'

type Res = { ok: true } | { ok: false; error: string }
const fail = (e: unknown): Res => ({ ok: false, error: e instanceof AuthError ? e.message : (e as Error).message || 'Gagal.' })

async function roleKeyOf(roleId: string) {
  const supabase = await createClient()
  const { data } = await supabase.from('roles').select('key').eq('id', roleId).maybeSingle()
  return data?.key as string | undefined
}

const createSchema = z.object({ email: z.email(), full_name: z.string().trim().min(2).max(120), password: z.string().min(10, 'Kata sandi minimal 10 karakter').max(72), role_id: z.uuid() })

export async function createUser(input: unknown): Promise<Res> {
  try {
    const actor = await assertPermission('users', 'create')
    const p = createSchema.safeParse(input)
    if (!p.success) return { ok: false, error: p.error.issues[0].message }
    const key = await roleKeyOf(p.data.role_id)
    if (!key) return { ok: false, error: 'Role tidak ditemukan.' }
    if (key === 'super_admin' && actor.roleKey !== 'super_admin') return { ok: false, error: 'Hanya Super Admin yang dapat membuat Super Admin.' }
    const admin = createAdminClient()
    const { data, error } = await admin.auth.admin.createUser({ email: p.data.email, password: p.data.password, email_confirm: true, user_metadata: { full_name: p.data.full_name, role: key } })
    if (error) return { ok: false, error: error.message }
    // trigger handle_new_user sudah membuat profil dengan role dari metadata; pastikan role_id sesuai
    await admin.from('profiles').update({ role_id: p.data.role_id, full_name: p.data.full_name }).eq('id', data.user.id)
    revalidatePath('/admin/users')
    return { ok: true }
  } catch (e) { return fail(e) }
}

export async function updateUser(userId: string, patch: { role_id?: string; is_active?: boolean }): Promise<Res> {
  try {
    const actor = await assertPermission('users', 'update')
    z.uuid().parse(userId)
    const supabase = await createClient()
    const { data: target } = await supabase.from('profiles').select('id, roles(key)').eq('id', userId).maybeSingle()
    if (!target) return { ok: false, error: 'Pengguna tidak ditemukan.' }
    const targetRole = (Array.isArray(target.roles) ? target.roles[0] : target.roles)?.key
    if (userId === actor.id && (patch.is_active === false || patch.role_id)) return { ok: false, error: 'Anda tidak dapat mengubah role atau menonaktifkan akun Anda sendiri.' }
    if ((targetRole === 'super_admin' || (patch.role_id && (await roleKeyOf(patch.role_id)) === 'super_admin')) && actor.roleKey !== 'super_admin') return { ok: false, error: 'Hanya Super Admin yang dapat mengubah akun Super Admin.' }
    const { error } = await supabase.from('profiles').update(patch).eq('id', userId)
    if (error) return { ok: false, error: error.message }
    revalidatePath('/admin/users')
    return { ok: true }
  } catch (e) { return fail(e) }
}

export async function deleteUser(userId: string): Promise<Res> {
  try {
    const actor = await assertPermission('users', 'delete')
    z.uuid().parse(userId)
    if (userId === actor.id) return { ok: false, error: 'Anda tidak dapat menghapus akun sendiri.' }
    if (actor.roleKey !== 'super_admin') return { ok: false, error: 'Hanya Super Admin yang dapat menghapus pengguna.' }
    const { error } = await createAdminClient().auth.admin.deleteUser(userId)
    if (error) return { ok: false, error: error.message }
    revalidatePath('/admin/users')
    return { ok: true }
  } catch (e) { return fail(e) }
}

export async function setRolePermission(roleId: string, permissionId: string, enabled: boolean): Promise<Res> {
  try {
    const actor = await assertPermission('users', 'update')
    if (actor.roleKey !== 'super_admin') return { ok: false, error: 'Hanya Super Admin yang dapat mengubah permission role.' }
    z.uuid().parse(roleId); z.uuid().parse(permissionId)
    const supabase = await createClient()
    const { data: role } = await supabase.from('roles').select('key').eq('id', roleId).maybeSingle()
    if (!role || role.key === 'super_admin') return { ok: false, error: 'Role Super Admin selalu memiliki akses penuh.' }
    const { error } = enabled
      ? await supabase.from('role_permissions').upsert({ role_id: roleId, permission_id: permissionId }, { onConflict: 'role_id,permission_id' })
      : await supabase.from('role_permissions').delete().eq('role_id', roleId).eq('permission_id', permissionId)
    if (error) return { ok: false, error: error.message }
    revalidatePath('/admin/users')
    return { ok: true }
  } catch (e) { return fail(e) }
}

/**
 * Edit data pengguna: nama, email, role, status, dan (opsional) kata sandi baru.
 * Aturan: Super Admin hanya bisa diubah Super Admin; role & status akun sendiri tidak bisa diubah.
 * Email dan kata sandi diubah di Supabase Auth (service role), profil disinkronkan.
 */
export async function editUser(userId: string, input: unknown): Promise<Res> {
  try {
    const actor = await assertPermission('users', 'update')
    z.uuid().parse(userId)
    const p = editUserSchema.safeParse(input)
    if (!p.success) return { ok: false, error: p.error.issues[0].message }
    const d = p.data
    const supabase = await createClient()
    const { data: target } = await supabase.from('profiles').select('id, email, role_id, is_active, roles(key)').eq('id', userId).maybeSingle()
    if (!target) return { ok: false, error: 'Pengguna tidak ditemukan.' }
    const targetRole = (Array.isArray(target.roles) ? target.roles[0] : target.roles)?.key
    const self = userId === actor.id
    const roleChanged = d.role_id !== undefined && d.role_id !== target.role_id
    const activeChanged = d.is_active !== undefined && d.is_active !== target.is_active
    if (self && (roleChanged || activeChanged)) return { ok: false, error: 'Anda tidak dapat mengubah role atau menonaktifkan akun Anda sendiri.' }
    const newRoleKey = roleChanged && d.role_id ? await roleKeyOf(d.role_id) : undefined
    if (roleChanged && !newRoleKey) return { ok: false, error: 'Role tidak ditemukan.' }
    if ((targetRole === 'super_admin' || newRoleKey === 'super_admin') && actor.roleKey !== 'super_admin') return { ok: false, error: 'Hanya Super Admin yang dapat mengubah akun Super Admin.' }

    const admin = createAdminClient()
    const authPatch: { email?: string; email_confirm?: boolean; password?: string; user_metadata: Record<string, string> } = { user_metadata: { full_name: d.full_name } }
    if (d.email !== (target.email ?? '').toLowerCase()) { authPatch.email = d.email; authPatch.email_confirm = true }
    if (d.password) authPatch.password = d.password
    const { error: authErr } = await admin.auth.admin.updateUserById(userId, authPatch)
    if (authErr) return { ok: false, error: /already|exists|registered/i.test(authErr.message) ? 'Email sudah dipakai akun lain.' : authErr.message }

    const profilePatch: Record<string, unknown> = { full_name: d.full_name, email: d.email }
    if (roleChanged) profilePatch.role_id = d.role_id
    if (activeChanged) profilePatch.is_active = d.is_active
    // lewat sesi pengguna (bukan service role) agar RLS, trigger penjaga role, dan activity log berlaku
    const { error } = await supabase.from('profiles').update(profilePatch).eq('id', userId)
    if (error) return { ok: false, error: error.message }
    revalidatePath('/admin/users')
    return { ok: true }
  } catch (e) { return fail(e) }
}
