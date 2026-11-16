 
import Link from 'next/link'
import { ArrowDown, ArrowRight, Bus, Camera, Car, Coffee, HeartPulse, House, MapPin, MapPinned, Quote, ShieldCheck, ShoppingBasket, SquareParking, Star, Trees, Users, UtensilsCrossed, Wifi, type LucideIcon } from 'lucide-react'
import { SmartImage } from '@/components/shared/smart-image'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Container, Section, SectionHeading } from '@/components/public/section'
import { ContentCard } from '@/components/public/content-card'
import { PackageCard } from '@/components/public/package-card'
import { GalleryGrid } from '@/components/public/gallery-grid'
import { TourismMap } from '@/components/public/map-loader'
import { Reveal } from '@/components/public/reveal'
import { PartnerSlider, type Partner } from '@/components/public/partner-slider'
import { ParallaxLayer } from '@/components/public/parallax-image'
import { cn, formatDate, formatRupiah, safeUrl, truncate, whatsappLink } from '@/lib/utils'
import { getFeaturedByIds, getMapPoints, getPartners, getRegistrationCounts, getTestimonials, listEvents, listGalleryItems } from '@/lib/data/public'
import { EventRegistration } from '@/components/public/event-registration'
import { seatsLeft } from '@/features/events/registration'
import { getSectionDef } from '@/config/homepage'
import { parseFacilityItems, type FacilityIcon } from '@/features/homepage/facilities'
import type { SectionRow, Settings } from '@/types'

type P = { s: SectionRow; settings: Settings }
const limitOf = (s: SectionRow) => s.item_limit ?? getSectionDef(s.section_key)?.defaultLimit ?? 3
const ids = (s: SectionRow) => s.featured_ids ?? []
const CatCols = ', categories(name,slug)'

function CtaLink({ label, url, variant = 'default' }: { label?: string | null; url?: string | null; variant?: 'default' | 'outline' | 'light' | 'secondary' }) {
  const href = safeUrl(url)
  if (!label || !href) return null
  return <Button asChild size="lg" variant={variant}><Link href={href}>{label}<ArrowRight /></Link></Button>
}

// ---------------------------------------------------------------- Hero
export function Hero({ s }: P) {
  return (
    <section className="relative isolate flex min-h-[100svh] items-end overflow-hidden bg-forest text-white" aria-label="Hero">
      <ParallaxLayer className="absolute inset-0 -z-20">
        <SmartImage src={s.image_url} alt={s.image_alt} fill preload sizes="100vw" className="object-cover" />
      </ParallaxLayer>
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-forest-700/90 via-forest/35 to-forest-700/40" />
      <Container className="pb-24 pt-40 sm:pb-32">
        <div className="max-w-4xl animate-fade-up">
          {s.eyebrow && <p className="mb-5 inline-flex items-center gap-3 rounded-full bg-white/10 py-1.5 pl-2 pr-4 text-xs font-bold uppercase tracking-[0.22em] backdrop-blur"><span className="size-2 rounded-full bg-sage" />{s.eyebrow}</p>}
          <h1 className="font-display text-[clamp(3rem,9vw,7.5rem)] leading-[0.98] tracking-tight">{s.title}</h1>
          {s.description && <p className="mt-7 max-w-2xl text-lg leading-relaxed text-white/85 sm:text-xl">{s.description}</p>}
          <div className="mt-10 flex flex-wrap gap-3">
            <CtaLink label={s.cta_label} url={s.cta_url} variant="light" />
            {s.secondary_cta_label && safeUrl(s.secondary_cta_url) && (
              <Button asChild size="lg" variant="ghost" className="text-white hover:bg-white/15"><Link href={safeUrl(s.secondary_cta_url)!}>{s.secondary_cta_label}</Link></Button>
            )}
          </div>
        </div>
      </Container>
      <a href="#setelah-hero" aria-label="Gulir ke bawah" className="absolute bottom-7 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2 text-[11px] font-bold uppercase tracking-[0.25em] text-white/80">
        Gulir <span className="flex size-10 animate-bob items-center justify-center rounded-full border border-white/40"><ArrowDown className="size-4" /></span>
      </a>
    </section>
  )
}

// ---------------------------------------------------------------- About
export function About({ s }: P) {
  return (
    <Section id="setelah-hero">
      <div className="grid items-center gap-14 lg:grid-cols-12">
        <Reveal className="relative lg:col-span-6">
          <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] rounded-br-[6rem] bg-sand">
            <SmartImage src={s.image_url} alt={s.image_alt} fill sizes="(min-width:1024px) 50vw, 100vw" className="object-cover" />
          </div>
          <div className="absolute -bottom-6 -right-2 hidden w-44 rotate-3 rounded-2xl bg-sage p-5 text-forest shadow-lift sm:block">
            <p className="font-display text-xl leading-tight">Selamat datang di Cibiru Wetan</p>
          </div>
        </Reveal>
        <Reveal delay={0.1} className="lg:col-span-5 lg:col-start-8">
          {s.eyebrow && <p className="mb-3 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.22em] text-leaf"><span className="h-px w-8 bg-leaf" />{s.eyebrow}</p>}
          <h2 className="font-display text-4xl leading-[1.1] text-forest sm:text-6xl">{s.title}</h2>
          {s.description && <p className="mt-6 text-lg leading-relaxed text-ink-soft">{s.description}</p>}
          <div className="mt-8"><CtaLink label={s.cta_label} url={s.cta_url} variant="outline" /></div>
        </Reveal>
      </div>
    </Section>
  )
}

// ---------------------------------------------------------------- Destinasi
export async function Destinations({ s }: P) {
  const items = await getFeaturedByIds('destinations', '*' + CatCols, ids(s), limitOf(s))
  if (!items.length) return null
  return (
    <Section tone="white">
      <SectionHeading eyebrow={s.eyebrow} title={s.title ?? 'Destinasi'} description={s.description} href={s.cta_url} linkLabel={s.cta_label} />
      <div className="grid gap-6 md:grid-cols-12">
        {items.map((d, i) => (
          <Reveal key={d.id} delay={i * 0.08} className={i === 0 ? 'md:col-span-7 md:row-span-2' : 'md:col-span-5'}>
            <ContentCard href={`/destinasi/${d.slug}`} title={d.name} description={d.short_description} image={d.cover_image_url} imageAlt={d.cover_image_alt} eyebrow={d.categories?.name} isDemo={d.is_demo}
              ratio={i === 0 ? 'aspect-[4/3] md:aspect-[5/4]' : 'aspect-[16/10]'} priority={i === 0} />
          </Reveal>
        ))}
      </div>
    </Section>
  )
}

// ---------------------------------------------------------------- Pengalaman
export async function Experiences({ s }: P) {
  const items = await getFeaturedByIds('tourism_experiences', '*' + CatCols, ids(s), limitOf(s))
  if (!items.length) return null
  return (
    <Section>
      <SectionHeading eyebrow={s.eyebrow} title={s.title ?? 'Pengalaman'} description={s.description} href={s.cta_url} linkLabel={s.cta_label} />
      <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((e, i) => (
          <Reveal key={e.id} delay={i * 0.07} className={i % 2 === 1 ? 'lg:mt-12' : ''}>
            <ContentCard href={`/pengalaman/${e.slug}`} title={e.title} description={e.short_description} image={e.cover_image_url} imageAlt={e.cover_image_alt} eyebrow={e.categories?.name} isDemo={e.is_demo} ratio="aspect-[3/4]" />
          </Reveal>
        ))}
      </div>
    </Section>
  )
}

// ---------------------------------------------------------------- Paket
export async function Packages({ s }: P) {
  const items = await getFeaturedByIds('tourism_packages', '*', ids(s), limitOf(s))
  if (!items.length) return null
  return (
    <Section tone="sand">
      <SectionHeading eyebrow={s.eyebrow} title={s.title ?? 'Paket Wisata'} description={s.description} href={s.cta_url} linkLabel={s.cta_label} />
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {items.map((p, i) => <Reveal key={p.id} delay={i * 0.08}><PackageCard p={p} /></Reveal>)}
      </div>
    </Section>
  )
}

// ---------------------------------------------------------------- UMKM + Kuliner
export async function UmkmCulinary({ s }: P) {
  const [umkm, culinary] = await Promise.all([
    getFeaturedByIds('umkm', '*' + CatCols, ids(s), limitOf(s)),
    getFeaturedByIds('culinary_places', '*', [], 3),
  ])
  if (!umkm.length && !culinary.length) return null
  return (
    <Section tone="white">
      <SectionHeading eyebrow={s.eyebrow} title={s.title ?? 'UMKM & Kuliner'} description={s.description} />
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="grid grid-cols-2 gap-5 lg:col-span-8">
          {umkm.map((u, i) => (
            <Reveal key={u.id} delay={i * 0.06}>
              <ContentCard href={`/umkm/${u.slug}`} title={u.name} description={u.description} image={u.cover_image_url || u.logo_url} eyebrow={u.categories?.name} isDemo={u.is_demo} ratio="aspect-square" />
            </Reveal>
          ))}
        </div>
        <Reveal className="rounded-[var(--radius-card)] bg-sand-200 p-7 lg:col-span-4">
          <h3 className="font-display text-3xl text-forest">Kuliner Lokal</h3>
          <ul className="mt-5 divide-y divide-line">
            {culinary.map((c) => (
              <li key={c.id} className="py-4"><p className="text-xs font-bold uppercase tracking-wider text-leaf">{String(c.kind).replace('_', ' ')}</p><p className="font-semibold text-ink">{c.name}</p><p className="line-clamp-2 text-sm text-ink-soft">{truncate(c.description, 90)}</p></li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-3"><CtaLink label={s.cta_label} url={s.cta_url} variant="default" /><CtaLink label={s.secondary_cta_label} url={s.secondary_cta_url} variant="outline" /></div>
        </Reveal>
      </div>
    </Section>
  )
}

// ---------------------------------------------------------------- Homestay
export async function Homestay({ s }: P) {
  const items = await getFeaturedByIds('homestays', '*', ids(s), limitOf(s))
  if (!items.length) return null
  return (
    <Section>
      <SectionHeading eyebrow={s.eyebrow} title={s.title ?? 'Homestay'} description={s.description} href={s.cta_url} linkLabel={s.cta_label} />
      <div className="grid gap-6 md:grid-cols-3">
        {items.map((h, i) => (
          <Reveal key={h.id} delay={i * 0.07}>
            <ContentCard href="/homestay" title={h.name} description={h.description} image={h.cover_image_url} imageAlt={h.cover_image_alt} isDemo={h.is_demo}
              meta={[h.capacity ? `${h.capacity} orang` : null, h.price_per_night ? `${formatRupiah(h.price_per_night)}/malam` : null].filter(Boolean).join(' · ') || null} />
          </Reveal>
        ))}
      </div>
    </Section>
  )
}

// ---------------------------------------------------------------- Berita
export async function News({ s }: P) {
  const items = await getFeaturedByIds('articles', '*' + CatCols, ids(s), limitOf(s), 'published_at')
  if (!items.length) return null
  const [first, ...rest] = items
  return (
    <Section tone="white">
      <SectionHeading eyebrow={s.eyebrow} title={s.title ?? 'Berita'} description={s.description} href={s.cta_url} linkLabel={s.cta_label} />
      <div className="grid gap-8 lg:grid-cols-12">
        <Reveal className="lg:col-span-7">
          <ContentCard href={`/berita/${first.slug}`} title={first.title} description={first.excerpt} image={first.cover_image_url} imageAlt={first.cover_image_alt} eyebrow={first.categories?.name} meta={formatDate(first.published_at)} isDemo={first.is_demo} ratio="aspect-[16/10]" />
        </Reveal>
        <div className="space-y-6 lg:col-span-5">
          {rest.map((a, i) => (
            <Reveal key={a.id} delay={i * 0.08}>
              <Link href={`/berita/${a.slug}`} className="group flex gap-5">
                <div className="relative size-28 shrink-0 overflow-hidden rounded-2xl bg-sand sm:size-32"><SmartImage src={a.cover_image_url} alt="" fill sizes="128px" className="object-cover transition-transform duration-500 group-hover:scale-105" /></div>
                <div><p className="text-xs font-semibold uppercase tracking-wider text-leaf">{formatDate(a.published_at)}</p><h3 className="mt-1 font-display text-xl leading-snug text-forest group-hover:text-leaf">{a.title}</h3></div>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </Section>
  )
}

// ---------------------------------------------------------------- Galeri
export async function GallerySection({ s }: P) {
  const all = await listGalleryItems({ kind: 'photo' })
  const items = all.slice(0, limitOf(s)).map((i) => ({ id: i.id, kind: i.kind, media_url: i.media_url, thumbnail_url: i.thumbnail_url, caption: i.caption, alt_text: i.alt_text }))
  if (!items.length) return null
  return (
    <Section>
      <SectionHeading eyebrow={s.eyebrow} title={s.title ?? 'Galeri'} description={s.description} href={s.cta_url} linkLabel={s.cta_label} />
      <GalleryGrid items={items} variant="masonry" />
    </Section>
  )
}

// ---------------------------------------------------------------- Agenda
export async function EventsSection({ s }: P) {
  const now = new Date()
  const [all, counts] = await Promise.all([listEvents(), getRegistrationCounts()])
  const items = all.filter((e) => new Date(e.ends_at ?? e.starts_at) >= now).slice(0, limitOf(s))
  if (!items.length) return null
  return (
    <Section tone="sand">
      <SectionHeading eyebrow={s.eyebrow} title={s.title ?? 'Agenda Terdekat'} description={s.description} href={s.cta_url} linkLabel={s.cta_label} />
      <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {items.map((e, i) => {
          const left = seatsLeft(e.registration_quota, counts[e.id] ?? 0)
          return (
            <li key={e.id}>
              <Reveal delay={i * 0.08} className="flex h-full flex-col rounded-[var(--radius-card)] bg-white p-6 shadow-soft">
                <div className="flex items-start gap-4">
                  <span className="flex w-16 shrink-0 flex-col items-center rounded-2xl bg-forest py-2 text-white">
                    <span className="font-display text-3xl leading-none">{formatDate(e.starts_at, { day: 'numeric' })}</span>
                    <span className="mt-1 text-[11px] font-bold uppercase tracking-wider">{formatDate(e.starts_at, { month: 'short' })}</span>
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-display text-xl leading-snug text-forest"><Link href={`/agenda#agenda-${e.id}`} className="hover:underline">{e.title}</Link></h3>
                    <p className="mt-1 text-sm text-ink-soft">{formatDate(e.starts_at, { weekday: 'long', hour: '2-digit', minute: '2-digit' })}</p>
                    {e.location && <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-soft"><MapPin className="size-3.5 shrink-0" />{e.location}</p>}
                  </div>
                </div>
                {e.is_demo && <Badge variant="demo" className="mt-4 self-start">Konten demo</Badge>}
                {e.registration_enabled && (
                  <div className="mt-auto flex flex-wrap items-center gap-3 pt-5">
                    <EventRegistration eventId={e.id} title={e.title} dateLabel={formatDate(e.starts_at)} left={left} />
                    {left != null && <span className="text-sm text-ink-soft">{left > 0 ? `Sisa ${left} tempat` : 'Kuota penuh'}</span>}
                  </div>
                )}
              </Reveal>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}

// ---------------------------------------------------------------- Peta
export async function MapSection({ s, settings }: P) {
  const points = await getMapPoints()
  const center: [number, number] = [Number(settings.map_center_lat) || -6.934, Number(settings.map_center_lng) || 107.733]
  return (
    <Section tone="sand">
      <SectionHeading eyebrow={s.eyebrow} title={s.title ?? 'Peta'} description={s.description} href={s.cta_url} linkLabel={s.cta_label} />
      <Reveal><TourismMap points={points} center={center} zoom={Number(settings.map_zoom) || 14} height="h-[440px] sm:h-[540px]" /></Reveal>
    </Section>
  )
}

// ---------------------------------------------------------------- Fasilitas
const FACILITY_ICON: Record<FacilityIcon, LucideIcon> = {
  bus: Bus, car: Car, guide: Users, camera: Camera, basket: ShoppingBasket, food: UtensilsCrossed, coffee: Coffee,
  home: House, map: MapPinned, health: HeartPulse, shield: ShieldCheck, parking: SquareParking, nature: Trees, wifi: Wifi,
}

export function Facilities({ s }: P) {
  const items = parseFacilityItems(s.settings)
  if (!items.length) return null
  return (
    <Section tone="forest">
      <SectionHeading eyebrow={s.eyebrow} title={s.title ?? 'Fasilitas'} description={s.description} align="center" invert />
      <ul className={cn('grid gap-x-8 gap-y-12 sm:grid-cols-2', items.length >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3')}>
        {items.map((f, i) => {
          const Icon = FACILITY_ICON[f.icon]
          return (
            <li key={`${f.title}-${i}`}>
              <Reveal delay={i * 0.08} className="flex flex-col items-center text-center">
                <span className="flex size-24 items-center justify-center rounded-full bg-white text-leaf shadow-lift"><Icon className="size-10" aria-hidden /></span>
                <h3 className="mt-6 font-display text-2xl text-white">{f.title}</h3>
                {f.description && <p className="mt-3 max-w-xs leading-relaxed text-white/75">{f.description}</p>}
              </Reveal>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}

// ---------------------------------------------------------------- Testimoni
export async function Testimonials({ s }: P) {
  const items = (await getTestimonials(limitOf(s)))
  if (!items.length) return null
  return (
    <Section>
      <SectionHeading eyebrow={s.eyebrow} title={s.title ?? 'Testimoni'} description={s.description} align="center" />
      <div className="grid gap-6 md:grid-cols-3">
        {items.map((t, i) => (
          <Reveal key={t.id} delay={i * 0.08}>
            <figure className="flex h-full flex-col rounded-[var(--radius-card)] bg-white p-7 shadow-soft">
              <Quote className="size-8 text-sage" />
              <blockquote className="mt-4 flex-1 text-[17px] leading-relaxed text-ink">{t.quote}</blockquote>
              <figcaption className="mt-6 flex items-center justify-between border-t border-line pt-4">
                <span><span className="block font-semibold text-forest">{t.name}</span><span className="text-sm text-ink-soft">{t.origin}</span></span>
                {t.rating && <span role="img" className="flex gap-0.5 text-amber-500" aria-label={`Rating ${t.rating} dari 5`}>{Array.from({ length: t.rating }).map((_, k) => <Star key={k} className="size-4 fill-current" />)}</span>}
              </figcaption>
              {t.is_demo && <Badge variant="demo" className="mt-3 self-start">Konten demo</Badge>}
            </figure>
          </Reveal>
        ))}
      </div>
      {s.cta_label && safeUrl(s.cta_url) && <div className="mt-10 text-center"><CtaLink label={s.cta_label} url={s.cta_url} variant="outline" /></div>}
    </Section>
  )
}

// ---------------------------------------------------------------- Mitra
export async function Partners({ s }: P) {
  const partners = (await getPartners()) as unknown as Partner[]
  if (!partners.length) return null
  return (
    <Section tone="white">
      <SectionHeading eyebrow={s.eyebrow} title={s.title ?? 'Mitra & Kerja Sama'} description={s.description} align="center" />
      <Reveal><PartnerSlider partners={partners} /></Reveal>
    </Section>
  )
}

// ---------------------------------------------------------------- CTA
export function CtaSection({ s, settings }: P) {
  const wa = whatsappLink(String(settings.contact_whatsapp || ''), 'Halo, saya ingin merencanakan kunjungan ke Desa Wisata Cibiru Wetan.')
  return (
    <section className="relative isolate overflow-hidden bg-forest py-28 text-white sm:py-36">
      <SmartImage src={s.image_url} alt="" fill sizes="100vw" className="-z-20 object-cover opacity-45" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-forest-700/90 to-forest/40" />
      <Container>
        <Reveal className="max-w-2xl">
          {s.eyebrow && <p className="mb-4 text-xs font-bold uppercase tracking-[0.22em] text-sage">{s.eyebrow}</p>}
          <h2 className="font-display text-5xl leading-[1.05] sm:text-7xl">{s.title}</h2>
          {s.description && <p className="mt-6 text-lg text-white/80">{s.description}</p>}
          <div className="mt-9 flex flex-wrap gap-3">
            <CtaLink label={s.cta_label} url={s.cta_url} variant="light" />
            <CtaLink label={s.secondary_cta_label} url={s.secondary_cta_url} variant="secondary" />
            {wa && <Button asChild size="lg" variant="ghost" className="text-white hover:bg-white/15"><a href={wa} target="_blank" rel="noopener noreferrer"><Users />WhatsApp</a></Button>}
          </div>
          <p className="mt-6 flex items-center gap-2 text-sm text-white/75"><MapPin className="size-4" />Kunjungan terbaik dikoordinasikan lebih dulu dengan pengelola.</p>
        </Reveal>
      </Container>
    </section>
  )
}

export const SECTION_COMPONENTS: Record<string, (p: P) => React.ReactNode | Promise<React.ReactNode>> = {
  hero: Hero, about: About, destinations: Destinations, experiences: Experiences, packages: Packages, facilities: Facilities,
  umkm: UmkmCulinary, homestay: Homestay, news: News, events: EventsSection, gallery: GallerySection, map: MapSection, testimonials: Testimonials, partners: Partners, cta: CtaSection,
}
