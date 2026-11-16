'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { AuthError, assertPermission } from '@/lib/auth/session'
import { ESTIMATOR_SETTING_KEY, estimatorsSchema } from './schema'

export async function saveEstimators(input: unknown): Promise<{ ok: boolean; error?: string }> {
  try {
    await assertPermission('settings', 'update')
    const parsed = estimatorsSchema.safeParse(input)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      return { ok: false, error: issue ? `${issue.path.join(' › ') || 'Data'}: ${issue.message}` : 'Data tidak valid.' }
    }
    const supabase = await createClient()
    const { data: updated, error } = await supabase.from('website_settings').update({ value: parsed.data }).eq('key', ESTIMATOR_SETTING_KEY).select('key')
    if (error) return { ok: false, error: error.message }
    if (!updated?.length) {
      // Baris belum ada (migrasi 0004 belum dijalankan) → buat baru.
      const { error: insErr } = await supabase.from('website_settings').insert({ key: ESTIMATOR_SETTING_KEY, group_name: 'kalkulator', label: 'Kalkulator estimasi biaya', value: parsed.data, is_public: true })
      if (insErr) return { ok: false, error: insErr.message }
    }
    revalidatePath('/estimasi-biaya')
    return { ok: true }
  } catch (e) { return { ok: false, error: e instanceof AuthError ? e.message : 'Gagal menyimpan.' } }
}
