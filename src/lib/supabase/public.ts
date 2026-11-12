import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { supabaseAnonKey, supabaseUrl } from './env'

let client: SupabaseClient | null = null

/**
 * Klien anonim TANPA cookie untuk membaca konten publik.
 * Karena tidak menyentuh cookies(), halaman publik dapat di-prerender (ISR).
 * Keamanan data tetap dijaga oleh RLS (hanya konten terbit yang terbaca).
 */
export function createPublicClient(): SupabaseClient | null {
  if (!supabaseUrl || !supabaseAnonKey) return null
  client ??= createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false } })
  return client
}
