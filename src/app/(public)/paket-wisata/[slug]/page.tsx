import Link from 'next/link'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Calculator, Check, Clock, Users, X } from 'lucide-react'
import { Container } from '@/components/public/section'
import { PageHero } from '@/components/public/page-hero'
import { RichContent } from '@/components/shared/rich-content'
import { JsonLd } from '@/components/shared/json-ld'
import { Badge } from '@/components/ui/badge'
import { WhatsAppButton } from '@/components/public/whatsapp-button'
import { InquiryDialog } from '@/components/public/inquiry-dialog'
import { getPackage, getSettings, getSlugs } from '@/lib/data/public'
import { breadcrumbLd, buildMetadata } from '@/lib/seo'
import { formatRupiah, isPlaceholder } from '@/lib/utils'

export const revalidate = 60
type Props = { params: Promise<{ slug: string }> }
export async function generateStaticParams() { return (await getSlugs('tourism_packages')).map((s) => ({ slug: s.slug })) }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getPackage((await params).slug)
  return p ? buildMetadata({ title: p.seo_title || p.name, description: p.seo_description || p.short_description, image: p.og_image_url || p.cover_image_url, path: `/paket-wisata/${p.slug}` }) : {}
}

export default async function PackageDetail({ params }: Props) {
  const { slug } = await params
  const [p, settings] = await Promise.all([getPackage(slug), getSettings()])
  if (!p) notFound()
  const days = Object.entries(((p.package_itineraries ?? []) as { day_number: number }[]).reduce<Record<string, unknown[]>>((acc, i) => ((acc[i.day_number] ??= []).push(i), acc), {}))
  const phone = p.whatsapp_number || String(settings.contact_whatsapp || '')
  const template = String(settings.whatsapp_template || 'Halo, saya ingin bertanya tentang {item}.').replace('{item}', `paket "${p.name}"`)
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: 'Beranda', path: '/' }, { name: 'Paket Wisata', path: '/paket-wisata' }, { name: p.name, path: `/paket-wisata/${p.slug}` }])} />
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'TouristTrip', name: p.name, description: p.short_description, image: p.cover_image_url, offers: p.price > 0 ? { '@type': 'Offer', price: p.price, priceCurrency: 'IDR' } : undefined }} />
      <PageHero eyebrow="Paket Wisata" title={p.name} description={p.short_description} image={p.cover_image_url} crumbs={[{ label: 'Beranda', href: '/' }, { label: 'Paket Wisata', href: '/paket-wisata' }, { label: p.name }]} />
      <Container className="grid gap-12 py-16 lg:grid-cols-12">
        <article className="lg:col-span-7">
          {p.is_demo && <Badge variant="demo" className="mb-4">Konten demo</Badge>}
          <RichContent html={p.description} />
          {days.length > 0 && (
            <section className="mt-14">
              <h2 className="font-display text-3xl text-forest">Itinerary</h2>
              <div className="mt-6 space-y-8">
                {days.map(([day, rows]) => (
                  <div key={day}>
                    <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-leaf">Hari {day}</p>
                    <ol className="relative space-y-5 border-l-2 border-sage pl-7">
                      {(rows as { id: string; start_time?: string; title: string; description?: string }[]).map((r) => (
                        <li key={r.id} className="relative"><span className="absolute -left-[2.15rem] top-1.5 size-3 rounded-full bg-forest ring-4 ring-ivory" /><p className="text-sm font-semibold text-leaf">{r.start_time}</p><p className="font-semibold text-ink">{r.title}</p>{r.description && <p className="text-ink-soft">{r.description}</p>}</li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
            </section>
          )}
          <div className="mt-14 grid gap-8 sm:grid-cols-2">
            {p.facilities?.length > 0 && <div><h2 className="font-display text-2xl text-forest">Termasuk</h2><ul className="mt-4 space-y-2">{p.facilities.map((f: string) => <li key={f} className="flex gap-2"><Check className="mt-1 size-4 shrink-0 text-leaf" />{f}</li>)}</ul></div>}
            {p.exclusions?.length > 0 && <div><h2 className="font-display text-2xl text-forest">Tidak termasuk</h2><ul className="mt-4 space-y-2">{p.exclusions.map((f: string) => <li key={f} className="flex gap-2"><X className="mt-1 size-4 shrink-0 text-red-700" />{f}</li>)}</ul></div>}
          </div>
        </article>
        <aside className="lg:col-span-5">
          <div className="sticky top-28 space-y-5 rounded-[var(--radius-card)] bg-white p-7 shadow-soft">
            <div><p className="text-xs uppercase tracking-wider text-ink-soft">Harga</p><p className="font-display text-4xl text-forest">{p.price > 0 ? formatRupiah(p.price) : 'Hubungi pengelola'}</p>{p.price_note && <p className={isPlaceholder(p.price_note) ? 'text-sm text-amber-700' : 'text-sm text-ink-soft'}>{p.price_note}</p>}</div>
            <ul className="space-y-2 text-ink-soft">
              {p.duration && <li className="flex items-center gap-3"><Clock className="size-4 text-leaf" />{p.duration}</li>}
              {(p.min_participants || p.max_participants) && <li className="flex items-center gap-3"><Users className="size-4 text-leaf" />Peserta: {[p.min_participants, p.max_participants].filter(Boolean).join(' – ')} orang</li>}
            </ul>
            {p.booking_info && <p className="rounded-2xl bg-sand-200 p-4 text-sm">{p.booking_info}</p>}
            <div className="space-y-3">
              <WhatsAppButton phone={phone} message={template} label="Pesan via WhatsApp" className="w-full" />
              <InquiryDialog packageName={p.name} />
              <Link href="/estimasi-biaya" className="flex items-center justify-center gap-2 text-sm font-semibold text-leaf hover:underline"><Calculator className="size-4" />Hitung estimasi biaya rombongan</Link>
              {!phone && <p className="text-xs text-amber-700">Nomor WhatsApp belum diatur di Pengaturan Website.</p>}
            </div>
          </div>
        </aside>
      </Container>
    </>
  )
}
