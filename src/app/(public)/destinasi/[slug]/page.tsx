import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Accessibility, Clock, ExternalLink, MapPin, Phone, Ticket } from 'lucide-react'
import { Container } from '@/components/public/section'
import { PageHero } from '@/components/public/page-hero'
import { GalleryGrid } from '@/components/public/gallery-grid'
import { WhatsAppButton } from '@/components/public/whatsapp-button'
import { RichContent } from '@/components/shared/rich-content'
import { JsonLd } from '@/components/shared/json-ld'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { TourismMap } from '@/components/public/map-loader'
import { getDestination, getSlugs } from '@/lib/data/public'
import { attractionLd, breadcrumbLd, buildMetadata } from '@/lib/seo'
import { safeUrl } from '@/lib/utils'

export const revalidate = 60
type Props = { params: Promise<{ slug: string }> }

export async function generateStaticParams() {
  return (await getSlugs('destinations')).map((s) => ({ slug: s.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await getDestination((await params).slug)
  if (!d) return {}
  return buildMetadata({ title: d.seo_title || d.name, description: d.seo_description || d.short_description, image: d.og_image_url || d.cover_image_url, path: `/destinasi/${d.slug}` })
}

const Info = ({ icon: Icon, label, children }: { icon: typeof Clock; label: string; children: React.ReactNode }) => (
  <div className="flex gap-4"><span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-forest-50 text-forest"><Icon className="size-4" /></span><div><dt className="text-xs font-bold uppercase tracking-wider text-ink-soft">{label}</dt><dd className="mt-0.5 text-ink">{children}</dd></div></div>
)

export default async function DestinationDetail({ params }: Props) {
  const { slug } = await params
  const d = await getDestination(slug)
  if (!d) notFound()
  const gallery = (d.destination_images ?? []).map((i: Record<string, string>) => ({ id: i.id, kind: 'photo' as const, media_url: i.image_url, caption: i.caption, alt_text: i.alt_text }))
  const hasCoords = d.latitude != null && d.longitude != null
  const maps = safeUrl(d.google_maps_url) ?? (hasCoords ? `https://www.google.com/maps?q=${d.latitude},${d.longitude}` : null)
  return (
    <>
      <JsonLd data={attractionLd(d)} />
      <JsonLd data={breadcrumbLd([{ name: 'Beranda', path: '/' }, { name: 'Destinasi', path: '/destinasi' }, { name: d.name, path: `/destinasi/${d.slug}` }])} />
      <PageHero eyebrow={d.categories?.name ?? 'Destinasi'} title={d.name} description={d.short_description} image={d.cover_image_url} crumbs={[{ label: 'Beranda', href: '/' }, { label: 'Destinasi', href: '/destinasi' }, { label: d.name }]} />
      <Container className="grid gap-14 py-16 lg:grid-cols-12">
        <article className="lg:col-span-7">
          {d.is_demo && <Badge variant="demo" className="mb-4">Konten demo — ganti dari dashboard</Badge>}
          <RichContent html={d.description} />
          {d.facilities?.length > 0 && <><h2 className="mt-12 font-display text-3xl text-forest">Fasilitas</h2><ul className="mt-4 flex flex-wrap gap-2">{d.facilities.map((f: string) => <li key={f}><Badge variant="sage" className="px-3 py-1 text-sm">{f}</Badge></li>)}</ul></>}
          {d.activities?.length > 0 && <><h2 className="mt-10 font-display text-3xl text-forest">Aktivitas</h2><ul className="mt-4 flex flex-wrap gap-2">{d.activities.map((f: string) => <li key={f}><Badge variant="sand" className="px-3 py-1 text-sm">{f}</Badge></li>)}</ul></>}
          {gallery.length > 0 && <><h2 className="mb-6 mt-14 font-display text-3xl text-forest">Galeri</h2><GalleryGrid items={gallery} /></>}
        </article>
        <aside className="lg:col-span-5">
          <div className="sticky top-28 space-y-6 rounded-[var(--radius-card)] bg-white p-7 shadow-soft">
            <h2 className="font-display text-2xl text-forest">Informasi Kunjungan</h2>
            <dl className="space-y-5">
              {d.address && <Info icon={MapPin} label="Lokasi">{d.address}</Info>}
              {d.opening_hours && <Info icon={Clock} label="Jam operasional">{d.opening_hours}</Info>}
              {d.ticket_price && <Info icon={Ticket} label="Harga tiket">{d.ticket_price}</Info>}
              {d.accessibility && <Info icon={Accessibility} label="Aksesibilitas">{d.accessibility}</Info>}
              {(d.contact_name || d.contact_phone) && <Info icon={Phone} label="Pengelola">{[d.contact_name, d.contact_phone].filter(Boolean).join(' · ')}</Info>}
            </dl>
            <div className="flex flex-col gap-3">
              <WhatsAppButton phone={d.contact_phone} message={`Halo, saya ingin bertanya tentang ${d.name}.`} label="Tanya Pengelola" />
              {maps && <Button asChild variant="outline" size="lg"><a href={maps} target="_blank" rel="noopener noreferrer"><ExternalLink />Buka di Google Maps</a></Button>}
            </div>
            {hasCoords && <TourismMap points={[{ id: d.id, kind: 'destinasi', name: d.name, slug: d.slug, description: null, image_url: null, address: d.address, latitude: Number(d.latitude), longitude: Number(d.longitude) }]} center={[Number(d.latitude), Number(d.longitude)]} zoom={15} height="h-64" />}
          </div>
        </aside>
      </Container>
    </>
  )
}
