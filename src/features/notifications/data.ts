import 'server-only'
import { createClient } from '@/lib/supabase/server'

/** Jalankan pengingat (dibatasi sekali per jam di database) lalu hitung notifikasi belum dibaca. */
export async function unreadNotifications(): Promise<number> {
  try {
    const supabase = await createClient()
    await supabase.rpc('run_reminders', { p_force: false })
    const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null)
    return count ?? 0
  } catch (e) {
    console.error('[notifications]', e)
    return 0
  }
}
