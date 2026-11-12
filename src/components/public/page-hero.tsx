import { SmartImage } from '@/components/shared/smart-image'
import { Breadcrumbs, type Crumb } from './breadcrumbs'
import { Container } from './section'

export function PageHero({ eyebrow, title, description, image, crumbs }: { eyebrow?: string; title: string; description?: string | null; image?: string | null; crumbs?: Crumb[] }) {
  return (
    <header className="relative isolate overflow-hidden bg-forest pt-32 pb-16 text-white sm:pt-40 sm:pb-24">
      {image && <SmartImage src={image} alt="" fill priority sizes="100vw" className="-z-10 object-cover opacity-30" />}
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-forest via-forest/60 to-forest/30" />
      <Container>
        {crumbs && <Breadcrumbs items={crumbs} invert className="mb-6" />}
        {eyebrow && <p className="mb-3 text-xs font-bold uppercase tracking-[0.22em] text-sage">{eyebrow}</p>}
        <h1 className="max-w-3xl font-display text-5xl leading-[1.05] sm:text-6xl">{title}</h1>
        {description && <p className="mt-5 max-w-2xl text-lg leading-relaxed text-white/80">{description}</p>}
      </Container>
    </header>
  )
}
