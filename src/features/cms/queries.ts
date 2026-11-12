import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { ModuleConfig, Option } from './types'

export async function relationOptions(db: SupabaseClient, m: ModuleConfig): Promise<Record<string, Option[]>> {
  const out: Record<string, Option[]> = {}
  await Promise.all(
    m.fields.filter((f) => f.relation).map(async (f) => {
      const r = f.relation!
      let q = db.from(r.table).select(`id, ${r.labelColumn}`).order(r.labelColumn).limit(500)
      for (const [k, v] of Object.entries(r.where ?? {})) q = q.eq(k, v)
      const { data } = await q
      out[f.name] = ((data as unknown as Record<string, string>[]) ?? []).map((row) => ({ value: row.id, label: String(row[r.labelColumn]) }))
    }),
  )
  return out
}

export async function loadEntity(db: SupabaseClient, m: ModuleConfig, id: string): Promise<Record<string, unknown> | null> {
  const { data } = await db.from(m.table).select('*').eq('id', id).maybeSingle()
  if (!data) return null
  const row = data as Record<string, unknown>
  for (const c of m.children ?? []) {
    if (c.kind === 'rows') {
      const { data: rows } = await db.from(c.table).select('*').eq(c.fk, id).order('sort_order')
      const list = (rows as Record<string, unknown>[] | null) ?? []
      if (c.table === 'package_itineraries') list.sort((a, b) => Number(a.day_number) - Number(b.day_number) || Number(a.sort_order) - Number(b.sort_order))
      row[c.name] = list
    } else {
      const { data: rows } = await db.from(c.table).select(c.refColumn!).eq(c.fk, id)
      row[c.name] = ((rows as unknown as Record<string, string>[]) ?? []).map((r) => r[c.refColumn!])
    }
  }
  return row
}
