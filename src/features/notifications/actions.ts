'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUser } from '@/lib/auth/session'

export async function markAllRead(): Promise<{ ok: boolean; error?: string }> {
  if (!(await getCurrentUser())) return { ok: false, error: 'Sesi berakhir.' }
  const supabase = await createClient()
  const { error } = await supabase.rpc('mark_all_notifications_read')
  if (error) return { ok: false, error: 'Gagal memperbarui notifikasi.' }
  revalidatePath('/admin', 'layout')
  return { ok: true }
}
