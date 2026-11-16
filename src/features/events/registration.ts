import { z } from 'zod'

const optional = (max: number) => z.string().trim().max(max).optional().transform((v) => v || undefined)

/** Formulir pendaftaran event (dipakai di klien dan server action). */
export const registrationSchema = z.object({
  event_id: z.uuid(),
  name: z.string().trim().min(2, 'Nama minimal 2 huruf.').max(120),
  phone: z.string().trim().min(6, 'Nomor WhatsApp/telepon belum lengkap.').max(30).regex(/^[0-9+()\-\s]+$/, 'Nomor hanya boleh berisi angka.'),
  email: z.union([z.literal(''), z.email('Email tidak valid.').max(160)]).optional().transform((v) => v || undefined),
  origin: optional(160),
  participants: z.coerce.number().int('Isi angka bulat.').min(1, 'Minimal 1 orang.').max(500, 'Maksimal 500 orang.'),
  note: optional(1000),
  website: z.string().max(0).optional(), // honeypot
})
export type RegistrationInput = z.input<typeof registrationSchema>

/** Pesan untuk kode hasil public.register_for_event(). */
export const REGISTRATION_ERRORS: Record<string, string> = {
  closed: 'Pendaftaran untuk agenda ini sudah ditutup.',
  full: 'Kuota peserta tidak mencukupi untuk jumlah yang Anda daftarkan.',
  invalid: 'Periksa kembali isian Anda.',
  rate_limited: 'Terlalu banyak pendaftaran dari jaringan ini. Coba lagi beberapa menit lagi.',
}

/** Sisa kuota; null = tanpa batas. */
export function seatsLeft(quota: number | null | undefined, registered: number) {
  return quota == null ? null : Math.max(0, quota - registered)
}
