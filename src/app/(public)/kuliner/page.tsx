import { MapPin, Clock, Phone } from 'lucide-react'
import { Container } from '@/components/public/section'
import { PageHero } from '@/components/public/page-hero'
import { SmartImage } from '@/components/shared/smart-image'
import { EmptyState } from '@/components/shared/states'
import { Badge } from '@/components/ui/badge'
import { WhatsAppButton } from '@/components/public/whatsapp-button'
import { listCulinary } from '@/lib/data/public'
import { buildMetadata } from '@/lib/seo'
import { safeUrl } from '@/lib/utils'
import Link from 'next/link'

export const revalidate = 60
export const metadata = buildMetadata({ title: 'Kuliner Lokal', description: 'Makanan dan minuman khas serta tempat kuliner di Desa Wisata Cibiru Wetan.', path: '/kuliner' })
const KIND: Record<string, string> = { makanan_khas: 'Makanan khas', minuman_khas: 'Minuman khas', tempat_kuliner: 'Tempat kuliner' }

export default async function CulinaryPage({ searchParams }: { searchParams: Promise<{ jenis?: string }> }) {
  const { jenis } = await searchParams
  const items = await listCulinary({ kind: jenis && KIND[jenis] ? jenis : undefined })
  return (
    <>
      <PageHero eyebrow="Kuliner" title="Cita Rasa Cibiru Wetan" description="Makanan, minuman, dan tempat makan yang layak dicoba." crumbs={[{ label: 'Beranda', href: '/' }, { label: 'Kuliner' }]} />
      <Container className="py-16">
        <div className="mb-10 flex flex-wrap gap-2" role="group" aria-label="Filter jenis">
          {[['', 'Semua'], ...Object.entries(KIND)].map(([k, l]) => <Link key={k} href={k ? `/kuliner?jenis=${k}` : '/kuliner'} aria-current={(jenis ?? '') === k ? 'true' : undefined} className={`min-h-10 rounded-full px-4 py-2 text-sm font-semibold ${(jenis ?? '') === k ? 'bg-forest text-white' : 'bg-white text-forest hover:bg-forest-50'}`}>{l}</Link>)}
        </div>
        {items.length === 0 ? <EmptyState title="Belum ada data kuliner" /> : (
          <ul className="grid gap-8 md:grid-cols-2">
            {items.map((c) => {
              const maps = c.latitude != null ? `https://www.google.com/maps?q=${c.latitude},${c.longitude}` : null
              return (
                <li key={c.id} className="flex overflow-hidden rounded-[var(--radius-card)] bg-white shadow-soft">
                  <div className="relative hidden w-2/5 shrink-0 bg-sand sm:block"><SmartImage src={c.image_url} alt={c.name} fill sizes="25vw" className="object-cover" /></div>
                  <div className="flex flex-1 flex-col p-6">
                    <div className="flex flex-wrap gap-2"><Badge variant="sage">{KIND[c.kind]}</Badge>{c.is_demo && <Badge variant="demo">Demo</Badge>}</div>
                    <h2 className="mt-3 font-display text-2xl text-forest">{c.name}</h2>
                    <p className="mt-2 text-[15px] text-ink-soft">{c.description?.replace(/<[^>]+>/g, ' ')}</p>
                    <ul className="mt-4 space-y-1 text-sm text-ink-soft">
                      {c.address && <li className="flex gap-2"><MapPin className="mt-0.5 size-4 shrink-0 text-leaf" />{c.address}</li>}
                      {c.opening_hours && <li className="flex gap-2"><Clock className="mt-0.5 size-4 text-leaf" />{c.opening_hours}</li>}
                      {c.price_range && <li className="flex gap-2"><Phone className="hidden" />Kisaran harga: {c.price_range}</li>}
                    </ul>
                    <div className="mt-auto flex flex-wrap gap-2 pt-5">
                      <WhatsAppButton phone={c.contact_phone} label="WhatsApp" variant="outline" className="h-9 px-4 text-[13px]" />
                      {safeUrl(maps) && <a className="inline-flex h-9 items-center rounded-full bg-sand px-4 text-[13px] font-semibold text-forest hover:bg-sand-200" href={safeUrl(maps)!} target="_blank" rel="noopener noreferrer">Lihat lokasi</a>}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Container>
    </>
  )
}
