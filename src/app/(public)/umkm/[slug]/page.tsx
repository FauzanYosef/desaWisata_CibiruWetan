import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Globe, MapPin } from 'lucide-react'
import { Facebook, Instagram } from '@/components/shared/social-icons'
import { Container } from '@/components/public/section'
import { PageHero } from '@/components/public/page-hero'
import { RichContent } from '@/components/shared/rich-content'
import { SmartImage } from '@/components/shared/smart-image'
import { JsonLd } from '@/components/shared/json-ld'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { WhatsAppButton } from '@/components/public/whatsapp-button'
import { getSlugs, getUmkm } from '@/lib/data/public'
import { breadcrumbLd, buildMetadata } from '@/lib/seo'
import { formatRupiah, safeUrl } from '@/lib/utils'

export const revalidate = 60
type Props = { params: Promise<{ slug: string }> }
export async function generateStaticParams() { return (await getSlugs('umkm')).map((s) => ({ slug: s.slug })) }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const u = await getUmkm((await params).slug)
  return u ? buildMetadata({ title: u.seo_title || u.name, description: u.seo_description || u.description, image: u.og_image_url || u.cover_image_url || u.logo_url, path: `/umkm/${u.slug}` }) : {}
}

export default async function UmkmDetail({ params }: Props) {
  const u = await getUmkm((await params).slug)
  if (!u) notFound()
  const links = [{ href: safeUrl(u.instagram), Icon: Instagram, label: 'Instagram' }, { href: safeUrl(u.facebook), Icon: Facebook, label: 'Facebook' }, { href: safeUrl(u.website), Icon: Globe, label: 'Website' }].filter((l) => l.href)
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: 'Beranda', path: '/' }, { name: 'UMKM', path: '/umkm' }, { name: u.name, path: `/umkm/${u.slug}` }])} />
      <PageHero eyebrow={u.categories?.name ?? 'UMKM'} title={u.name} image={u.cover_image_url} crumbs={[{ label: 'Beranda', href: '/' }, { label: 'UMKM', href: '/umkm' }, { label: u.name }]} />
      <Container className="grid gap-12 py-16 lg:grid-cols-12">
        <article className="lg:col-span-8">
          {u.is_demo && <Badge variant="demo" className="mb-4">Konten demo</Badge>}
          <RichContent html={u.description} />
          <h2 className="mt-14 font-display text-3xl text-forest">Produk</h2>
          {u.umkm_products?.length ? (
            <ul className="mt-6 grid gap-5 sm:grid-cols-2">
              {u.umkm_products.map((p: Record<string, string | number>) => (
                <li key={p.id} className="overflow-hidden rounded-[var(--radius-card)] bg-white shadow-soft">
                  <div className="relative aspect-[4/3] bg-sand"><SmartImage src={String(p.image_url ?? '')} alt={String(p.name)} fill sizes="(min-width:640px) 40vw, 100vw" className="object-cover" /></div>
                  <div className="p-5"><h3 className="font-display text-xl text-forest">{p.name}</h3><p className="mt-1 text-sm text-ink-soft">{p.description}</p><p className="mt-3 font-semibold text-leaf">{p.price ? formatRupiah(Number(p.price)) : p.price_note}</p></div>
                </li>
              ))}
            </ul>
          ) : <p className="mt-4 text-ink-soft">Produk belum ditambahkan.</p>}
        </article>
        <aside className="lg:col-span-4">
          <div className="sticky top-28 space-y-5 rounded-[var(--radius-card)] bg-white p-7 shadow-soft">
            {u.logo_url && <div className="relative size-20 overflow-hidden rounded-2xl bg-sand"><SmartImage src={u.logo_url} alt={`Logo ${u.name}`} fill sizes="80px" className="object-cover" /></div>}
            {u.owner_name && <p className="text-sm text-ink-soft">Pemilik: <span className="font-semibold text-ink">{u.owner_name}</span></p>}
            {u.address && <p className="flex gap-3"><MapPin className="mt-1 size-4 shrink-0 text-leaf" />{u.address}</p>}
            <WhatsAppButton phone={u.whatsapp} message={`Halo, saya melihat ${u.name} di website Desa Wisata Cibiru Wetan.`} label="Chat WhatsApp" className="w-full" />
            {links.length > 0 && <div className="flex flex-wrap gap-2">{links.map(({ href, Icon, label }) => <Button key={label} asChild variant="outline" size="sm"><a href={href!} target="_blank" rel="noopener noreferrer"><Icon />{label}</a></Button>)}</div>}
          </div>
        </aside>
      </Container>
    </>
  )
}
