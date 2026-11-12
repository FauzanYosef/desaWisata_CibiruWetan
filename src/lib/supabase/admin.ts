import 'server-only'
import { createClient } from '@supabase/supabase-js'

/**
 * Klien service-role: MELEWATI RLS. Hanya untuk server (Server Action / Route Handler)
 * dan hanya setelah otorisasi diperiksa secara eksplisit. Jangan pernah diimpor di komponen client.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('SUPABASE_SERVICE_ROLE_KEY belum diset')
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}
