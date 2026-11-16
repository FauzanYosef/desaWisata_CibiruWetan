import { Suspense } from 'react'
import { Container } from '@/components/public/section'
import { PageHero } from '@/components/public/page-hero'
import { ContentCard } from '@/components/public/content-card'
import { FilterBar } from '@/components/public/filter-bar'
import { EmptyState } from '@/components/shared/states'
import { getCategories, listUmkm } from '@/lib/data/public'
import { buildMetadata } from '@/lib/seo'

export const metadata = buildMetadata({ title: 'UMKM & Produk Lokal', description: 'Direktori UMKM dan produk lokal Desa Wisata Cibiru Wetan.', path: '/umkm' })

export default async function UmkmPage({ searchParams }: { searchParams: Promise<{ q?: string; kategori?: string }> }) {
  const sp = await searchParams
  const [items, categories] = await Promise.all([listUmkm({ q: sp.q, category: sp.kategori }), getCategories('umkm')])
  return (
    <>
      <PageHero eyebrow="UMKM" title="Produk & Usaha Warga" description="Kenali pelaku usaha lokal dan hubungi langsung melalui WhatsApp." crumbs={[{ label: 'Beranda', href: '/' }, { label: 'UMKM' }]} />
      <Container className="py-16">
        <h2 className="sr-only">Daftar UMKM</h2>
        <Suspense><FilterBar categories={categories} placeholder="Cari UMKM…" /></Suspense>
        {items.length === 0 ? <EmptyState title="UMKM tidak ditemukan" /> : (
          <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((u) => <ContentCard key={u.id} href={`/umkm/${u.slug}`} title={u.name} description={u.description} image={u.cover_image_url || u.logo_url} eyebrow={u.categories?.name} isDemo={u.is_demo} ratio="aspect-square" />)}
          </div>
        )}
      </Container>
    </>
  )
}
