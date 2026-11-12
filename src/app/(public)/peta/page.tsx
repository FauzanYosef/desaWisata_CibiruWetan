import { Container } from '@/components/public/section'
import { PageHero } from '@/components/public/page-hero'
import { TourismMap } from '@/components/public/map-loader'
import { getMapPoints, getSettings } from '@/lib/data/public'
import { buildMetadata } from '@/lib/seo'

export const revalidate = 60
export const metadata = buildMetadata({ title: 'Peta Wisata', description: 'Peta interaktif destinasi, UMKM, kuliner, homestay, dan fasilitas umum Cibiru Wetan.', path: '/peta' })

export default async function MapPage() {
  const [points, settings] = await Promise.all([getMapPoints(), getSettings()])
  const center: [number, number] = [Number(settings.map_center_lat) || -6.934, Number(settings.map_center_lng) || 107.733]
  return (
    <>
      <PageHero eyebrow="Peta" title="Peta Wisata Interaktif" description="Seluruh titik lokasi berasal dari basis data dan selalu mengikuti pembaruan pengelola." crumbs={[{ label: 'Beranda', href: '/' }, { label: 'Peta Wisata' }]} />
      <Container className="py-12"><TourismMap points={points} center={center} zoom={Number(settings.map_zoom) || 14} height="h-[70vh] min-h-[420px]" /></Container>
    </>
  )
}
