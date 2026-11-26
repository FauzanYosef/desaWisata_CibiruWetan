import { requirePermission } from '@/lib/auth/session'
import { meetingFormOptions } from '@/lib/data/meetings'
import { PageHeader } from '@/components/admin/page-header'
import { MeetingForm } from '@/components/admin/office/meeting-form'

export default async function NewMeetingPage() {
  const user = await requirePermission('meetings', 'create')
  const { agendas, members } = await meetingFormOptions(user.permissions)
  return (
    <>
      <PageHeader title="Tulis notulen" crumbs={[{ label: 'Rapat & Notulen', href: '/admin/meetings' }, { label: 'Notulen baru' }]} />
      <MeetingForm agendas={agendas} members={members}
        initial={{ title: '', held_at: '', location: '', chair: '', agenda_id: '', attendees: [], topics: '', decisions: '', actions: [], doc_path: '', notes: '' }} />
    </>
  )
}
