export const siteConfig = {
  name: 'Desa Wisata Cibiru Wetan',
  shortName: 'Cibiru Wetan',
  description:
    'Website resmi Desa Wisata Cibiru Wetan: destinasi, pengalaman wisata, paket wisata, UMKM, kuliner, dan homestay.',
  url: (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, ''),
  locale: 'id_ID',
  defaultLocale: 'id' as const,
  // Struktur siap bilingual: tambahkan 'en' lalu pindahkan teks UI ke kamus per-locale.
  locales: ['id'] as const,
  revalidateSeconds: 60,
}
export type Locale = (typeof siteConfig.locales)[number]
