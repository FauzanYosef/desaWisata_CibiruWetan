import { Suspense } from 'react'
import { Container } from '@/components/public/section'
import { PageHero } from '@/components/public/page-hero'
import { ContentCard } from '@/components/public/content-card'
import { FilterBar } from '@/components/public/filter-bar'
import { Pagination } from '@/components/public/pagination'
import { EmptyState } from '@/components/shared/states'
import { getCategories, getFeaturedArticle, listArticles } from '@/lib/data/public'
import { buildMetadata } from '@/lib/seo'
import { formatDate } from '@/lib/utils'

export const metadata = buildMetadata({ title: 'Berita & Artikel', description: 'Berita, cerita wisata, dan pengumuman terbaru dari Desa Wisata Cibiru Wetan.', path: '/berita' })

export default async function NewsPage({ searchParams }: { searchParams: Promise<{ q?: string; kategori?: string; page?: string }> }) {
  const sp = await searchParams
  const page = Math.max(1, Number(sp.page) || 1)
  const [{ items, total, perPage }, categories, featured] = await Promise.all([listArticles({ q: sp.q, category: sp.kategori, page }), getCategories('article'), page === 1 && !sp.q && !sp.kategori ? getFeaturedArticle() : Promise.resolve(null)])
  const rest = featured ? items.filter((a) => a.id !== featured.id) : items
  return (
    <>
      <PageHero eyebrow="Kabar" title="Berita & Cerita" description="Kabar terbaru kegiatan desa wisata, cerita pengunjung, dan pengumuman." crumbs={[{ label: 'Beranda', href: '/' }, { label: 'Berita' }]} />
      <Container className="py-16">
        <h2 className="sr-only">Daftar berita</h2>
        <Suspense><FilterBar categories={categories} placeholder="Cari artikel…" /></Suspense>
        {items.length === 0 ? <EmptyState title="Artikel tidak ditemukan" /> : (
          <>
            {featured && <div className="mb-14"><ContentCard href={`/berita/${featured.slug}`} title={featured.title} description={featured.excerpt} image={featured.cover_image_url} imageAlt={featured.cover_image_alt} eyebrow="Pilihan Redaksi" meta={formatDate(featured.published_at)} isDemo={featured.is_demo} ratio="aspect-[21/9]" priority /></div>}
            <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((a) => <ContentCard key={a.id} href={`/berita/${a.slug}`} title={a.title} description={a.excerpt} image={a.cover_image_url} imageAlt={a.cover_image_alt} eyebrow={a.categories?.name} meta={formatDate(a.published_at)} isDemo={a.is_demo} />)}
            </div>
            <Pagination page={page} total={total} perPage={perPage} basePath="/berita" params={{ q: sp.q, kategori: sp.kategori }} />
          </>
        )}
      </Container>
    </>
  )
}
