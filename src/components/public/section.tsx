import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Reveal } from './reveal'

export const Container = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn('mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10', className)} {...p} />

export function Section({ tone = 'ivory', className, children, id }: { tone?: 'ivory' | 'sand' | 'forest' | 'white'; className?: string; children: React.ReactNode; id?: string }) {
  const tones = { ivory: 'bg-ivory', sand: 'bg-sand-200', forest: 'bg-forest text-white', white: 'bg-white' }
  return (
    <section id={id} className={cn('py-20 sm:py-28', tones[tone], className)}>
      <Container>{children}</Container>
    </section>
  )
}

export function SectionHeading({ eyebrow, title, description, href, linkLabel, align = 'left', invert }: {
  eyebrow?: string | null; title: string; description?: string | null; href?: string | null; linkLabel?: string | null; align?: 'left' | 'center'; invert?: boolean
}) {
  return (
    <Reveal className={cn('mb-12 flex flex-col gap-6 sm:mb-14 md:flex-row md:items-end md:justify-between', align === 'center' && 'items-center text-center md:flex-col md:items-center')}>
      <div className="max-w-2xl">
        {eyebrow && <p className={cn('mb-3 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.22em]', invert ? 'text-sage' : 'text-leaf', align === 'center' && 'justify-center')}><span className={cn('h-px w-8', invert ? 'bg-sage' : 'bg-leaf')} />{eyebrow}</p>}
        <h2 className={cn('font-display text-4xl leading-[1.1] sm:text-5xl', invert ? 'text-white' : 'text-forest')}>{title}</h2>
        {description && <p className={cn('mt-4 text-lg leading-relaxed', invert ? 'text-white/75' : 'text-ink-soft')}>{description}</p>}
      </div>
      {href && linkLabel && (
        <Link href={href} className={cn('group inline-flex shrink-0 items-center gap-2 text-sm font-semibold underline-offset-4 hover:underline', invert ? 'text-white' : 'text-forest')}>
          {linkLabel}
          <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </Link>
      )}
    </Reveal>
  )
}
