import { Quote, Star } from 'lucide-react'
import { Container } from '@/components/public/section'
import { PageHero } from '@/components/public/page-hero'
import { Reveal } from '@/components/public/reveal'
import { SmartImage } from '@/components/shared/smart-image'
import { EmptyState } from '@/components/shared/states'
import { Badge } from '@/components/ui/badge'
import { listTestimonials } from '@/lib/data/public'
import { buildMetadata } from '@/lib/seo'

export const revalidate = 60
export const metadata = buildMetadata({ title: 'Testimoni Pengunjung', description: 'Kesan dan cerita pengunjung Desa Wisata Cibiru Wetan.', path: '/testimoni' })

export default async function TestimonialsPage() {
  const items = await listTestimonials()
  return (
    <>
      <PageHero eyebrow="Testimoni" title="Kata Pengunjung" description="Kesan dan cerita mereka yang pernah berkunjung ke Desa Wisata Cibiru Wetan."
        crumbs={[{ label: 'Beranda', href: '/' }, { label: 'Testimoni' }]} />
      <Container className="py-16">
        <h2 className="sr-only">Daftar testimoni</h2>
        {items.length === 0 ? <EmptyState title="Belum ada testimoni" /> : (
          <ul className="columns-1 gap-6 md:columns-2 lg:columns-3 [&>li]:mb-6">
            {items.map((t, i) => (
              <li key={t.id} className="break-inside-avoid">
                <Reveal delay={(i % 3) * 0.06}>
                  <figure className="flex flex-col rounded-[var(--radius-card)] bg-white p-7 shadow-soft">
                    <Quote className="size-8 text-sage" aria-hidden />
                    <blockquote className="mt-4 text-[17px] leading-relaxed text-ink">{t.quote}</blockquote>
                    <figcaption className="mt-6 flex items-center gap-3 border-t border-line pt-4">
                      {t.avatar_url && <SmartImage src={t.avatar_url} alt="" width={44} height={44} sizes="44px" className="size-11 shrink-0 rounded-full object-cover" />}
                      <span className="min-w-0 flex-1"><span className="block font-semibold text-forest">{t.name}</span>{t.origin && <span className="text-sm text-ink-soft">{t.origin}</span>}</span>
                      {t.rating && <span role="img" className="flex shrink-0 gap-0.5 text-amber-500" aria-label={`Rating ${t.rating} dari 5`}>{Array.from({ length: t.rating }).map((_, k) => <Star key={k} className="size-4 fill-current" />)}</span>}
                    </figcaption>
                    {t.is_demo && <Badge variant="demo" className="mt-3 self-start">Konten demo</Badge>}
                  </figure>
                </Reveal>
              </li>
            ))}
          </ul>
        )}
      </Container>
    </>
  )
}
