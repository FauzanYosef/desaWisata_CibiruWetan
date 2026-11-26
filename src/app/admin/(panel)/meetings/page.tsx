import Link from 'next/link'
import { MapPin, Plus, Users } from 'lucide-react'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { can } from '@/lib/permissions'
import { formatDate } from '@/lib/utils'
import { PageHeader } from '@/components/admin/page-header'
import { EmptyState } from '@/components/shared/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { MeetingAction, MeetingAttendee } from '@/features/office/schema'

export default async function MeetingsPage() {
  const user = await requirePermission('meetings', 'read')
  const supabase = await createClient()
  const { data } = await supabase.from('meetings').select('id,title,held_at,location,chair,attendees,actions').order('held_at', { ascending: false }).limit(200)
  return (
    <>
      <PageHeader title="Rapat & Notulen" crumbs={[{ label: 'Rapat & Notulen' }]} description="Notulen rapat: daftar hadir, pokok bahasan, keputusan, dan tindak lanjut beserta penanggung jawabnya."
        actions={can(user.permissions, 'meetings', 'create') && <Button asChild><Link href="/admin/meetings/new"><Plus />Tulis notulen</Link></Button>} />
      {!data?.length ? <EmptyState title="Belum ada notulen" /> : (
        <ul className="space-y-3">
          {data.map((m) => {
            const att = (m.attendees ?? []) as MeetingAttendee[]; const acts = (m.actions ?? []) as MeetingAction[]
            const openActs = acts.filter((a) => !a.done).length
            return (
              <li key={m.id}>
                <Link href={`/admin/meetings/${m.id}`} className="block rounded-2xl border border-line bg-white p-5 hover:shadow-soft">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="font-semibold text-forest">{m.title}</p>
                    {acts.length > 0 && <Badge variant={openActs ? 'review' : 'published'}>{openActs ? `${openActs} tindak lanjut terbuka` : 'Tindak lanjut selesai'}</Badge>}
                  </div>
                  <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-soft">
                    <span>{formatDate(m.held_at, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
                    {m.location && <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{m.location}</span>}
                    <span className="inline-flex items-center gap-1"><Users className="size-3.5" />{att.filter((a) => a.present).length} hadir</span>
                    {m.chair && <span>Dipimpin {m.chair}</span>}
                  </p>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
