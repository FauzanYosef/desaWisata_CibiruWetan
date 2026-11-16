'use client'
import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { SmartImage } from '@/components/shared/smart-image'
import { cn, safeUrl } from '@/lib/utils'

export interface Partner { id: string; name: string; logo_url: string; url?: string | null }

function slide(el: HTMLElement | null, dir: -1 | 1) {
  if (!el) return
  const item = el.querySelector('li')
  const w = item ? item.getBoundingClientRect().width : el.clientWidth / 5
  const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4
  if (dir === 1 && atEnd) el.scrollTo({ left: 0, behavior: 'smooth' })
  else if (dir === -1 && el.scrollLeft <= 4) el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' })
  else el.scrollBy({ left: dir * w, behavior: 'smooth' })
}

/** Slider logo mitra: geser dengan tombol, sentuh, atau otomatis (berhenti saat disentuh/hover/fokus). */
export function PartnerSlider({ partners }: { partners: Partner[] }) {
  const track = useRef<HTMLUListElement>(null)
  const [paused, setPaused] = useState(false)

  const step = (dir: -1 | 1) => slide(track.current, dir)

  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = window.setInterval(() => slide(track.current, 1), 3000)
    return () => window.clearInterval(t)
  }, [paused])

  return (
    <div className="relative" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)} onBlurCapture={() => setPaused(false)} onTouchStart={() => setPaused(true)}>
      <ul ref={track} aria-label="Logo mitra" className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {partners.map((p) => {
          const href = safeUrl(p.url)
          const logo = <SmartImage src={p.logo_url} alt={p.name} width={160} height={160} sizes="160px" className="h-28 w-auto object-contain opacity-80 grayscale transition duration-300 group-hover:opacity-100 group-hover:grayscale-0 sm:h-32" />
          return (
            <li key={p.id} title={p.name} className="flex w-1/2 shrink-0 snap-start items-center justify-center px-4 py-2 sm:w-1/3 lg:w-1/5">
              {href ? <a href={href} target="_blank" rel="noopener noreferrer" className="group">{logo}</a> : <span className="group">{logo}</span>}
            </li>
          )
        })}
      </ul>
      {partners.length > 2 && <>
        <Arrow side="left" onClick={() => step(-1)} />
        <Arrow side="right" onClick={() => step(1)} />
      </>}
    </div>
  )
}

function Arrow({ side, onClick }: { side: 'left' | 'right'; onClick: () => void }) {
  const Icon = side === 'left' ? ChevronLeft : ChevronRight
  return (
    <button type="button" onClick={onClick} aria-label={side === 'left' ? 'Logo sebelumnya' : 'Logo berikutnya'}
      className={cn('absolute top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-forest/85 text-white shadow-soft transition hover:bg-forest', side === 'left' ? 'left-0 sm:-left-2' : 'right-0 sm:-right-2')}>
      <Icon className="size-5" />
    </button>
  )
}
