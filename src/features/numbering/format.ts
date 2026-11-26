import { z } from 'zod'

/**
 * Format penomoran dokumen. Harus identik dengan public.render_document_number() dan
 * check constraint number_sequences.format di migrasi 0014 (diuji di tests/numbering.test.ts).
 */
export const NUMBER_TOKENS = [
  { token: '{NO}', label: 'Nomor urut (wajib)' },
  { token: '{TAHUN}', label: 'Tahun, mis. 2026' },
  { token: '{TH}', label: 'Tahun 2 digit, mis. 26' },
  { token: '{BULAN}', label: 'Bulan angka, mis. 11' },
  { token: '{ROMAWI}', label: 'Bulan Romawi, mis. XI' },
  { token: '{TGL}', label: 'Tanggal, mis. 26' },
  { token: '{KODE}', label: 'Kode tambahan, mis. kategori aset "A"' },
] as const

export const RESET_LABELS = { yearly: 'Setiap tahun', monthly: 'Setiap bulan', never: 'Tidak pernah' } as const
export type ResetPeriod = keyof typeof RESET_LABELS

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']
const TOKEN_RE = /\{(NO|TAHUN|TH|BULAN|ROMAWI|TGL|KODE)\}/g

export function formatError(format: string): string | null {
  if (format.length < 4 || format.length > 60) return 'Panjang format 4–60 karakter.'
  if (!format.includes('{NO}')) return 'Format wajib memuat {NO}.'
  if (!/^[A-Za-z0-9./_ -]*$/.test(format.replace(TOKEN_RE, ''))) return 'Hanya huruf, angka, spasi, dan tanda . / _ - di luar token. Periksa ejaan token.'
  return null
}

/** date: 'YYYY-MM-DD' (zona Asia/Jakarta). */
export function renderNumber(format: string, seq: number, padding: number, date: string, code?: string | null) {
  const [y, m, d] = date.split('-')
  const no = String(seq).padStart(padding, '0')
  const kode = (code ?? '').trim().toUpperCase()
  return format
    .replaceAll('{NO}', no)
    .replaceAll('{TAHUN}', y)
    .replaceAll('{TH}', y.slice(2))
    .replaceAll('{BULAN}', m)
    .replaceAll('{ROMAWI}', ROMAN[Number(m) - 1])
    .replaceAll('{TGL}', d)
    .replaceAll('{KODE}', kode)
}

/** Kunci periode counter, sama dengan public.number_scope(). */
export function numberScope(reset: ResetPeriod, date: string, code?: string | null) {
  const period = reset === 'yearly' ? date.slice(0, 4) : reset === 'monthly' ? date.slice(0, 7) : '-'
  return `${period}|${(code ?? '').trim().toUpperCase()}`
}

export const sequenceSchema = z.object({
  key: z.string().regex(/^[a-z_]+$/),
  label: z.string().trim().min(2).max(80),
  format: z.string().trim().refine((f) => formatError(f) === null, { message: 'Format tidak valid.' }),
  padding: z.coerce.number().int().min(1).max(8),
  reset_period: z.enum(['yearly', 'monthly', 'never']),
})

export const counterSchema = z.object({
  key: z.string().regex(/^[a-z_]+$/),
  last: z.coerce.number().int().min(0).max(99_999_999),
  code: z.string().trim().max(10).regex(/^[A-Za-z0-9]*$/).optional(),
})
