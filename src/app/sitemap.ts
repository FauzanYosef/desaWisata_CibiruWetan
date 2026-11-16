import type { MetadataRoute } from 'next'
import { getSlugs } from '@/lib/data/public'
import { absoluteUrl } from '@/lib/seo'

export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const statics = ['/', '/tentang', '/destinasi', '/pengalaman', '/paket-wisata', '/umkm', '/kuliner', '/homestay', '/berita', '/galeri', '/testimoni', '/estimasi-biaya', '/peta', '/agenda', '/kontak']
  const dyn: [string, string][] = [['destinations', '/destinasi'], ['tourism_experiences', '/pengalaman'], ['tourism_packages', '/paket-wisata'], ['umkm', '/umkm'], ['articles', '/berita'], ['pages', '/halaman']]
  const lists = await Promise.all(dyn.map(async ([t, base]) => (await getSlugs(t)).map((r) => ({ url: absoluteUrl(`${base}/${r.slug}`), lastModified: r.updated_at ? new Date(r.updated_at) : undefined }))))
  return [...statics.map((p) => ({ url: absoluteUrl(p), changeFrequency: 'weekly' as const, priority: p === '/' ? 1 : 0.7 })), ...lists.flat()]
}
