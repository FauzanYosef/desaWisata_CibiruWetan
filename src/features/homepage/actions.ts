'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { AuthError, assertPermission } from '@/lib/auth/session'
import { safeUrl } from '@/lib/utils'
import { facilityItemsSchema } from './facilities'

const nullableText = (max: number) => z.preprocess((v) => (v === '' ? null : v), z.string().trim().max(max).nullable())
const link = z.preprocess((v) => (v === '' ? null : v), z.string().trim().max(500).nullable().refine((v) => v === null || safeUrl(v) !== null, 'URL/tautan tidak valid'))

const sectionSchema = z.object({
  id: z.uuid(),
  sort_order: z.number().int(),
  is_visible: z.boolean(),
  eyebrow: nullableText(80), title: nullableText(160), subtitle: nullableText(200), description: nullableText(600),
  image_url: link, image_alt: nullableText(200),
  cta_label: nullableText(60), cta_url: link, secondary_cta_label: nullableText(60), secondary_cta_url: link,
  item_limit: z.preprocess((v) => (v === '' || v == null ? null : Number(v)), z.number().int().min(1).max(24).nullable()),
  featured_ids: z.array(z.uuid()).max(24),
  // opsi kecil per section; kunci lain yang sudah ada tetap dipertahankan
  settings: z.looseObject({ items: facilityItemsSchema.optional() }).optional(),
})

export async function saveHomepage(input: unknown): Promise<{ ok: boolean; error?: string }> {
  try {
    await assertPermission('homepage', 'update')
    const parsed = z.array(sectionSchema).max(40).safeParse(input)
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Data tidak valid.' }
    const supabase = await createClient()
    for (const { id, ...patch } of parsed.data) {
      const { error } = await supabase.from('page_sections').update(patch).eq('id', id)
      if (error) return { ok: false, error: error.message }
    }
    revalidatePath('/', 'layout')
    return { ok: true }
  } catch (e) { return { ok: false, error: e instanceof AuthError ? e.message : 'Gagal menyimpan.' } }
}
