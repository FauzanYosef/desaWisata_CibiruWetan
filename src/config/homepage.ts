/** Registri section homepage: dipakai renderer publik dan Homepage Builder di admin. */
export interface HomeSectionDef {
  key: string
  label: string
  /** tabel sumber konten unggulan (jika ada) */
  source?: { table: string; labelColumn: string; label: string }
  fields: ('eyebrow' | 'title' | 'description' | 'image' | 'cta' | 'cta2' | 'limit' | 'facilities')[]
  defaultLimit?: number
}

export const HOME_SECTIONS: HomeSectionDef[] = [
  { key: 'hero', label: 'Hero', fields: ['eyebrow', 'title', 'description', 'image', 'cta', 'cta2'] },
  { key: 'about', label: 'Tentang Desa (Pengantar)', fields: ['eyebrow', 'title', 'description', 'image', 'cta'] },
  { key: 'destinations', label: 'Destinasi Unggulan', source: { table: 'destinations', labelColumn: 'name', label: 'Destinasi' }, fields: ['eyebrow', 'title', 'description', 'cta', 'limit'], defaultLimit: 3 },
  { key: 'experiences', label: 'Pengalaman Lokal', source: { table: 'tourism_experiences', labelColumn: 'title', label: 'Pengalaman' }, fields: ['eyebrow', 'title', 'description', 'cta', 'limit'], defaultLimit: 4 },
  { key: 'packages', label: 'Paket Wisata', source: { table: 'tourism_packages', labelColumn: 'name', label: 'Paket' }, fields: ['eyebrow', 'title', 'description', 'cta', 'limit'], defaultLimit: 3 },
  { key: 'facilities', label: 'Fasilitas', fields: ['eyebrow', 'title', 'description', 'facilities'] },
  { key: 'culture', label: 'Budaya & Warisan', source: { table: 'tourism_experiences', labelColumn: 'title', label: 'Pengalaman budaya' }, fields: ['eyebrow', 'title', 'description', 'image', 'cta', 'limit'], defaultLimit: 3 },
  { key: 'umkm', label: 'UMKM & Kuliner', source: { table: 'umkm', labelColumn: 'name', label: 'UMKM' }, fields: ['eyebrow', 'title', 'description', 'cta', 'cta2', 'limit'], defaultLimit: 4 },
  { key: 'homestay', label: 'Homestay & Penginapan', source: { table: 'homestays', labelColumn: 'name', label: 'Homestay' }, fields: ['eyebrow', 'title', 'description', 'cta', 'limit'], defaultLimit: 3 },
  { key: 'news', label: 'Berita & Cerita', source: { table: 'articles', labelColumn: 'title', label: 'Artikel' }, fields: ['eyebrow', 'title', 'description', 'cta', 'limit'], defaultLimit: 3 },
  { key: 'gallery', label: 'Galeri Foto', fields: ['eyebrow', 'title', 'description', 'cta', 'limit'], defaultLimit: 6 },
  { key: 'map', label: 'Peta Wisata Interaktif', fields: ['eyebrow', 'title', 'description', 'cta'] },
  { key: 'testimonials', label: 'Testimoni', source: { table: 'testimonials', labelColumn: 'name', label: 'Testimoni' }, fields: ['eyebrow', 'title', 'description', 'limit'], defaultLimit: 3 },
  { key: 'partners', label: 'Mitra & Kerja Sama (slider logo)', fields: ['eyebrow', 'title', 'description'] },
  { key: 'cta', label: 'CTA Kunjungi Cibiru Wetan', fields: ['eyebrow', 'title', 'description', 'image', 'cta', 'cta2'] },
]
export const getSectionDef = (key: string) => HOME_SECTIONS.find((s) => s.key === key)
