import { Download } from 'lucide-react'
import { Container } from '@/components/public/section'
import { PageHero } from '@/components/public/page-hero'
import { Flipbook } from '@/components/public/flipbook'
import { EmptyState } from '@/components/shared/states'
import { Button } from '@/components/ui/button'
import { getEbooklet } from '@/lib/data/public'
import { buildMetadata } from '@/lib/seo'
import { safeUrl } from '@/lib/utils'

export const revalidate = 60
export const metadata = buildMetadata({ title: 'E-Booklet', description: 'E-Booklet Desa Wisata Edukasi Cibiru Wetan: paket wisata, fasilitas, dan informasi kunjungan.', path: '/e-booklet' })

export default async function EbookletPage() {
  const book = await getEbooklet()
  const download = safeUrl(book?.download_url)
  return (
    <>
      <PageHero eyebrow="E-Booklet" title={book?.title || 'E-Booklet'} description={book?.description || null} crumbs={[{ label: 'Beranda', href: '/' }, { label: 'E-Booklet' }]} />
      <Container className="py-14">
        {book && book.pages.length > 0 ? (
          <>
            <h2 className="sr-only">Baca E-Booklet</h2>
            <Flipbook pages={book.pages} title={book.title} />
            <p className="mt-6 text-center text-sm text-ink-soft">Klik tepi halaman atau gunakan tombol panah untuk membalik halaman.</p>
            {download && <div className="mt-6 flex justify-center"><Button asChild variant="outline"><a href={download} target="_blank" rel="noopener noreferrer"><Download />Unduh PDF</a></Button></div>}
          </>
        ) : <EmptyState title="E-Booklet belum tersedia" description="Halaman e-booklet belum diunggah." />}
      </Container>
    </>
  )
}
