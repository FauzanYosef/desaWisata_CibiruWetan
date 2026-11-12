import { BedDouble, MapPin, Users } from 'lucide-react'
import { Container } from '@/components/public/section'
import { PageHero } from '@/components/public/page-hero'
import { SmartImage } from '@/components/shared/smart-image'
import { EmptyState } from '@/components/shared/states'
import { Badge } from '@/components/ui/badge'
import { WhatsAppButton } from '@/components/public/whatsapp-button'
import { listHomestays } from '@/lib/data/public'
import { buildMetadata } from '@/lib/seo'
import { formatRupiah, isPlaceholder, safeUrl } from '@/lib/utils'

export const revalidate = 60
export const metadata = buildMetadata({ title: 'Homestay & Penginapan', description: 'Homestay dan penginapan di Desa Wisata Cibiru Wetan.', path: '/homestay' })

export default async function HomestayPage() {
  const items = await listHomestays()
  return (
    <>
      <PageHero eyebrow="Menginap" title="Homestay & Penginapan" description="Menginap bersama warga untuk pengalaman yang lebih dekat." crumbs={[{ label: 'Beranda', href: '/' }, { label: 'Homestay' }]} />
      <Container className="py-16">
        {items.length === 0 ? <EmptyState icon={<BedDouble className="size-6" />} title="Belum ada penginapan" /> : (
          <ul className="grid gap-8 lg:grid-cols-2">
            {items.map((h) => (
              <li key={h.id} className="overflow-hidden rounded-[var(--radius-card)] bg-white shadow-soft">
                <div className="relative aspect-[16/9] bg-sand"><SmartImage src={h.cover_image_url} alt={h.cover_image_alt || h.name} fill sizes="(min-width:1024px) 50vw, 100vw" className="object-cover" />{h.is_demo && <Badge variant="demo" className="absolute left-3 top-3">Konten demo</Badge>}</div>
                <div className="p-7">
                  <h2 className="font-display text-3xl text-forest">{h.name}</h2>
                  <p className="mt-2 text-ink-soft">{h.description}</p>
                  <ul className="mt-4 flex flex-wrap gap-2">{h.facilities?.map((f: string) => <li key={f}><Badge variant="sage">{f}</Badge></li>)}</ul>
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
                    <div className="space-y-1 text-sm text-ink-soft">
                      {h.capacity && <p className="flex items-center gap-2"><Users className="size-4 text-leaf" />Kapasitas {h.capacity} orang</p>}
                      {h.address && <p className="flex items-center gap-2"><MapPin className="size-4 text-leaf" />{h.address}</p>}
                      {h.owner_name && <p>Pemilik: {h.owner_name}</p>}
                    </div>
                    <div className="text-right"><p className="font-display text-2xl text-forest">{h.price_per_night ? `${formatRupiah(h.price_per_night)}` : '—'}<span className="text-sm text-ink-soft">{h.price_per_night ? ' /malam' : ''}</span></p>{h.price_note && <p className={isPlaceholder(h.price_note) ? 'text-xs text-amber-700' : 'text-xs text-ink-soft'}>{h.price_note}</p>}</div>
                  </div>
                  <div className="mt-5 flex gap-2"><WhatsAppButton phone={h.owner_phone} message={`Halo, saya ingin menanyakan ${h.name}.`} label="Hubungi Pemilik" />{h.latitude != null && <a className="inline-flex h-11 items-center rounded-full bg-sand px-5 text-sm font-semibold text-forest" href={safeUrl(`https://www.google.com/maps?q=${h.latitude},${h.longitude}`)!} target="_blank" rel="noopener noreferrer">Lokasi</a>}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Container>
    </>
  )
}
