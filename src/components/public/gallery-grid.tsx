'use client'
import { useCallback, useEffect, useState } from 'react'
import Image from 'next/image'
import { ChevronLeft, ChevronRight, Play, X } from 'lucide-react'
import * as D from '@radix-ui/react-dialog'
import { cn } from '@/lib/utils'

export interface GalleryItem { id: string; kind: 'photo' | 'video'; media_url: string; thumbnail_url?: string | null; caption?: string | null; alt_text?: string | null }

function youtubeId(url: string) {
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/)
  return m?.[1] ?? null
}
const thumb = (i: GalleryItem) => i.thumbnail_url || (i.kind === 'video' ? (youtubeId(i.media_url) ? `https://i.ytimg.com/vi/${youtubeId(i.media_url)}/hqdefault.jpg` : null) : i.media_url)

/**
 * Pola tinggi untuk varian masonry (gaya Pinterest): T = tinggi (4 baris), S = pendek (2 baris).
 * Urutan T,S,T,T,S,S pada 3 kolom menghasilkan kolom zig-zag (T-S, S-T, T-S) yang berakhir rata setiap 6 foto.
 */
const MASONRY_SPANS = ['row-span-4', 'row-span-2', 'row-span-4', 'row-span-4', 'row-span-2', 'row-span-2']

/** Grid galeri + lightbox dengan navigasi keyboard. `masonry`: susunan bertingkat ala Pinterest (dipakai di beranda). */
export function GalleryGrid({ items, variant = 'grid' }: { items: GalleryItem[]; variant?: 'grid' | 'masonry' }) {
  const masonry = variant === 'masonry'
  const [index, setIndex] = useState<number | null>(null)
  const close = () => setIndex(null)
  const move = useCallback((d: number) => setIndex((i) => (i === null ? i : (i + d + items.length) % items.length)), [items.length])

  useEffect(() => {
    if (index === null) return
    const h = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') move(1); if (e.key === 'ArrowLeft') move(-1) }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [index, move])

  const cur = index !== null ? items[index] : null
  const yt = cur?.kind === 'video' ? youtubeId(cur.media_url) : null

  return (
    <>
      {/* ≤ 6 item (mis. di beranda): maks. 3 kolom supaya baris selalu penuh; selebihnya 4 kolom. */}
      <ul className={cn('grid grid-cols-2 gap-3 sm:grid-cols-3',
        masonry ? 'grid-flow-dense auto-rows-[64px] sm:auto-rows-[84px] lg:auto-rows-[112px]' : items.length > 6 && 'lg:grid-cols-4')}>
        {items.map((it, i) => {
          const t = thumb(it)
          return (
            <li key={it.id} className={masonry ? MASONRY_SPANS[i % MASONRY_SPANS.length] : undefined}>
              <button type="button" onClick={() => setIndex(i)} className={cn('group relative block w-full overflow-hidden bg-sand', masonry ? 'h-full rounded-2xl' : 'rounded-xl')} aria-label={`Buka ${it.caption || it.alt_text || 'gambar'}`}>
                <div className={masonry ? 'relative h-full' : 'aspect-[4/3]'}>
                  {t && <Image src={t} alt={it.alt_text || it.caption || 'Foto galeri'} fill sizes={items.length > 6 && !masonry ? '(min-width:1024px) 25vw, (min-width:640px) 33vw, 50vw' : '(min-width:640px) 33vw, 50vw'} {...(i < 2 && !masonry ? { preload: true } : { loading: 'lazy' as const })} unoptimized={t.endsWith('.svg') || t.includes('ytimg.com')} className="object-cover transition-transform duration-500 group-hover:scale-105" />}
                </div>
                {it.kind === 'video' && <span className="absolute inset-0 flex items-center justify-center bg-ink/25"><span className="flex size-14 items-center justify-center rounded-full bg-white/90 text-forest"><Play className="ml-0.5 size-6 fill-current" /></span></span>}
              </button>
            </li>
          )
        })}
      </ul>

      <D.Root open={index !== null} onOpenChange={(o) => !o && close()}>
        <D.Portal>
          <D.Overlay className="fixed inset-0 z-[1000] bg-ink/90" />
          <D.Content className="fixed inset-0 z-[1001] flex flex-col items-center justify-center p-4 focus:outline-none sm:p-10" aria-describedby={undefined}>
            <D.Title className="sr-only">{cur?.caption || 'Galeri'}</D.Title>
            {cur && (
              <figure className="flex max-h-full w-full max-w-5xl flex-col items-center">
                {cur.kind === 'video' ? (
                  yt ? <iframe className="aspect-video w-full rounded-2xl" src={`https://www.youtube-nocookie.com/embed/${yt}`} title={cur.caption || 'Video'} allow="encrypted-media; picture-in-picture" allowFullScreen />
                     : <video className="max-h-[75vh] w-full rounded-2xl" src={cur.media_url} controls />
                ) : (
                  <div className="relative h-[70vh] w-full"><Image src={cur.media_url} alt={cur.alt_text || cur.caption || ''} fill sizes="100vw" unoptimized={cur.media_url.endsWith('.svg')} className="object-contain" /></div>
                )}
                {cur.caption && <figcaption className="mt-4 text-center text-white/85">{cur.caption}</figcaption>}
                <p className="mt-2 text-xs text-white/75">{(index ?? 0) + 1} / {items.length}</p>
              </figure>
            )}
            <D.Close className="absolute right-4 top-4 flex size-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20" aria-label="Tutup"><X /></D.Close>
            {items.length > 1 && <>
              <button onClick={() => move(-1)} className="absolute left-3 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20" aria-label="Sebelumnya"><ChevronLeft /></button>
              <button onClick={() => move(1)} className="absolute right-3 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20" aria-label="Berikutnya"><ChevronRight /></button>
            </>}
          </D.Content>
        </D.Portal>
      </D.Root>
    </>
  )
}
