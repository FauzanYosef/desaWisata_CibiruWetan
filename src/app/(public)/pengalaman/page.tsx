import { Suspense } from 'react'
import { Container } from '@/components/public/section'
import { PageHero } from '@/components/public/page-hero'
import { ContentCard } from '@/components/public/content-card'
import { FilterBar } from '@/components/public/filter-bar'
import { EmptyState } from '@/components/shared/states'
import { getCategories, listExperiences } from '@/lib/data/public'
import { buildMetadata } from '@/lib/seo'

export const metadata = buildMetadata({ title: 'Pengalaman Wisata', description: 'Wisata alam, edukasi, budaya, pertanian, aktivitas masyarakat, dan kuliner di Cibiru Wetan.', path: '/pengalaman' })

export default async function ExperiencesPage({ searchParams }: { searchParams: Promise<{ kategori?: string }> }) {
  const { kategori } = await searchParams
  const [items, categories] = await Promise.all([listExperiences({ category: kategori }), getCategories('experience')])
  return (
    <>
      <PageHero eyebrow="Pengalaman" title="Pengalaman Wisata Lokal" description="Lebih dari sekadar berkunjung: ikut serta dalam kegiatan bersama masyarakat." crumbs={[{ label: 'Beranda', href: '/' }, { label: 'Pengalaman Wisata' }]} />
      <Container className="py-16">
        <h2 className="sr-only">Daftar pengalaman wisata</h2>
        <Suspense><FilterBar categories={categories} showSearch={false} /></Suspense>
        {items.length === 0 ? <EmptyState title="Belum ada pengalaman" description="Konten untuk kategori ini belum tersedia." /> : (
          <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((e) => <ContentCard key={e.id} href={`/pengalaman/${e.slug}`} title={e.title} description={e.short_description} image={e.cover_image_url} imageAlt={e.cover_image_alt} eyebrow={e.categories?.name} isDemo={e.is_demo} meta={e.duration} />)}
          </div>
        )}
      </Container>
    </>
  )
}
