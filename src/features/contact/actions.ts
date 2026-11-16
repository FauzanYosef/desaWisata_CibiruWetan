'use server'

import { headers } from 'next/headers'
import { createPublicClient } from '@/lib/supabase/public'
import { contactSchema } from '@/lib/validations/cms'
import { clientIp, rateLimitBucket } from './rate-limit'

export type ContactResult = { ok: true } | { ok: false; error: string; fieldErrors?: Record<string, string> }

const LIMIT = 5 // pesan
const WINDOW_SECONDS = 600 // per 10 menit per pengunjung
const TOO_MANY = 'Terlalu banyak pesan dikirim. Silakan coba lagi beberapa menit lagi atau hubungi via WhatsApp.'

/**
 * Pesan pengunjung disimpan dengan klien anonim; RLS hanya mengizinkan INSERT (status 'new').
 * Perlindungan spam: honeypot "website", rate limit per pengunjung (hash IP) lewat
 * public.hit_rate_limit(), dan trigger database yang membatasi per IP pemanggil API (migrasi 0005).
 */
export async function submitContactMessage(input: unknown): Promise<ContactResult> {
  const parsed = contactSchema.safeParse(input)
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {}
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message
    return { ok: false, error: 'Periksa kembali isian Anda.', fieldErrors }
  }
  const { website, ...data } = parsed.data
  if (website) return { ok: true } // bot: pura-pura sukses
  const db = createPublicClient()
  if (!db) return { ok: false, error: 'Layanan belum dikonfigurasi.' }

  const bucket = await rateLimitBucket('contact', clientIp(await headers()))
  const { data: allowed, error: rlError } = await db.rpc('hit_rate_limit', { p_bucket: bucket, p_limit: LIMIT, p_window_seconds: WINDOW_SECONDS })
  if (rlError) console.error('[contact] rate limit tidak tersedia:', rlError.message) // gagal terbuka: jangan blokir pengunjung
  else if (allowed === false) return { ok: false, error: TOO_MANY }

  const { error } = await db.from('contact_messages').insert(data)
  if (error) {
    if (error.code === 'P0001') return { ok: false, error: TOO_MANY }
    console.error('[contact]', error.message)
    return { ok: false, error: 'Pesan gagal dikirim. Silakan coba lagi atau hubungi via WhatsApp.' }
  }
  return { ok: true }
}
