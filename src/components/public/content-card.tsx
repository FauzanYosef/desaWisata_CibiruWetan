import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { SmartImage } from '@/components/shared/smart-image'
import { Badge } from '@/components/ui/badge'
import { cn, truncate } from '@/lib/utils'

export interface CardData {
  href: string
  title: string
  description?: string | null
  image?: string | null
  imageAlt?: string | null
  eyebrow?: string | null
  meta?: string | null
  isDemo?: boolean
}

/** Kartu konten generik: dipakai destinasi, pengalaman, artikel, UMKM. */
export function ContentCard({ href, title, description, image, imageAlt, eyebrow, meta, isDemo, ratio = 'aspect-[4/3]', className, priority }: CardData & { ratio?: string; className?: string; priority?: boolean }) {
  return (
    <Link href={href} className={cn('group block focus-visible:outline-offset-4', className)}>
      <article>
        <div className={cn('relative overflow-hidden rounded-[var(--radius-card)] bg-sand', ratio)}>
          <SmartImage src={image} alt={imageAlt || title} fill priority={priority} sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
          {eyebrow && <Badge variant="sand" className="absolute left-3 top-3 bg-white/90 backdrop-blur">{eyebrow}</Badge>}
          {isDemo && <Badge variant="demo" className="absolute bottom-3 left-3">Konten demo</Badge>}
          <span className="absolute right-3 top-3 flex size-10 translate-y-1 items-center justify-center rounded-full bg-white text-forest opacity-0 shadow-soft transition-all group-hover:translate-y-0 group-hover:opacity-100"><ArrowUpRight className="size-4" /></span>
        </div>
        <div className="pt-4">
          {meta && <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-leaf">{meta}</p>}
          <h3 className="font-display text-2xl leading-snug text-forest transition-colors group-hover:text-leaf">{title}</h3>
          {description && <p className="mt-2 line-clamp-2 text-[15px] leading-relaxed text-ink-soft">{truncate(description, 140)}</p>}
        </div>
      </article>
    </Link>
  )
}
