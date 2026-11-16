import { z } from 'zod'
import { safeUrl } from '@/lib/utils'

/** E-Booklet: halaman berupa gambar (urut), disimpan di website_settings.ebooklet; diedit dari Dashboard → E-Booklet. */
export const EBOOKLET_SETTING_KEY = 'ebooklet'

const url = z.string().trim().max(1000).refine((v) => safeUrl(v) !== null, 'URL tidak valid.')

export const ebookletSchema = z.object({
  title: z.string().trim().min(1, 'Judul wajib diisi.').max(120),
  description: z.string().trim().max(400).default(''),
  download_url: z.union([z.literal(''), url]).default(''),
  pages: z.array(url).max(120),
})
export type Ebooklet = z.infer<typeof ebookletSchema>

export function parseEbooklet(value: unknown): Ebooklet | null {
  const r = ebookletSchema.safeParse(value)
  return r.success ? r.data : null
}

/** Susunan dua halaman (desktop): sampul sendirian di kanan, lalu berpasangan. */
export function spreads(count: number): [number | null, number | null][] {
  if (count <= 0) return []
  const out: [number | null, number | null][] = [[null, 0]]
  for (let i = 1; i < count; i += 2) out.push([i, i + 1 < count ? i + 1 : null])
  return out
}
