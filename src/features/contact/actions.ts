'use server'

import { createPublicClient } from '@/lib/supabase/public'
import { contactSchema } from '@/lib/validations/cms'

export type ContactResult = { ok: true } | { ok: false; error: string; fieldErrors?: Record<string, string> }

/**
 * Pesan pengunjung disimpan dengan klien anonim; RLS hanya mengizinkan INSERT (status 'new').
 * Honeypot "website" menahan bot sederhana. Untuk produksi trafik tinggi, tambahkan rate limit
 * (mis. Vercel WAF / Upstash) di depan endpoint ini.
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
  const { error } = await db.from('contact_messages').insert(data)
  if (error) {
    console.error('[contact]', error.message)
    return { ok: false, error: 'Pesan gagal dikirim. Silakan coba lagi atau hubungi via WhatsApp.' }
  }
  return { ok: true }
}
