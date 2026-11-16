import Link from 'next/link'
import { Clock, Users } from 'lucide-react'
import { SmartImage } from '@/components/shared/smart-image'
import { Badge } from '@/components/ui/badge'
import { formatRupiah, isPlaceholder } from '@/lib/utils'
import type { R } from '@/lib/data/public'

export function PackageCard({ p, preload }: { p: R; preload?: boolean }) {
  const price = formatRupiah(p.price)
  return (
    <Link href={`/paket-wisata/${p.slug}`} className="group flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] bg-white shadow-soft transition-shadow hover:shadow-lift">
      <div className="relative aspect-[16/10] overflow-hidden bg-sand">
        <SmartImage src={p.cover_image_url} alt={p.cover_image_alt || p.name} fill preload={preload} sizes="(min-width:1024px) 33vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
        {p.is_demo && <Badge variant="demo" className="absolute left-3 top-3">Konten demo</Badge>}
      </div>
      <div className="flex flex-1 flex-col p-6">
        <h3 className="font-display text-2xl text-forest">{p.name}</h3>
        <p className="mt-2 line-clamp-2 text-[15px] text-ink-soft">{p.short_description}</p>
        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-soft">
          {p.duration && <li className="flex items-center gap-1.5"><Clock className="size-4 text-leaf" />{p.duration}</li>}
          {(p.min_participants || p.max_participants) && <li className="flex items-center gap-1.5"><Users className="size-4 text-leaf" />{[p.min_participants, p.max_participants].filter(Boolean).join('–')} orang</li>}
        </ul>
        <div className="mt-auto border-t border-line pt-4 mt-6">
          <p className="text-xs uppercase tracking-wider text-ink-soft">Mulai dari</p>
          <p className="font-display text-2xl text-forest">{price && p.price > 0 ? price : 'Hubungi pengelola'}</p>
          {p.price_note && <p className={isPlaceholder(p.price_note) ? 'text-xs text-amber-700' : 'text-xs text-ink-soft'}>{p.price_note}</p>}
        </div>
      </div>
    </Link>
  )
}
