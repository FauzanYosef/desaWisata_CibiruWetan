import Link from 'next/link'
import { Calculator } from 'lucide-react'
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
        <h2 className="sr-only">Daftar paket wisata</h2>
        {items.length === 0 ? <EmptyState title="Belum ada paket wisata" description="Paket akan tampil di sini setelah diterbitkan." /> : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{items.map((p, i) => <PackageCard key={p.id} p={p} preload={i === 0} />)}</div>
        )}
        <div className="mt-14 flex flex-col items-start justify-between gap-5 rounded-[var(--radius-card)] bg-forest p-8 text-white sm:flex-row sm:items-center sm:p-10">
          <div><h2 className="font-display text-3xl">Berapa biaya untuk rombongan Anda?</h2><p className="mt-2 text-white/80">Hitung estimasi paket edukasi atau live in sesuai jumlah peserta, lalu kirim ke tim kami.</p></div>
          <Link href="/estimasi-biaya" className="inline-flex h-13 shrink-0 items-center gap-2 rounded-full bg-white px-8 font-semibold text-forest hover:bg-sand-200"><Calculator className="size-4" />Hitung estimasi</Link>
        </div>
      </Container>
    </>
  )
}
