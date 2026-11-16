'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { AuthError, assertPermission } from '@/lib/auth/session'
import { EBOOKLET_SETTING_KEY, ebookletSchema } from './schema'

export async function saveEbooklet(input: unknown): Promise<{ ok: boolean; error?: string }> {
  try {
    await assertPermission('settings', 'update')
    const parsed = ebookletSchema.safeParse(input)
    if (!parsed.success) {
      const i = parsed.error.issues[0]
      return { ok: false, error: i ? `${i.path.join(' › ') || 'Data'}: ${i.message}` : 'Data tidak valid.' }
    }
    const supabase = await createClient()
    const { data: updated, error } = await supabase.from('website_settings').update({ value: parsed.data }).eq('key', EBOOKLET_SETTING_KEY).select('key')
    if (error) return { ok: false, error: error.message }
    if (!updated?.length) {
      const { error: insErr } = await supabase.from('website_settings').insert({ key: EBOOKLET_SETTING_KEY, group_name: 'ebooklet', label: 'E-Booklet', value: parsed.data, is_public: true })
      if (insErr) return { ok: false, error: insErr.message }
    }
    revalidatePath('/e-booklet')
    return { ok: true }
  } catch (e) { return { ok: false, error: e instanceof AuthError ? e.message : 'Gagal menyimpan.' } }
}
