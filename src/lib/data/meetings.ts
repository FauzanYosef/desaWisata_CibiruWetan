import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { can } from '@/lib/permissions'

/** Pilihan agenda (rapat) & pengurus aktif untuk formulir notulen. */
export async function meetingFormOptions(perms: readonly string[]) {
  const supabase = await createClient()
  const [ag, mb] = await Promise.all([
    can(perms, 'agendas', 'read') ? supabase.from('agendas').select('id,title,starts_at').neq('status', 'dibatalkan').order('starts_at', { ascending: false }).limit(100) : Promise.resolve({ data: [] }),
    can(perms, 'members', 'read') ? supabase.from('members').select('full_name,position').eq('status', 'aktif').order('sort_order').order('full_name') : Promise.resolve({ data: [] }),
  ])
  const fmt = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric' })
  return {
    agendas: ((ag.data ?? []) as { id: string; title: string; starts_at: string }[]).map((a) => ({ id: a.id, label: `${fmt.format(new Date(a.starts_at))} — ${a.title}` })),
    members: ((mb.data ?? []) as { full_name: string; position: string }[]).map((m) => ({ name: m.full_name, position: m.position })),
  }
}
