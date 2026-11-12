import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Clock, MapPin, Tag } from 'lucide-react'
import { Container } from '@/components/public/section'
import { PageHero } from '@/components/public/page-hero'
import { RichContent } from '@/components/shared/rich-content'
import { JsonLd } from '@/components/shared/json-ld'
import { Badge } from '@/components/ui/badge'
import { getExperience, getSettings, getSlugs } from '@/lib/data/public'
import { WhatsAppButton } from '@/components/public/whatsapp-button'
import { breadcrumbLd, buildMetadata } from '@/lib/seo'

export const revalidate = 60
type Props = { params: Promise<{ slug: string }> }
export async function generateStaticParams() { return (await getSlugs('tourism_experiences')).map((s) => ({ slug: s.slug })) }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const e = await getExperience((await params).slug)
  return e ? buildMetadata({ title: e.seo_title || e.title, description: e.seo_description || e.short_description, image: e.og_image_url || e.cover_image_url, path: `/pengalaman/${e.slug}` }) : {}
}

export default async function ExperienceDetail({ params }: Props) {
  const { slug } = await params
  const [e, settings] = await Promise.all([getExperience(slug), getSettings()])
  if (!e) notFound()
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: 'Beranda', path: '/' }, { name: 'Pengalaman', path: '/pengalaman' }, { name: e.title, path: `/pengalaman/${e.slug}` }])} />
      <PageHero eyebrow={e.categories?.name ?? 'Pengalaman'} title={e.title} description={e.short_description} image={e.cover_image_url} crumbs={[{ label: 'Beranda', href: '/' }, { label: 'Pengalaman Wisata', href: '/pengalaman' }, { label: e.title }]} />
      <Container className="grid gap-12 py-16 lg:grid-cols-12">
        <article className="lg:col-span-8">{e.is_demo && <Badge variant="demo" className="mb-4">Konten demo</Badge>}<RichContent html={e.description} /></article>
        <aside className="space-y-5 lg:col-span-4">
          <div className="space-y-4 rounded-[var(--radius-card)] bg-white p-7 shadow-soft">
            <h2 className="font-display text-2xl text-forest">Ringkasan</h2>
            {e.duration && <p className="flex items-center gap-3"><Clock className="size-4 text-leaf" />{e.duration}</p>}
            {e.price_info && <p className="flex items-center gap-3"><Tag className="size-4 text-leaf" />{e.price_info}</p>}
            {e.location_name && <p className="flex items-center gap-3"><MapPin className="size-4 text-leaf" />{e.location_name}</p>}
            {e.destinations && <p className="text-sm text-ink-soft">Lokasi destinasi: <Link className="font-semibold text-leaf underline" href={`/destinasi/${e.destinations.slug}`}>{e.destinations.name}</Link></p>}
            <WhatsAppButton phone={String(settings.contact_whatsapp || '')} message={`Halo, saya tertarik dengan pengalaman "${e.title}".`} label="Tanya / Daftar" className="w-full" />
          </div>
        </aside>
      </Container>
    </>
  )
}
