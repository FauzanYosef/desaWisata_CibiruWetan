import { notFound } from 'next/navigation'
import { requireUser } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { getStaffDirectory } from '@/lib/data/office'
import { can } from '@/lib/permissions'
import { ROLE_LABELS } from '@/lib/permissions'
import { formatDate, jakartaDay } from '@/lib/utils'
import { PageHeader } from '@/components/admin/page-header'
import { Badge } from '@/components/ui/badge'
import { DISPOSITION_STATUS, INCOMING_STATUS, LETTER_NATURE } from '@/features/office/schema'
import { DispositionDialog, FollowUpDialog, IncomingDialog, IncomingStatusButtons, type IncomingRow } from '@/components/admin/office/letter-tools'
import { FileLink } from '@/components/admin/office/file-link'

/** Dapat dibuka pemegang izin Surat Masuk, atau penerima disposisi surat ini (dibatasi RLS). */
export default async function IncomingLetterPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser()
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const supabase = await createClient()
  const { data: l } = await supabase.from('incoming_letters').select('*').eq('id', id).maybeSingle()
  if (!l || (l.deleted_at && !can(user.permissions, 'incoming_letters', 'delete'))) notFound()
  const perms = user.permissions
  const [disp, staff] = await Promise.all([
    supabase.from('dispositions').select('id,instruction,assignee_id,assignee_name,due_date,status,follow_up,completed_at,created_at,created_by').eq('letter_id', id).order('created_at'),
    getStaffDirectory(),
  ])
  const who = new Map(staff.map((s) => [s.id, s.full_name]))
  const st = INCOMING_STATUS[l.status]; const nat = LETTER_NATURE[l.nature]
  const today = jakartaDay(new Date())
  const isOffice = can(perms, 'incoming_letters', 'read')
  const canFollow = (d: { assignee_id: string | null }) => can(perms, 'dispositions', 'update') || can(perms, 'dispositions', 'create') || d.assignee_id === user.id

  return (
    <>
      <PageHeader title={l.subject} crumbs={isOffice ? [{ label: 'Surat Masuk', href: '/admin/letters/incoming' }, { label: l.number }] : [{ label: 'Disposisi', href: '/admin/dispositions' }, { label: l.number }]}
        description={`${l.number} · dari ${l.sender}`} actions={<Badge variant={st.variant} className="px-3 py-1 text-sm">{st.label}</Badge>} />
      {l.deleted_at && <p role="status" className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">Dihapus {formatDate(l.deleted_at)}: {l.delete_reason}</p>}
      <div className="grid gap-6 xl:grid-cols-3">
        <section className="rounded-2xl border border-line bg-white p-6">
          <dl className="space-y-3 text-sm">
            <div><dt className="text-ink-soft">Nomor agenda</dt><dd className="font-mono font-semibold text-forest">{l.number}</dd></div>
            <div><dt className="text-ink-soft">Diterima</dt><dd>{formatDate(l.received_date)}</dd></div>
            <div><dt className="text-ink-soft">Nomor / tanggal surat</dt><dd>{l.letter_number ?? '—'}{l.letter_date ? ` · ${formatDate(l.letter_date)}` : ''}</dd></div>
            <div><dt className="text-ink-soft">Asal</dt><dd>{l.sender}</dd></div>
            <div><dt className="text-ink-soft">Sifat · kategori</dt><dd className="flex flex-wrap items-center gap-2"><Badge variant={nat.variant}>{nat.label}</Badge>{l.category}</dd></div>
            {l.recipient && <div><dt className="text-ink-soft">Penerima internal</dt><dd>{l.recipient}</dd></div>}
            {l.notes && <div><dt className="text-ink-soft">Keterangan</dt><dd className="whitespace-pre-line">{l.notes}</dd></div>}
          </dl>
          <div className="mt-4">{isOffice && <FileLink path={l.scan_path} label="Buka scan surat" />}</div>
          {!l.deleted_at && can(perms, 'incoming_letters', 'update') && (
            <div className="mt-5 space-y-2 border-t border-line pt-5">
              <IncomingDialog letter={l as IncomingRow} today={today} />
              <IncomingStatusButtons id={id} status={l.status} canDelete={can(perms, 'incoming_letters', 'delete')} />
            </div>
          )}
        </section>
        <section className="rounded-2xl border border-line bg-white p-6 xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-forest">Disposisi</h2>
            {!l.deleted_at && l.status !== 'arsip' && can(perms, 'dispositions', 'create') && (
              <DispositionDialog letterId={id} today={today} staff={staff.filter((s) => s.id !== user.id && s.role_key !== 'super_admin').map((s) => ({ id: s.id, name: s.full_name, role: ROLE_LABELS[s.role_key] ?? s.role_name }))} />
            )}
          </div>
          {!disp.data?.length ? <p className="text-sm text-ink-soft">Belum ada disposisi.{can(perms, 'dispositions', 'create') ? '' : ' Menunggu disposisi Pimpinan.'}</p> : (
            <ol className="space-y-4">
              {disp.data.map((d) => {
                const ds = DISPOSITION_STATUS[d.status]
                const late = d.due_date && d.status !== 'selesai' && d.due_date < today
                return (
                  <li key={d.id} className="rounded-xl border border-line p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-xs text-ink-soft">{who.get(d.created_by) ?? 'Pimpinan'} → <span className="font-semibold text-forest">{d.assignee_id ? who.get(d.assignee_id) ?? '—' : d.assignee_name}</span> · {formatDate(d.created_at)}</p>
                        <p className="mt-1 whitespace-pre-line font-medium">{d.instruction}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2"><Badge variant={ds.variant}>{ds.label}</Badge>{late && <Badge variant="danger">Lewat tenggat</Badge>}</div>
                    </div>
                    <p className="mt-1 text-xs text-ink-soft">{d.due_date ? `Tenggat ${formatDate(d.due_date)}` : 'Tanpa tenggat'}{d.completed_at ? ` · selesai ${formatDate(d.completed_at)}` : ''}</p>
                    {d.follow_up && <p className="mt-3 whitespace-pre-line rounded-lg bg-ivory p-3 text-sm"><span className="mb-1 block text-xs font-semibold text-ink-soft">Tindak lanjut</span>{d.follow_up}</p>}
                    {!l.deleted_at && canFollow(d) && <div className="mt-3"><FollowUpDialog id={d.id} status={d.status} followUp={d.follow_up} /></div>}
                  </li>
                )
              })}
            </ol>
          )}
        </section>
      </div>
    </>
  )
}
