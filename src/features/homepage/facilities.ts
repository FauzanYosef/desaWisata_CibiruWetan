import { z } from 'zod'

/**
 * Section "Fasilitas" di beranda. Item disimpan di page_sections.settings.items
 * dan diedit dari Homepage Builder. Ikon dipilih dari daftar tetap di bawah.
 */
export const FACILITY_ICONS = {
  bus: 'Transportasi (bus)',
  car: 'Kendaraan',
  guide: 'Pemandu / rombongan',
  camera: 'Dokumentasi',
  basket: 'Belanja / oleh-oleh',
  food: 'Makanan',
  coffee: 'Minuman',
  home: 'Penginapan',
  map: 'Lokasi',
  health: 'Kesehatan',
  shield: 'Keamanan',
  parking: 'Parkir',
  nature: 'Alam',
  wifi: 'Internet',
} as const
export type FacilityIcon = keyof typeof FACILITY_ICONS

export const facilityItemSchema = z.object({
  icon: z.enum(Object.keys(FACILITY_ICONS) as [FacilityIcon, ...FacilityIcon[]]),
  title: z.string().trim().min(1, 'Judul fasilitas wajib diisi.').max(60),
  description: z.string().trim().max(300).default(''),
})
export type FacilityItem = z.infer<typeof facilityItemSchema>

export const facilityItemsSchema = z.array(facilityItemSchema).max(12)

/** Ambil daftar item dari kolom settings; data rusak diabaikan. */
export function parseFacilityItems(settings: unknown): FacilityItem[] {
  const items = (settings as { items?: unknown } | null)?.items
  const parsed = facilityItemsSchema.safeParse(items ?? [])
  return parsed.success ? parsed.data : []
}
