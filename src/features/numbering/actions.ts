'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { AuthError, assertPermission } from '@/lib/auth/session'
import { counterSchema, formatError, sequenceSchema } from './format'

type Res = { ok: boolean; error?: string }

export async function saveSequence(input: unknown): Promise<Res> {
  try {
    await assertPermission('numbering', 'update')
    const p = sequenceSchema.safeParse(input)
    if (!p.success) return { ok: false, error: formatError(String((input as { format?: unknown })?.format ?? '')) ?? 'Data tidak valid.' }
    const { key, ...patch } = p.data
    const supabase = await createClient()
    const { data, error } = await supabase.from('number_sequences').update(patch).eq('key', key).select('key')
    if (error) return { ok: false, error: 'Gagal menyimpan format.' }
    if (!data?.length) return { ok: false, error: 'Penomoran tidak ditemukan.' }
    revalidatePath('/admin/numbering')
    return { ok: true }
  } catch (e) { return { ok: false, error: e instanceof AuthError ? e.message : 'Gagal menyimpan.' } }
}

/** Mengatur nomor terakhir periode berjalan, mis. untuk melanjutkan nomor dari buku agenda manual. */
export async function setCounter(input: unknown): Promise<Res> {
  try {
    await assertPermission('numbering', 'update')
    const p = counterSchema.safeParse(input)
    if (!p.success) return { ok: false, error: 'Nomor tidak valid.' }
    const supabase = await createClient()
    const { error } = await supabase.rpc('set_number_counter', { p_key: p.data.key, p_last: p.data.last, p_code: p.data.code || null })
    if (error) return { ok: false, error: error.code === '42501' ? 'Anda tidak memiliki izin.' : 'Gagal mengatur nomor.' }
    revalidatePath('/admin/numbering')
    return { ok: true }
  } catch (e) { return { ok: false, error: e instanceof AuthError ? e.message : 'Gagal menyimpan.' } }
}
