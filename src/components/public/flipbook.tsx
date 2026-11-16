'use client'
import { useCallback, useEffect, useState } from 'react'
import Image from 'next/image'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { spreads as makeSpreads } from '@/features/ebooklet/schema'
import { cn } from '@/lib/utils'

const FLIP_MS = 650

/**
 * Flipbook dari gambar halaman. Desktop (lg): dua halaman berdampingan dengan animasi membalik
 * halaman (CSS 3D). Layar kecil: satu halaman. Navigasi: tombol, panah keyboard, atau klik tepi halaman.
 */
export function Flipbook({ pages, title }: { pages: string[]; title: string }) {
  const spreads = makeSpreads(pages.length)
  const [s, setS] = useState(0) // indeks spread (desktop)
  const [p, setP] = useState(0) // indeks halaman (HP)
  const [flip, setFlip] = useState<null | 'next' | 'prev'>(null)

  const canNext = s < spreads.length - 1
  const canPrev = s > 0
  const turn = useCallback((dir: 'next' | 'prev') => {
    if (flip || (dir === 'next' ? !canNext : !canPrev)) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setS((v) => v + (dir === 'next' ? 1 : -1)); return }
    setFlip(dir)
    window.setTimeout(() => { setS((v) => v + (dir === 'next' ? 1 : -1)); setFlip(null) }, FLIP_MS)
  }, [flip, canNext, canPrev])
  const step = useCallback((d: 1 | -1) => setP((v) => Math.min(pages.length - 1, Math.max(0, v + d))), [pages.length])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return
      if (e.key === 'ArrowRight') { turn('next'); step(1) }
      if (e.key === 'ArrowLeft') { turn('prev'); step(-1) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [turn, step])

  const [left, right] = spreads[s] ?? [null, null]
  const next = spreads[s + 1]
  const prev = spreads[s - 1]
  // Selama animasi: halaman di bawah lembar yang dibalik sudah menampilkan spread tujuan.
  const baseLeft = flip === 'prev' ? prev?.[0] ?? null : left
  const baseRight = flip === 'next' ? next?.[1] ?? null : right

  const label = left != null && right != null ? `Halaman ${left + 1}–${right + 1}` : `Halaman ${(right ?? left ?? 0) + 1}`

  return (
    <div>
      {/* Desktop: dua halaman */}
      <div className="hidden lg:block">
        <div className="mx-auto flex max-w-5xl items-center gap-4">
          <NavButton dir="prev" onClick={() => turn('prev')} disabled={!canPrev || !!flip} />
          <div className="relative flex-1 [perspective:2200px]">
            <div className="relative mx-auto grid aspect-[1414/1000] w-full grid-cols-2 drop-shadow-xl">
              <button type="button" aria-label="Halaman sebelumnya" onClick={() => turn('prev')} disabled={!canPrev} className="block size-full disabled:cursor-default"><Page pages={pages} title={title} i={baseLeft} side="left" /></button>
              <button type="button" aria-label="Halaman berikutnya" onClick={() => turn('next')} disabled={!canNext} className="block size-full disabled:cursor-default"><Page pages={pages} title={title} i={baseRight} side="right" priority={s === 0} /></button>
              {flip && (
                <div aria-hidden className={cn('absolute inset-y-0 w-1/2 [transform-style:preserve-3d]', flip === 'next' ? 'left-1/2 origin-left animate-[flip-next_650ms_ease-in-out_forwards]' : 'left-0 origin-right animate-[flip-prev_650ms_ease-in-out_forwards]')}>
                  <div className="absolute inset-0 [backface-visibility:hidden]"><Page pages={pages} title={title} i={flip === 'next' ? right : left} side={flip === 'next' ? 'right' : 'left'} /></div>
                  <div className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)]"><Page pages={pages} title={title} i={flip === 'next' ? next?.[0] ?? null : prev?.[1] ?? null} side={flip === 'next' ? 'left' : 'right'} /></div>
                </div>
              )}
            </div>
          </div>
          <NavButton dir="next" onClick={() => turn('next')} disabled={!canNext || !!flip} />
        </div>
        <p className="mt-5 text-center text-sm text-ink-soft" aria-live="polite">{label} dari {pages.length}</p>
      </div>

      {/* HP & tablet: satu halaman */}
      <div className="lg:hidden">
        <div className="relative mx-auto aspect-[707/1000] w-full max-w-md overflow-hidden rounded-md bg-white shadow-lift">
          <Image key={p} src={pages[p]} alt={`${title} — halaman ${p + 1}`} fill sizes="(min-width:768px) 448px, 100vw" className="animate-[fade-in_250ms_ease-out] object-contain" {...(p === 0 ? { preload: true } : {})} />
        </div>
        <div className="mt-4 flex items-center justify-center gap-4">
          <NavButton dir="prev" onClick={() => step(-1)} disabled={p === 0} />
          <p className="min-w-28 text-center text-sm text-ink-soft" aria-live="polite">Halaman {p + 1} dari {pages.length}</p>
          <NavButton dir="next" onClick={() => step(1)} disabled={p === pages.length - 1} />
        </div>
      </div>
    </div>
  )
}

function Page({ pages, title, i, side, priority }: { pages: string[]; title: string; i: number | null; side: 'left' | 'right'; priority?: boolean }) {
  if (i == null) return <div className="size-full" />
  return (
    <div className={cn('relative size-full overflow-hidden bg-white', side === 'left' ? 'rounded-l-md' : 'rounded-r-md')}>
      <Image src={pages[i]} alt={`${title} — halaman ${i + 1}`} fill sizes="(min-width:1024px) 520px, 100vw" className="object-contain" {...(priority ? { preload: true } : { loading: 'lazy' as const })} />
      <div className={cn('pointer-events-none absolute inset-y-0 w-10', side === 'left' ? 'right-0 bg-gradient-to-l' : 'left-0 bg-gradient-to-r', 'from-black/10 to-transparent')} />
    </div>
  )
}

function NavButton({ dir, onClick, disabled }: { dir: 'prev' | 'next'; onClick: () => void; disabled?: boolean }) {
  const Icon = dir === 'prev' ? ChevronLeft : ChevronRight
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={dir === 'prev' ? 'Halaman sebelumnya' : 'Halaman berikutnya'}
      className="flex size-12 shrink-0 items-center justify-center rounded-full bg-forest text-white shadow-soft transition hover:bg-forest-700 disabled:opacity-30">
      <Icon className="size-6" />
    </button>
  )
}
