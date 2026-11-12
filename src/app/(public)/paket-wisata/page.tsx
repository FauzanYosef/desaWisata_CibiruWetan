import { Container } from '@/components/public/section'
import { PageHero } from '@/components/public/page-hero'
import { PackageCard } from '@/components/public/package-card'
import { EmptyState } from '@/components/shared/states'
import { listPackages } from '@/lib/data/public'
import { buildMetadata } from '@/lib/seo'

export const revalidate = 60
export const metadata = buildMetadata({ title: 'Paket Wisata', description: 'Paket wisata Desa Wisata Cibiru Wetan lengkap dengan itinerary, fasilitas, dan informasi pemesanan.', path: '/paket-wisata' })

export default async function PackagesPage() {
  const items = await listPackages()
  return (
    <>
      <PageHero eyebrow="Paket Wisata" title="Pilih Paket Kunjungan Anda" description="Pemesanan melalui WhatsApp atau formulir inquiry — tanpa pembayaran daring pada tahap ini." crumbs={[{ label: 'Beranda', href: '/' }, { label: 'Paket Wisata' }]} />
      <Container className="py-16">
        {items.length === 0 ? <EmptyState title="Belum ada paket wisata" description="Paket akan tampil di sini setelah diterbitkan." /> : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{items.map((p) => <PackageCard key={p.id} p={p} />)}</div>
        )}
      </Container>
    </>
  )
}
