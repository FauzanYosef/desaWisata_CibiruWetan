'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { assertPermission } from '@/lib/auth/session'
import { supabaseStorage } from '@/lib/storage'

export interface MediaRow { id: string; url: string; filename: string; alt_text: string | null; mime_type: string; size_bytes: number; created_at: string; path: string }

export async function listMedia(page = 1, q = ''): Promise<{ items: MediaRow[]; total: number }> {
  await assertPermission('media', 'read')
  const supabase = await createClient()
  const per = 24
  let query = supabase.from('media').select('id,url,filename,alt_text,mime_type,size_bytes,created_at,path', { count: 'exact' }).is('deleted_at', null)
  if (q) query = query.ilike('filename', `%${q.replace(/[%_]/g, ' ')}%`)
  const { data, count } = await query.order('created_at', { ascending: false }).range((page - 1) * per, page * per - 1)
  return { items: (data as MediaRow[]) ?? [], total: count ?? 0 }
}

export async function updateMediaAlt(id: string, alt: string) {
  await assertPermission('media', 'update')
  const supabase = await createClient()
  const { error } = await supabase.from('media').update({ alt_text: alt.slice(0, 200) || null }).eq('id', id)
  if (error) return { ok: false as const, error: error.message }
  revalidatePath('/admin/media')
  return { ok: true as const }
}

export async function deleteMedia(id: string) {
  await assertPermission('media', 'delete')
  const supabase = await createClient()
  const { data } = await supabase.from('media').select('path').eq('id', id).maybeSingle()
  const { error } = await supabase.from('media').update({ deleted_at: new Date().toISOString() }).eq('id', id)
  if (error) return { ok: false as const, error: error.message }
  if (data?.path) await supabaseStorage(supabase).remove([data.path]).catch(() => undefined)
  revalidatePath('/admin/media')
  return { ok: true as const }
}
