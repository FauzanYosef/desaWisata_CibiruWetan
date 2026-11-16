import { Container } from '@/components/public/section'
import { PageHero } from '@/components/public/page-hero'
import { CostEstimator } from '@/components/public/cost-estimator'
import { EmptyState } from '@/components/shared/states'
import { getEstimators, getSettings } from '@/lib/data/public'
import { buildMetadata } from '@/lib/seo'

export const revalidate = 60
export const metadata = buildMetadata({ title: 'Estimasi Biaya', description: 'Hitung estimasi biaya paket wisata edukasi dan live in (homestay / guesthouse) di Desa Wisata Cibiru Wetan, lalu kirim ke pengelola lewat WhatsApp.', path: '/estimasi-biaya' })

export default async function EstimatePage() {
  const [calculators, settings] = await Promise.all([getEstimators(), getSettings()])
  const phone = typeof settings.contact_whatsapp === 'string' ? settings.contact_whatsapp : null
  return (
    <>
      <PageHero eyebrow="Estimasi Biaya" title="Hitung Biaya Kunjungan" description="Pilih jenis paket, isi jumlah peserta, dan lihat estimasi per orang. Kirim hasilnya ke tim kami untuk konfirmasi jadwal." crumbs={[{ label: 'Beranda', href: '/' }, { label: 'Paket Wisata', href: '/paket-wisata' }, { label: 'Estimasi Biaya' }]} />
      <Container className="py-16 pb-28 lg:pb-16">
        {calculators.length === 0 ? <EmptyState title="Kalkulator belum tersedia" description="Tarif akan tampil di sini setelah diatur pengelola." />
          : <CostEstimator calculators={calculators} phone={phone} />}
      </Container>
    </>
  )
}
