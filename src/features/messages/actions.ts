'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { AuthError, assertPermission } from '@/lib/auth/session'

export async function setMessageStatus(ids: string[], status: 'new' | 'read' | 'archived') {
  try {
    await assertPermission('messages', 'update')
    const supabase = await createClient()
    const { error } = await supabase.from('contact_messages').update({ status }).in('id', ids)
    if (error) return { ok: false as const, error: error.message }
    revalidatePath('/admin/messages'); revalidatePath('/admin/dashboard')
    return { ok: true as const }
  } catch (e) { return { ok: false as const, error: e instanceof AuthError ? e.message : 'Gagal memperbarui.' } }
}

export async function deleteMessages(ids: string[]) {
  try {
    await assertPermission('messages', 'delete')
    const supabase = await createClient()
    const { error } = await supabase.from('contact_messages').update({ deleted_at: new Date().toISOString() }).in('id', ids)
    if (error) return { ok: false as const, error: error.message }
    revalidatePath('/admin/messages')
    return { ok: true as const }
  } catch (e) { return { ok: false as const, error: e instanceof AuthError ? e.message : 'Gagal menghapus.' } }
}
