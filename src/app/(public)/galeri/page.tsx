import Link from 'next/link'
import { Container } from '@/components/public/section'
import { PageHero } from '@/components/public/page-hero'
import { GalleryGrid } from '@/components/public/gallery-grid'
import { EmptyState } from '@/components/shared/states'
import { getCategories, listGalleryItems } from '@/lib/data/public'
import { buildMetadata } from '@/lib/seo'
import { cn } from '@/lib/utils'

export const metadata = buildMetadata({ title: 'Galeri Foto & Video', description: 'Galeri foto dan video Desa Wisata Cibiru Wetan.', path: '/galeri' })

export default async function GalleryPage({ searchParams }: { searchParams: Promise<{ jenis?: string; kategori?: string }> }) {
  const sp = await searchParams
  const kind = sp.jenis === 'photo' || sp.jenis === 'video' ? sp.jenis : undefined
  const [items, categories] = await Promise.all([listGalleryItems({ kind, category: sp.kategori }), getCategories('gallery')])
  const href = (patch: Record<string, string | undefined>) => {
    const n = new URLSearchParams()
    const merged = { jenis: sp.jenis, kategori: sp.kategori, ...patch }
    for (const [k, v] of Object.entries(merged)) if (v) n.set(k, v)
    return `/galeri${n.size ? `?${n}` : ''}`
  }
  const pill = (active: boolean) => cn('min-h-10 rounded-full px-4 py-2 text-sm font-semibold', active ? 'bg-forest text-white' : 'bg-white text-forest hover:bg-forest-50')
  return (
    <>
      <PageHero eyebrow="Galeri" title="Potret Cibiru Wetan" crumbs={[{ label: 'Beranda', href: '/' }, { label: 'Galeri' }]} />
      <Container className="py-16">
        <div className="mb-10 flex flex-wrap items-center gap-x-8 gap-y-4">
          <div className="flex gap-2" role="group" aria-label="Jenis media">
            {[[undefined, 'Semua'], ['photo', 'Foto'], ['video', 'Video']].map(([k, l]) => <Link key={l} href={href({ jenis: k })} className={pill(sp.jenis === k || (!sp.jenis && !k))}>{l}</Link>)}
          </div>
          {categories.length > 0 && <div className="flex flex-wrap gap-2" role="group" aria-label="Kategori">
            <Link href={href({ kategori: undefined })} className={pill(!sp.kategori)}>Semua kategori</Link>
            {categories.map((c) => <Link key={c.slug} href={href({ kategori: c.slug })} className={pill(sp.kategori === c.slug)}>{c.name}</Link>)}
          </div>}
        </div>
        {items.length === 0 ? <EmptyState title="Belum ada media" /> : <GalleryGrid items={items.map((i) => ({ id: i.id, kind: i.kind, media_url: i.media_url, thumbnail_url: i.thumbnail_url, caption: i.caption, alt_text: i.alt_text }))} />}
      </Container>
    </>
  )
}
