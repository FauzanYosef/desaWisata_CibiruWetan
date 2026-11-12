import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { supabaseAnonKey, supabaseUrl } from './env'

/** Klien ber-sesi pengguna (cookie). Seluruh query tunduk pada RLS sesuai role pengguna. */
export async function createClient() {
  if (!supabaseUrl || !supabaseAnonKey) throw new Error('Supabase belum dikonfigurasi (lihat .env.example)')
  const cookieStore = await cookies()
  return createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(list) {
        try {
          list.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
        } catch {
          /* dipanggil dari Server Component: sesi disegarkan oleh proxy.ts */
        }
      },
    },
  })
}
