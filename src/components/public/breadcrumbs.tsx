import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface Crumb { label: string; href?: string }

export function Breadcrumbs({ items, invert, className }: { items: Crumb[]; invert?: boolean; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className={cn('flex flex-wrap items-center gap-1.5 text-sm', invert ? 'text-white/70' : 'text-ink-soft')}>
        {items.map((c, i) => (
          <li key={i} className="flex items-center gap-1.5">
            {c.href ? <Link href={c.href} className="hover:underline">{c.label}</Link> : <span aria-current="page" className={invert ? 'text-white' : 'text-ink'}>{c.label}</span>}
            {i < items.length - 1 && <ChevronRight className="size-3.5 opacity-60" />}
          </li>
        ))}
      </ol>
    </nav>
  )
}
