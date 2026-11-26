import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Printer } from 'lucide-react'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { meetingFormOptions } from '@/lib/data/meetings'
import { can } from '@/lib/permissions'
import { formatDate } from '@/lib/utils'
import { PageHeader } from '@/components/admin/page-header'
import { Button } from '@/components/ui/button'
import type { MeetingAction, MeetingAttendee } from '@/features/office/schema'
import { MeetingForm } from '@/components/admin/office/meeting-form'
import { FileLink } from '@/components/admin/office/file-link'

/** ISO → nilai datetime-local dalam WIB */
const toLocal = (iso: string) => new Date(new Date(iso).getTime() + 7 * 3600_000).toISOString().slice(0, 16)

export default async function MeetingPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePermission('meetings', 'read')
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const supabase = await createClient()
  const { data: m } = await supabase.from('meetings').select('*').eq('id', id).maybeSingle()
  if (!m) notFound()
  const att = (m.attendees ?? []) as MeetingAttendee[]; const acts = (m.actions ?? []) as MeetingAction[]
  const header = (
    <PageHeader title={m.title} crumbs={[{ label: 'Rapat & Notulen', href: '/admin/meetings' }, { label: formatDate(m.held_at, { day: 'numeric', month: 'short', year: 'numeric' }) }]}
      description={`${formatDate(m.held_at, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })} WIB${m.location ? ` · ${m.location}` : ''}`}
      actions={<Button asChild variant="secondary"><Link href={`/admin/print/meeting/${id}`} target="_blank"><Printer />Cetak notulen</Link></Button>} />
  )
  if (can(user.permissions, 'meetings', 'update')) {
    const { agendas, members } = await meetingFormOptions(user.permissions)
    return (
      <>{header}<MeetingForm agendas={agendas} members={members} initial={{
        id, title: m.title, held_at: toLocal(m.held_at), location: m.location ?? '', chair: m.chair ?? '', agenda_id: m.agenda_id ?? '',
        attendees: att.map((a) => ({ name: a.name, role: a.role ?? '', present: a.present })), topics: m.topics ?? '', decisions: m.decisions ?? '',
        actions: acts.map((a) => ({ task: a.task, pic: a.pic ?? '', due: a.due ?? '', done: a.done })), doc_path: m.doc_path ?? '', notes: m.notes ?? '',
      }} /></>
    )
  }
  return (
    <>
      {header}
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <section className="rounded-2xl border border-line bg-white p-6"><h2 className="mb-2 font-semibold text-forest">Pokok bahasan</h2><p className="whitespace-pre-line text-sm">{m.topics || '—'}</p></section>
          <section className="rounded-2xl border border-line bg-white p-6"><h2 className="mb-2 font-semibold text-forest">Keputusan</h2><p className="whitespace-pre-line text-sm">{m.decisions || '—'}</p></section>
          <section className="rounded-2xl border border-line bg-white p-6"><h2 className="mb-2 font-semibold text-forest">Tindak lanjut</h2>
            {!acts.length ? <p className="text-sm text-ink-soft">—</p> : <ul className="divide-y divide-line text-sm">{acts.map((a, i) => <li key={i} className="flex flex-wrap justify-between gap-2 py-2"><span className={a.done ? 'line-through text-ink-soft' : ''}>{a.task}</span><span className="text-ink-soft">{[a.pic, a.due && formatDate(a.due, { day: 'numeric', month: 'short' })].filter(Boolean).join(' · ')}</span></li>)}</ul>}</section>
        </div>
        <section className="rounded-2xl border border-line bg-white p-6"><h2 className="mb-2 font-semibold text-forest">Daftar hadir</h2>
          {m.chair && <p className="mb-2 text-sm text-ink-soft">Dipimpin {m.chair}</p>}
          <ul className="space-y-1 text-sm">{att.map((a, i) => <li key={i} className={a.present ? '' : 'text-ink-soft'}>{a.name}{a.role ? ` — ${a.role}` : ''}{a.present ? '' : ' (tidak hadir)'}</li>)}</ul>
          <div className="mt-4"><FileLink path={m.doc_path} label="Dokumentasi" /></div>
        </section>
      </div>
    </>
  )
}
