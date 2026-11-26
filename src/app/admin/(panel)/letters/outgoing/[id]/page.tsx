import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Printer } from 'lucide-react'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { staffNames } from '@/lib/data/office'
import { can } from '@/lib/permissions'
import { formatDate, jakartaDay } from '@/lib/utils'
import { PageHeader } from '@/components/admin/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { OUTGOING_FLOW, OUTGOING_KINDS, OUTGOING_STATUS } from '@/features/office/schema'
import { OutgoingActions, OutgoingForm } from '@/components/admin/office/outgoing-tools'
import { FileLink } from '@/components/admin/office/file-link'

const WAITING: Record<string, string> = {
  draft: 'Masih berupa draft di Sekretariat.', disetujui: 'Disetujui. Menunggu Sekretaris menandatangani dan mengirim surat.',
  ditandatangani: 'Sudah ditandatangani. Menunggu Sekretaris mencatat pengiriman.', dikirim: 'Surat sudah dikirim.', arsip: 'Surat sudah diarsipkan.',
}
const DECISION: Record<string, string> ={ diajukan: 'Diajukan untuk persetujuan', disetujui: 'Disetujui', dikembalikan: 'Dikembalikan untuk diperbaiki' }

export default async function OutgoingLetterPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePermission('outgoing_letters', 'read')
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const supabase = await createClient()
  const { data: l } = await supabase.from('outgoing_letters').select('*').eq('id', id).maybeSingle()
  if (!l) notFound()
  const perms = user.permissions
  const [reviews, name] = await Promise.all([
    supabase.from('outgoing_letter_reviews').select('decision,note,decided_by,created_at').eq('letter_id', id).order('created_at'),
    staffNames(),
  ])
  const st = OUTGOING_STATUS[l.status]
  const editable = l.status === 'draft' && can(perms, 'outgoing_letters', 'update')
  const stepIdx = OUTGOING_FLOW.indexOf(l.status as (typeof OUTGOING_FLOW)[number])

  return (
    <>
      <PageHeader title={l.subject} crumbs={[{ label: 'Surat Keluar', href: '/admin/letters/outgoing' }, { label: l.number ?? 'Draft' }]}
        description={`${l.number ?? 'Belum bernomor'} · kepada ${l.recipient}`}
        actions={<div className="flex items-center gap-2"><Badge variant={st.variant} className="px-3 py-1 text-sm">{st.label}</Badge>
          <Button asChild variant="secondary"><Link href={`/admin/print/letter/${id}`} target="_blank"><Printer />{l.number ? 'Cetak' : 'Pratinjau'}</Link></Button></div>} />

      {l.status !== 'dibatalkan' && (
        <ol className="mb-6 flex flex-wrap gap-2 text-xs font-semibold" aria-label="Tahap surat">
          {OUTGOING_FLOW.map((s, i) => <li key={s} className={`rounded-full px-3 py-1 ${i < stepIdx ? 'bg-emerald-100 text-emerald-800' : i === stepIdx ? 'bg-forest text-white' : 'bg-stone-100 text-stone-500'}`}>{i + 1}. {OUTGOING_STATUS[s].label}</li>)}
        </ol>
      )}
      {l.status === 'dibatalkan' && <p role="status" className="mb-6 rounded-xl bg-stone-200 px-4 py-3 text-sm text-stone-700">Dibatalkan {formatDate(l.cancelled_at)}: {l.cancel_reason}</p>}
      {l.status === 'draft' && l.review_note && <p role="status" className="mb-6 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900"><span className="font-semibold">Catatan Pimpinan:</span> {l.review_note}</p>}

      <div className="mb-6 rounded-2xl border border-line bg-white p-5">
        <OutgoingActions id={id} status={l.status} today={jakartaDay(new Date())} canUpdate={can(perms, 'outgoing_letters', 'update')}
          canApprove={can(perms, 'outgoing_letters', 'approve')} canCancel={can(perms, 'outgoing_letters', 'cancel')} />
        {l.status === 'menunggu' && !can(perms, 'outgoing_letters', 'approve') && <p className="text-sm text-ink-soft">Menunggu persetujuan Pimpinan.</p>}
        {!can(perms, 'outgoing_letters', 'update') && WAITING[l.status] && <p className="text-sm text-ink-soft">{WAITING[l.status]}</p>}
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          {editable ? <OutgoingForm initial={{
            id, recipient: l.recipient, recipient_address: l.recipient_address ?? '', subject: l.subject, kind: l.kind, letter_date: l.letter_date ?? '',
            attachment_note: l.attachment_note ?? '', body: l.body ?? '', signer_name: l.signer_name ?? '', signer_title: l.signer_title ?? '', draft_path: l.draft_path ?? '',
          }} /> : (
            <section className="rounded-2xl border border-line bg-white p-6">
              <dl className="mb-5 grid gap-3 text-sm sm:grid-cols-2">
                <div><dt className="text-ink-soft">Kepada</dt><dd className="font-medium">{l.recipient}{l.recipient_address ? <span className="block text-ink-soft">{l.recipient_address}</span> : null}</dd></div>
                <div><dt className="text-ink-soft">Jenis · tanggal</dt><dd>{OUTGOING_KINDS[l.kind as keyof typeof OUTGOING_KINDS]} · {l.letter_date ? formatDate(l.letter_date) : 'saat disetujui'}</dd></div>
                <div><dt className="text-ink-soft">Penanda tangan</dt><dd>{[l.signer_title, l.signer_name].filter(Boolean).join(' — ') || '—'}</dd></div>
                {l.sent_at && <div><dt className="text-ink-soft">Dikirim</dt><dd>{formatDate(l.sent_at)}{l.sent_via ? ` via ${l.sent_via}` : ''}</dd></div>}
              </dl>
              {l.body ? <div className="whitespace-pre-line rounded-xl bg-ivory p-5 font-serif leading-relaxed">{l.body}</div> : <p className="text-sm text-ink-soft">Isi surat ada pada berkas draft.</p>}
            </section>
          )}
        </div>
        <aside className="space-y-6">
          <section className="rounded-2xl border border-line bg-white p-6">
            <h2 className="mb-3 font-semibold text-forest">Berkas</h2>
            <div className="flex flex-col gap-2">
              <FileLink path={l.draft_path} label="Draft surat" /><FileLink path={l.signed_path} label="Surat bertanda tangan" /><FileLink path={l.sent_proof_path} label="Bukti kirim" />
              {!l.draft_path && !l.signed_path && !l.sent_proof_path && <p className="text-sm text-ink-soft">Belum ada berkas.</p>}
            </div>
          </section>
          <section className="rounded-2xl border border-line bg-white p-6">
            <h2 className="mb-3 font-semibold text-forest">Riwayat persetujuan</h2>
            {!reviews.data?.length ? <p className="text-sm text-ink-soft">Belum diajukan.</p> : (
              <ol className="space-y-3 text-sm">{reviews.data.map((r, i) => (
                <li key={i}><p className="font-medium">{DECISION[r.decision] ?? r.decision}</p><p className="text-xs text-ink-soft">{name(r.decided_by)} · {formatDate(r.created_at, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>{r.note && <p className="mt-1 rounded-lg bg-ivory p-2">{r.note}</p>}</li>
              ))}</ol>
            )}
          </section>
        </aside>
      </div>
    </>
  )
}
