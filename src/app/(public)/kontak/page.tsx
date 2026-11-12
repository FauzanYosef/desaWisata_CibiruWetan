import { Mail, MapPin, Phone, Clock } from 'lucide-react'
import { Instagram, Facebook, Youtube } from '@/components/shared/social-icons'
import { Container } from '@/components/public/section'
import { PageHero } from '@/components/public/page-hero'
import { ContactForm } from '@/components/public/contact-form'
import { WhatsAppButton } from '@/components/public/whatsapp-button'
import { Badge } from '@/components/ui/badge'
import { getSettings } from '@/lib/data/public'
import { buildMetadata } from '@/lib/seo'
import { isPlaceholder, safeUrl } from '@/lib/utils'

export const revalidate = 60
export const metadata = buildMetadata({ title: 'Kontak', description: 'Hubungi pengelola Desa Wisata Cibiru Wetan: alamat, email, WhatsApp, dan formulir pesan.', path: '/kontak' })

export default async function ContactPage() {
  const s = await getSettings()
  const str = (k: string) => (typeof s[k] === 'string' ? (s[k] as string) : '')
  const embed = safeUrl(str('contact_maps_embed'))
  const socials = [['social_instagram', Instagram, 'Instagram'], ['social_facebook', Facebook, 'Facebook'], ['social_youtube', Youtube, 'YouTube']] as const
  const rows = [
    { Icon: MapPin, label: 'Alamat kantor pengelola', value: str('contact_address') },
    { Icon: Mail, label: 'Email', value: str('contact_email'), href: str('contact_email') ? `mailto:${str('contact_email')}` : '' },
    { Icon: Phone, label: 'WhatsApp', value: str('contact_whatsapp') },
    { Icon: Clock, label: 'Jam layanan', value: str('contact_office_hours') },
  ].filter((r) => r.value)
  return (
    <>
      <PageHero eyebrow="Kontak" title="Hubungi Pengelola" description="Rencanakan kunjungan, tanyakan paket wisata, atau sampaikan masukan." crumbs={[{ label: 'Beranda', href: '/' }, { label: 'Kontak' }]} />
      <Container className="grid gap-12 py-16 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-5">
          <ul className="space-y-6">
            {rows.map(({ Icon, label, value, href }) => (
              <li key={label} className="flex gap-4"><span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-forest-50 text-forest"><Icon className="size-5" /></span>
                <div><p className="text-xs font-bold uppercase tracking-wider text-ink-soft">{label}</p>{href ? <a href={href} className="hover:underline">{value}</a> : <p>{value}</p>}{isPlaceholder(value) && <Badge variant="demo" className="mt-1">Placeholder — isi di Pengaturan</Badge>}</div></li>
            ))}
            {rows.length === 0 && <li className="text-ink-soft">Informasi kontak belum diisi.</li>}
          </ul>
          <WhatsAppButton phone={str('contact_whatsapp')} message="Halo, saya ingin bertanya tentang Desa Wisata Cibiru Wetan." className="w-full sm:w-auto" />
          <ul className="flex gap-3">{socials.map(([k, Icon, label]) => safeUrl(str(k)) && <li key={k}><a href={safeUrl(str(k))!} target="_blank" rel="noopener noreferrer" aria-label={label} className="flex size-11 items-center justify-center rounded-full bg-forest text-white hover:bg-forest-700"><Icon className="size-4" /></a></li>)}</ul>
          {embed?.startsWith('https://www.google.com/maps') && <iframe title="Lokasi kantor pengelola" src={embed} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="aspect-video w-full rounded-3xl border-0" />}
        </div>
        <div className="rounded-[var(--radius-card)] bg-white p-7 shadow-soft sm:p-10 lg:col-span-7">
          <h2 className="mb-6 font-display text-3xl text-forest">Kirim Pesan</h2>
          <ContactForm />
        </div>
      </Container>
    </>
  )
}
