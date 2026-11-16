'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Menu, X, Leaf } from 'lucide-react'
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

  // item dengan parent_id tampil sebagai submenu (dropdown) dari induknya
  const visible = items.filter((i) => !i.is_cta)
  const childrenOf = (id: string) => visible.filter((c) => c.parent_id === id)
  const links = visible.filter((i) => !i.parent_id || !visible.some((p) => p.id === i.parent_id))
  const cta = items.find((i) => i.is_cta)
  const active = (url: string) => (url === '/' ? pathname === '/' : pathname === url || pathname.startsWith(url + '/'))
  const linkClass = (on: boolean) => cn('relative inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-2 text-[14px] font-medium transition-colors',
    overHero ? 'text-white/90 hover:text-white' : 'text-ink hover:text-forest',
    on && (overHero ? 'text-white' : 'bg-forest-50 text-forest'))

  return (
    // Saat menu HP terbuka: latar solid tanpa backdrop-blur — blur membuat panel `fixed` di dalam header
    // hanya setinggi header sehingga tertimpa konten halaman.
    <header className={cn('fixed inset-x-0 top-0 z-50 transition-colors duration-300',
      open ? 'bg-ivory shadow-[0_1px_0_var(--color-line)]' : overHero ? 'bg-transparent' : 'bg-ivory/90 shadow-[0_1px_0_var(--color-line)] backdrop-blur-lg')}>
      <a href="#konten" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2">Lewati ke konten</a>
      <nav aria-label="Navigasi utama" className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-8 xl:px-10">
        <Link href="/" className={cn('flex items-center gap-2.5 font-display text-xl', overHero ? 'text-white' : 'text-forest')} aria-label={`${siteName} — beranda`}>
          {logoUrl ? <SmartImage src={logoUrl} alt="" width={36} height={36} preload sizes="36px" className="size-9 rounded-full object-cover" /> : <span className={cn('flex size-9 items-center justify-center rounded-full', overHero ? 'bg-white/15 text-white' : 'bg-forest text-white')}><Leaf className="size-[18px]" /></span>}
          <span className="hidden leading-none sm:block">Cibiru Wetan<span className="block text-[10px] font-sans font-bold uppercase tracking-[0.25em] opacity-70">Desa Wisata</span></span>
        </Link>

        <ul className="hidden items-center gap-0.5 lg:flex">
          {links.map((l) => {
            const sub = childrenOf(l.id)
            if (sub.length) return <li key={l.id}><Dropdown label={l.label} items={sub} active={active} triggerClass={linkClass(sub.some((c) => active(c.url)))} /></li>
            return (
              <li key={l.id}>
                <Link href={safeUrl(l.url) ?? '#'} aria-current={active(l.url) ? 'page' : undefined} className={linkClass(active(l.url))}>{l.label}</Link>
              </li>
            )
          })}
        </ul>

        <div className="flex items-center gap-2">
          {cta && <Button asChild size="sm" variant={overHero ? 'light' : 'default'} className="hidden sm:inline-flex"><Link href={safeUrl(cta.url) ?? '/destinasi'}>{cta.label}</Link></Button>}
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="menu-mobile" aria-label={open ? 'Tutup menu' : 'Buka menu'}
            className={cn('flex size-11 items-center justify-center rounded-full lg:hidden', overHero ? 'text-white' : 'text-forest')}>
            {open ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>
      </nav>

      <div id="menu-mobile" hidden={!open} className="fixed inset-x-0 top-[72px] bottom-0 overflow-y-auto bg-ivory px-5 pb-10 pt-4 lg:hidden">
        <ul className="divide-y divide-line">
          {links.map((l) => {
            const sub = childrenOf(l.id)
            if (sub.length) return (
              <li key={l.id} className="py-3">
                <p className="flex min-h-11 items-center font-display text-2xl text-forest">{l.label}</p>
                <ul className="mt-1 space-y-1 border-l-2 border-sage pl-4">
                  {sub.map((c) => <li key={c.id}><Link href={safeUrl(c.url) ?? '#'} className={cn('flex min-h-11 items-center text-lg', active(c.url) ? 'font-semibold text-leaf' : 'text-ink')}>{c.label}</Link></li>)}
                </ul>
              </li>
            )
            return <li key={l.id}><Link href={safeUrl(l.url) ?? '#'} className={cn('flex min-h-14 items-center font-display text-2xl', active(l.url) ? 'text-leaf' : 'text-forest')}>{l.label}</Link></li>
          })}
        </ul>
        {cta && <Button asChild size="lg" className="mt-8 w-full"><Link href={safeUrl(cta.url) ?? '/destinasi'}>{cta.label}</Link></Button>}
      </div>
    </header>
  )
}

/** Submenu desktop: terbuka saat hover, klik, atau keyboard; tertutup dengan Escape/klik di luar. */
function Dropdown({ label, items, active, triggerClass }: { label: string; items: NavItem[]; active: (url: string) => boolean; triggerClass: string }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const pathname = usePathname()
  const [prevPath, setPrevPath] = useState(pathname)
  if (prevPath !== pathname) { setPrevPath(pathname); setOpen(false) }
  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey) }
  }, [open])
  const id = `submenu-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
  return (
    <div ref={ref} className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false) }}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={(e) => (e.detail === 0 ? setOpen((o) => !o) : setOpen(true))} className={triggerClass}>
        {label}<ChevronDown className={cn('size-3.5 transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {/* pt-2 menjembatani celah agar hover tidak terputus */}
      <div id={id} hidden={!open} className="absolute left-1/2 top-full -translate-x-1/2 pt-2">
        <ul className="min-w-56 rounded-2xl border border-line bg-white p-2 shadow-lift">
          {items.map((c) => (
            <li key={c.id}>
              <Link href={safeUrl(c.url) ?? '#'} aria-current={active(c.url) ? 'page' : undefined}
                className={cn('flex min-h-11 items-center rounded-xl px-4 text-[15px] transition-colors hover:bg-forest-50 hover:text-forest', active(c.url) ? 'bg-forest-50 font-semibold text-forest' : 'text-ink')}>
                {c.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
