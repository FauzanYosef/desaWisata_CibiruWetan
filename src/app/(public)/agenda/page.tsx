import { CalendarDays, MapPin } from 'lucide-react'
import { Container } from '@/components/public/section'
import { PageHero } from '@/components/public/page-hero'
import { SmartImage } from '@/components/shared/smart-image'
import { RichContent } from '@/components/shared/rich-content'
import { EmptyState } from '@/components/shared/states'
import { Badge } from '@/components/ui/badge'
import { listEvents } from '@/lib/data/public'
import { buildMetadata } from '@/lib/seo'
import { formatDate } from '@/lib/utils'

export const revalidate = 60
export const metadata = buildMetadata({ title: 'Agenda Kegiatan', description: 'Agenda kegiatan dan acara Desa Wisata Cibiru Wetan.', path: '/agenda' })

export default async function EventsPage() {
  const events = await listEvents()
  const now = new Date()
  const upcoming = events.filter((e) => new Date(e.ends_at ?? e.starts_at) >= now)
  const past = events.filter((e) => new Date(e.ends_at ?? e.starts_at) < now).reverse()
  const Card = ({ e }: { e: (typeof events)[number] }) => (
    <li className="flex flex-col overflow-hidden rounded-[var(--radius-card)] bg-white shadow-soft sm:flex-row">
      <div className="relative aspect-video bg-sand sm:aspect-auto sm:w-64 sm:shrink-0"><SmartImage src={e.image_url} alt="" fill sizes="256px" className="object-cover" /></div>
      <div className="p-6">
        <p className="flex items-center gap-2 text-sm font-semibold text-leaf"><CalendarDays className="size-4" />{formatDate(e.starts_at, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
        <h3 className="mt-2 font-display text-2xl text-forest">{e.title} {e.is_demo && <Badge variant="demo" className="align-middle">Demo</Badge>}</h3>
        {e.location && <p className="mt-1 flex items-center gap-2 text-sm text-ink-soft"><MapPin className="size-4" />{e.location}</p>}
        <RichContent html={e.description} className="mt-3 text-base" />
      </div>
    </li>
  )
  return (
    <>
      <PageHero eyebrow="Agenda" title="Agenda Kegiatan" crumbs={[{ label: 'Beranda', href: '/' }, { label: 'Agenda' }]} />
      <Container className="space-y-14 py-16">
        <section><h2 className="mb-6 font-display text-3xl text-forest">Akan datang</h2>{upcoming.length ? <ul className="space-y-5">{upcoming.map((e) => <Card key={e.id} e={e} />)}</ul> : <EmptyState title="Belum ada agenda mendatang" />}</section>
        {past.length > 0 && <section><h2 className="mb-6 font-display text-3xl text-forest">Telah berlangsung</h2><ul className="space-y-5 opacity-80">{past.map((e) => <Card key={e.id} e={e} />)}</ul></section>}
      </Container>
    </>
  )
}
