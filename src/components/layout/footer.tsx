import Link from 'next/link'
import { Mail, MapPin, Phone, Leaf } from 'lucide-react'
import { Instagram, Facebook, Youtube } from '@/components/shared/social-icons'
import { Container } from '@/components/public/section'
import { isPlaceholder, safeUrl, whatsappLink } from '@/lib/utils'
import type { NavItem, Settings } from '@/types'

const str = (v: unknown) => (typeof v === 'string' ? v : '')

export function Footer({ settings, nav, footerNav }: { settings: Settings; nav: NavItem[]; footerNav: NavItem[] }) {
  const socials = [
    { href: safeUrl(str(settings.social_instagram)), label: 'Instagram', Icon: Instagram },
    { href: safeUrl(str(settings.social_facebook)), label: 'Facebook', Icon: Facebook },
    { href: safeUrl(str(settings.social_youtube)), label: 'YouTube', Icon: Youtube },
  ].filter((s) => s.href)
  const wa = whatsappLink(str(settings.contact_whatsapp))
  return (
    <footer className="bg-forest text-white">
      <Container className="grid gap-10 py-12 md:grid-cols-12 lg:gap-12">
        <div className="md:col-span-12 lg:col-span-4">
          <div className="flex items-center gap-3 font-display text-2xl"><span className="flex size-10 items-center justify-center rounded-full bg-white/10"><Leaf className="size-5" /></span>{str(settings.site_name) || 'Desa Wisata Cibiru Wetan'}</div>
          <p className="mt-5 max-w-sm text-white/70">{str(settings.footer_text)}</p>
          {socials.length > 0 && (
            <ul className="mt-6 flex gap-3">
              {socials.map(({ href, label, Icon }) => (
                <li key={label}><a href={href!} target="_blank" rel="noopener noreferrer" aria-label={label} className="flex size-10 items-center justify-center rounded-full bg-white/10 transition hover:bg-white hover:text-forest"><Icon className="size-4" /></a></li>
              ))}
            </ul>
          )}
        </div>
        <nav aria-label="Jelajahi" className="md:col-span-6 lg:col-span-4">
          <h2 className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-sage">Jelajahi</h2>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-2 text-[15px]">
            {[...nav.filter((n) => !n.is_cta && !nav.some((c) => c.parent_id === n.id)), ...footerNav].map((n) => <li key={n.id}><Link href={safeUrl(n.url) ?? '#'} className="text-white/80 hover:text-white hover:underline">{n.label}</Link></li>)}
          </ul>
        </nav>
        <div className="md:col-span-6 lg:col-span-4">
          <h2 className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-sage">Kontak Pengelola</h2>
          <ul className="space-y-3 text-white/80">
            {str(settings.contact_address) && <li className="flex gap-3"><MapPin className="mt-1 size-4 shrink-0 text-sage" /><span>{str(settings.contact_address)}</span></li>}
            {str(settings.contact_email) && <li className="flex gap-3"><Mail className="mt-1 size-4 shrink-0 text-sage" /><a href={`mailto:${str(settings.contact_email)}`} className="hover:underline">{str(settings.contact_email)}</a></li>}
            {wa && <li className="flex gap-3"><Phone className="mt-1 size-4 shrink-0 text-sage" /><a href={wa} target="_blank" rel="noopener noreferrer" className="hover:underline">WhatsApp {str(settings.contact_whatsapp)}</a></li>}
            {!wa && !str(settings.contact_email) && <li className="text-white/75">Kontak belum diisi — lengkapi di Dashboard → Pengaturan Website.</li>}
          </ul>
          {isPlaceholder(str(settings.contact_address)) && <p className="mt-3 text-xs text-amber-300">Alamat masih placeholder.</p>}
        </div>
      </Container>
      <div className="border-t border-white/10 py-6 text-center text-sm text-white/75">© {new Date().getFullYear()} {str(settings.site_name) || 'Desa Wisata Cibiru Wetan'}. Seluruh hak dilindungi.</div>
    </footer>
  )
}
