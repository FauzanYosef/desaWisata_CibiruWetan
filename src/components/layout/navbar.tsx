'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Menu, X, Leaf } from 'lucide-react'
import { cn, safeUrl } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { SmartImage } from '@/components/shared/smart-image'
import type { NavItem } from '@/types'

export function Navbar({ items, siteName, logoUrl }: { items: NavItem[]; siteName: string; logoUrl?: string | null }) {
  const pathname = usePathname()
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const overHero = pathname === '/' && !scrolled && !open

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  const [prevPath, setPrevPath] = useState(pathname)
  if (prevPath !== pathname) { setPrevPath(pathname); setOpen(false) }
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [open])

  const links = items.filter((i) => !i.is_cta)
  const cta = items.find((i) => i.is_cta)
  const active = (url: string) => (url === '/' ? pathname === '/' : pathname === url || pathname.startsWith(url + '/'))

  return (
    <header className={cn('fixed inset-x-0 top-0 z-50 transition-all duration-300', overHero ? 'bg-transparent' : 'bg-ivory/90 shadow-[0_1px_0_var(--color-line)] backdrop-blur-lg')}>
      <a href="#konten" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2">Lewati ke konten</a>
      <nav aria-label="Navigasi utama" className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-10 xl:px-6">
        <Link href="/" className={cn('flex items-center gap-2.5 font-display text-xl', overHero ? 'text-white' : 'text-forest')} aria-label={`${siteName} — beranda`}>
          {logoUrl ? <SmartImage src={logoUrl} alt="" width={36} height={36} preload sizes="36px" className="size-9 rounded-full object-cover" /> : <span className={cn('flex size-9 items-center justify-center rounded-full', overHero ? 'bg-white/15 text-white' : 'bg-forest text-white')}><Leaf className="size-[18px]" /></span>}
          <span className="hidden leading-none sm:block">Cibiru Wetan<span className="block text-[10px] font-sans font-bold uppercase tracking-[0.25em] opacity-70">Desa Wisata</span></span>
        </Link>

        <ul className="hidden items-center gap-0.5 xl:flex">
          {links.map((l) => (
            <li key={l.id}>
              <Link href={safeUrl(l.url) ?? '#'} aria-current={active(l.url) ? 'page' : undefined}
                className={cn('relative whitespace-nowrap rounded-full px-2.5 py-2 text-[14px] font-medium transition-colors',
                  overHero ? 'text-white/90 hover:text-white' : 'text-ink hover:text-forest',
                  active(l.url) && (overHero ? 'text-white' : 'bg-forest-50 text-forest'))}>
                {l.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2">
          {cta && <Button asChild size="sm" variant={overHero ? 'light' : 'default'} className="hidden sm:inline-flex"><Link href={safeUrl(cta.url) ?? '/destinasi'}>{cta.label}</Link></Button>}
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="menu-mobile" aria-label={open ? 'Tutup menu' : 'Buka menu'}
            className={cn('flex size-11 items-center justify-center rounded-full xl:hidden', overHero ? 'text-white' : 'text-forest')}>
            {open ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>
      </nav>

      <div id="menu-mobile" hidden={!open} className="fixed inset-x-0 top-[72px] bottom-0 overflow-y-auto bg-ivory px-5 pb-10 pt-4 xl:hidden">
        <ul className="divide-y divide-line">
          {links.map((l) => (
            <li key={l.id}><Link href={safeUrl(l.url) ?? '#'} className={cn('flex min-h-14 items-center font-display text-2xl', active(l.url) ? 'text-leaf' : 'text-forest')}>{l.label}</Link></li>
          ))}
        </ul>
        {cta && <Button asChild size="lg" className="mt-8 w-full"><Link href={safeUrl(cta.url) ?? '/destinasi'}>{cta.label}</Link></Button>}
      </div>
    </header>
  )
}
