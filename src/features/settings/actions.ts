'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { AuthError, assertPermission } from '@/lib/auth/session'
import { safeUrl } from '@/lib/utils'
import { ESTIMATOR_SETTING_KEY } from '@/features/estimator/schema'

const schema = z.record(z.string().max(80), z.union([z.string().max(2000), z.number()]))

export async function saveSettings(input: unknown): Promise<{ ok: boolean; error?: string }> {
  try {
    await assertPermission('settings', 'update')
    const parsed = schema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'Data tidak valid.' }
    const supabase = await createClient()
    const { data: existing } = await supabase.from('website_settings').select('key,value')
    const known = new Map((existing ?? []).map((r) => [r.key as string, r.value]))
    for (const [key, raw] of Object.entries(parsed.data)) {
      if (!known.has(key)) continue // hanya kunci yang sudah ada; mencegah penambahan sembarang kunci
      const current = known.get(key)
      if (key === ESTIMATOR_SETTING_KEY || key === 'ebooklet' || (current !== null && typeof current === 'object')) continue // nilai terstruktur diedit dari halamannya sendiri
      if ((key.startsWith('social_') || key.startsWith('brand_') || key === 'logo_url' || key === 'contact_maps_embed') && raw !== '' && !safeUrl(String(raw))) return { ok: false, error: `URL tidak valid pada "${key}".` }
      const value = typeof known.get(key) === 'number' ? Number(raw) : raw
      if (typeof value === 'number' && Number.isNaN(value)) return { ok: false, error: `Nilai "${key}" harus angka.` }
      const { error } = await supabase.from('website_settings').update({ value }).eq('key', key)
      if (error) return { ok: false, error: error.message }
    }
    revalidatePath('/', 'layout')
    return { ok: true }
  } catch (e) { return { ok: false, error: e instanceof AuthError ? e.message : 'Gagal menyimpan.' } }
}
