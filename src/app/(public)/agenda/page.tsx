import { CalendarDays, MapPin, Users } from 'lucide-react'
import { Container } from '@/components/public/section'
import { PageHero } from '@/components/public/page-hero'
import { EventCalendar } from '@/components/public/event-calendar'
import { EventRegistration } from '@/components/public/event-registration'
import { SmartImage } from '@/components/shared/smart-image'
import { RichContent } from '@/components/shared/rich-content'
import { EmptyState } from '@/components/shared/states'
import { Badge } from '@/components/ui/badge'
import { getRegistrationCounts, listEvents } from '@/lib/data/public'
import { seatsLeft } from '@/features/events/registration'
import { buildMetadata } from '@/lib/seo'
import { eventDays, formatDate, jakartaDay } from '@/lib/utils'

export const revalidate = 60
export const metadata = buildMetadata({ title: 'Agenda Kegiatan', description: 'Kalender agenda kegiatan dan acara Desa Wisata Cibiru Wetan, dengan pendaftaran peserta.', path: '/agenda' })

const LONG: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }

export default async function EventsPage() {
  const [events, counts] = await Promise.all([listEvents(), getRegistrationCounts()])
  const now = new Date()
  const isOver = (e: (typeof events)[number]) => new Date(e.ends_at ?? e.starts_at) < now
  const upcoming = events.filter((e) => !isOver(e))
  const past = events.filter(isOver).reverse()
  const today = jakartaDay(now)
  const initial = upcoming[0] ? jakartaDay(upcoming[0].starts_at) : today

  const Card = ({ e }: { e: (typeof events)[number] }) => {
    const open = e.registration_enabled && !isOver(e)
    const left = seatsLeft(e.registration_quota, counts[e.id] ?? 0)
    const dateLabel = formatDate(e.starts_at, LONG)
    return (
      <li id={`agenda-${e.id}`} className="flex scroll-mt-28 flex-col overflow-hidden rounded-[var(--radius-card)] bg-white shadow-soft transition-shadow sm:flex-row">
        <div className="relative aspect-video bg-sand sm:aspect-auto sm:w-64 sm:shrink-0"><SmartImage src={e.image_url} alt="" fill sizes="256px" className="object-cover" /></div>
        <div className="flex-1 p-6">
          <p className="flex items-center gap-2 text-sm font-semibold text-leaf"><CalendarDays className="size-4" />{dateLabel}</p>
          <h3 className="mt-2 font-display text-2xl text-forest">{e.title} {e.is_demo && <Badge variant="demo" className="align-middle">Demo</Badge>}</h3>
          {e.location && <p className="mt-1 flex items-center gap-2 text-sm text-ink-soft"><MapPin className="size-4" />{e.location}</p>}
          <RichContent html={e.description} className="mt-3 text-base" />
          {open && (
            <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-4">
              <EventRegistration eventId={e.id} title={e.title} dateLabel={formatDate(e.starts_at)} left={left} />
              <span className="flex items-center gap-1.5 text-sm text-ink-soft"><Users className="size-4" />{left == null ? 'Pendaftaran dibuka' : left > 0 ? `Sisa ${left} dari ${e.registration_quota} tempat` : 'Kuota penuh'}</span>
            </div>
          )}
        </div>
      </li>
    )
  }

  return (
    <>
      <PageHero eyebrow="Agenda" title="Agenda Kegiatan" description="Lihat kalender kegiatan desa wisata dan daftar untuk ikut serta." crumbs={[{ label: 'Beranda', href: '/' }, { label: 'Agenda' }]} />
      <Container className="space-y-14 py-16">
        {events.length > 0 && <EventCalendar events={events.map((e) => ({ id: e.id, title: e.title, days: eventDays(e.starts_at, e.ends_at) }))} today={today} initial={initial} />}
        <section><h2 className="mb-6 font-display text-3xl text-forest">Akan datang</h2>{upcoming.length ? <ul className="space-y-5">{upcoming.map((e) => <Card key={e.id} e={e} />)}</ul> : <EmptyState title="Belum ada agenda mendatang" />}</section>
        {past.length > 0 && <section><h2 className="mb-6 font-display text-3xl text-forest">Telah berlangsung</h2><ul className="space-y-5">{past.map((e) => <Card key={e.id} e={e} />)}</ul></section>}
      </Container>
    </>
  )
}
