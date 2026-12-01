'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import Image from 'next/image'
import { Bell, LogOut, Menu, X, ExternalLink } from 'lucide-react'
import { adminNav } from '@/config/admin-nav'
import { can } from '@/lib/permissions'
import { cn } from '@/lib/utils'
import { signOut } from '@/features/auth/actions'

export function AdminShell({ user, logoWhite, unread = 0, children }: { user: { name: string; email: string; role: string; permissions: string[] }; logoWhite: string; unread?: number; children: React.ReactNode }) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [prevPath, setPrevPath] = useState(pathname)
  if (prevPath !== pathname) { setPrevPath(pathname); setOpen(false) }

  const nav = (
    <nav aria-label="Menu dashboard" className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
      {adminNav.map((g) => {
        const items = g.items.filter((i) => can(user.permissions, i.permission, 'read'))
        if (!items.length) return null
        return (
          <div key={g.title}>
            <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">{g.title}</p>
            <ul className="space-y-0.5">
              {items.map((i) => {
                const active = pathname === i.href || pathname.startsWith(i.href + '/')
                return (
                  <li key={i.href}>
                    <Link href={i.href} aria-current={active ? 'page' : undefined} className={cn('flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors', active ? 'bg-white text-forest' : 'text-white/80 hover:bg-white/10 hover:text-white')}>
                      <i.icon className="size-[18px] shrink-0" />{i.label}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </nav>
  )

  return (
    <div className="min-h-screen bg-[#F1F0EA]">
      {open && <div className="fixed inset-0 z-40 bg-ink/50 lg:hidden" onClick={() => setOpen(false)} aria-hidden />}
      <aside className={cn('fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-forest transition-transform lg:translate-x-0', open ? 'translate-x-0' : '-translate-x-full')}>
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <Link href="/admin/dashboard" className="flex items-center gap-2.5" aria-label="Dashboard Desa Wisata Cibiru Wetan">
            <Image src={logoWhite} alt="Desa Wisata Cibiru Wetan" width={446} height={120} sizes="140px" className="h-9 w-auto" />
            <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">CMS</span>
          </Link>
          <button className="text-white lg:hidden" onClick={() => setOpen(false)} aria-label="Tutup menu"><X /></button>
        </div>
        {nav}
        <div className="border-t border-white/10 p-3">
          <a href="/" target="_blank" className="flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm text-white/80 hover:bg-white/10"><ExternalLink className="size-[18px]" />Lihat website</a>
        </div>
      </aside>

      <div className="lg:pl-72">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-ivory/90 px-4 backdrop-blur sm:px-8">
          <button className="flex size-10 items-center justify-center rounded-full hover:bg-sand lg:hidden" onClick={() => setOpen(true)} aria-label="Buka menu"><Menu /></button>
          <div className="ml-auto flex items-center gap-3 sm:gap-4">
            <Link href="/admin/notifications" className="relative flex size-10 items-center justify-center rounded-full text-forest hover:bg-sand" aria-label={unread ? `Notifikasi, ${unread} belum dibaca` : 'Notifikasi'}>
              <Bell className="size-5" />
              {unread > 0 && <span className="absolute -right-0.5 -top-0.5 flex min-w-5 items-center justify-center rounded-full bg-amber-500 px-1 text-[11px] font-bold leading-5 text-white">{unread > 99 ? '99+' : unread}</span>}
            </Link>
            <div className="hidden text-right sm:block"><p className="text-sm font-semibold leading-tight">{user.name}</p><p className="text-xs text-ink-soft">{user.role}</p></div>
            <form action={signOut}><button className="flex min-h-10 items-center gap-2 rounded-full bg-sand px-4 text-sm font-semibold text-forest hover:bg-sand-200"><LogOut className="size-4" />Keluar</button></form>
          </div>
        </header>
        <main id="konten" className="mx-auto max-w-[1400px] p-4 sm:p-8">{children}</main>
      </div>
    </div>
  )
}
