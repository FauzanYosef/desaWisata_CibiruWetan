'use server'

import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { createPublicClient } from '@/lib/supabase/public'
import { clientIp, rateLimitBucket } from '@/features/contact/rate-limit'
import { REGISTRATION_ERRORS, registrationSchema } from './registration'

export type RegistrationResult = { ok: true } | { ok: false; error: string; fieldErrors?: Record<string, string> }

/**
 * Pendaftaran pengunjung ke agenda. Validasi kuota, status, dan batas waktu dilakukan di database
 * (public.register_for_event, security definer); di sini: validasi isian, honeypot, dan rate limit per pengunjung.
 */
export async function registerForEvent(input: unknown): Promise<RegistrationResult> {
  const parsed = registrationSchema.safeParse(input)
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {}
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message
    return { ok: false, error: REGISTRATION_ERRORS.invalid, fieldErrors }
  }
  const d = parsed.data
  if (d.website) return { ok: true } // bot
  const db = createPublicClient()
  if (!db) return { ok: false, error: 'Layanan belum dikonfigurasi.' }

  const bucket = await rateLimitBucket('event', clientIp(await headers()))
  const { data: allowed, error: rlError } = await db.rpc('hit_rate_limit', { p_bucket: bucket, p_limit: 5, p_window_seconds: 600 })
  if (rlError) console.error('[event] rate limit tidak tersedia:', rlError.message)
  else if (allowed === false) return { ok: false, error: REGISTRATION_ERRORS.rate_limited }

  const { data, error } = await db.rpc('register_for_event', {
    p_event: d.event_id, p_name: d.name, p_phone: d.phone, p_email: d.email ?? null, p_origin: d.origin ?? null,
    p_participants: d.participants, p_note: d.note ?? null,
  })
  if (error) {
    console.error('[event]', error.message)
    return { ok: false, error: 'Pendaftaran gagal dikirim. Silakan coba lagi atau hubungi via WhatsApp.' }
  }
  if (data !== 'ok') return { ok: false, error: REGISTRATION_ERRORS[String(data)] ?? 'Pendaftaran gagal.' }
  revalidatePath('/agenda')
  revalidatePath('/')
  return { ok: true }
}
