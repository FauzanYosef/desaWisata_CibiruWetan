import { Container } from '@/components/public/section'
import { PageHero } from '@/components/public/page-hero'
import { ContentCard } from '@/components/public/content-card'
import { FilterBar } from '@/components/public/filter-bar'
import { Pagination } from '@/components/public/pagination'
import { EmptyState } from '@/components/shared/states'
import { getCategories, listDestinations } from '@/lib/data/public'
import { buildMetadata } from '@/lib/seo'
import { Suspense } from 'react'

export const metadata = buildMetadata({ title: 'Destinasi Wisata', description: 'Jelajahi destinasi wisata alam, edukasi, budaya, dan pertanian di Desa Wisata Cibiru Wetan.', path: '/destinasi' })

export default async function DestinationsPage({ searchParams }: { searchParams: Promise<{ q?: string; kategori?: string; page?: string }> }) {
  const sp = await searchParams
  const page = Math.max(1, Number(sp.page) || 1)
  const [{ items, total, perPage }, categories] = await Promise.all([listDestinations({ q: sp.q, category: sp.kategori, page }), getCategories('destination')])
  const featured = page === 1 && !sp.q && !sp.kategori ? items.find((d) => d.is_featured) : null
  const rest = featured ? items.filter((d) => d.id !== featured.id) : items
  return (
    <>
      <PageHero eyebrow="Destinasi" title="Tempat yang Layak Dikunjungi" description="Pilih destinasi sesuai minat Anda — dari alam terbuka hingga kegiatan edukasi dan budaya." crumbs={[{ label: 'Beranda', href: '/' }, { label: 'Destinasi' }]} />
      <Container className="py-16">
        <h2 className="sr-only">Daftar destinasi</h2>
        <Suspense><FilterBar categories={categories} placeholder="Cari destinasi…" /></Suspense>
        {items.length === 0 ? <EmptyState title="Destinasi tidak ditemukan" description="Coba kata kunci atau kategori lain." /> : (
          <>
            {featured && (
              <div className="mb-14 grid items-center gap-8 lg:grid-cols-12">
                <div className="lg:col-span-8"><ContentCard href={`/destinasi/${featured.slug}`} title={featured.name} image={featured.cover_image_url} imageAlt={featured.cover_image_alt} eyebrow="Unggulan" isDemo={featured.is_demo} ratio="aspect-[16/10]" priority /></div>
                <div className="lg:col-span-4">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-leaf">Destinasi unggulan</p>
                  <h2 className="mt-2 font-display text-4xl text-forest">{featured.name}</h2>
                  <p className="mt-4 text-ink-soft">{featured.short_description}</p>
                </div>
              </div>
            )}
            <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((d) => <ContentCard key={d.id} href={`/destinasi/${d.slug}`} title={d.name} description={d.short_description} image={d.cover_image_url} imageAlt={d.cover_image_alt} eyebrow={d.categories?.name} isDemo={d.is_demo} meta={d.ticket_price} />)}
            </div>
            <Pagination page={page} total={total} perPage={perPage} basePath="/destinasi" params={{ q: sp.q, kategori: sp.kategori }} />
          </>
        )}
      </Container>
    </>
  )
}
