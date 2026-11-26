import 'server-only'
import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'

export interface StaffMember { id: string; full_name: string; role_key: string; role_name: string }

/** Nama & role pengguna aktif (tanpa email) — untuk label "dibuat oleh", penerima disposisi, dsb. */
export const getStaffDirectory = cache(async (): Promise<StaffMember[]> => {
  const supabase = await createClient()
  const { data } = await supabase.rpc('staff_directory')
  return (data ?? []) as StaffMember[]
})

export async function staffNames() {
  const dir = await getStaffDirectory()
  const m = new Map(dir.map((s) => [s.id, s.full_name]))
  return (id: string | null | undefined) => (id ? m.get(id) ?? '—' : '—')
}
