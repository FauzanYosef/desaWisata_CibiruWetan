import Link from 'next/link'
import { requireUser } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { getStaffDirectory } from '@/lib/data/office'
import { can } from '@/lib/permissions'
import { formatDate, jakartaDay } from '@/lib/utils'
import { PageHeader } from '@/components/admin/page-header'
import { EmptyState } from '@/components/shared/states'
import { Badge } from '@/components/ui/badge'
import { DISPOSITION_STATUS } from '@/features/office/schema'
import { FollowUpDialog } from '@/components/admin/office/letter-tools'

/** Semua disposisi (Sekretaris/Pimpinan) atau disposisi untuk saya (penerima mana pun). */
export default async function DispositionsPage({ searchParams }: { searchParams: Promise<{ all?: string; mine?: string }> }) {
  const user = await requireUser()
  const sp = await searchParams
  const officer = can(user.permissions, 'dispositions', 'read') || can(user.permissions, 'dispositions', 'create')
  const mine = !officer || !!sp.mine
  const supabase = await createClient()
  let q = supabase.from('dispositions').select('id,letter_id,instruction,assignee_id,assignee_name,due_date,status,follow_up,created_at,created_by,incoming_letters(number,subject,sender)')
  if (mine) q = q.eq('assignee_id', user.id)
  if (!sp.all) q = q.neq('status', 'selesai')
  const [{ data }, staff] = await Promise.all([q.order('due_date', { ascending: true, nullsFirst: false }).order('created_at', { ascending: false }).limit(300), getStaffDirectory()])
  const who = new Map(staff.map((s) => [s.id, s.full_name]))
  const today = jakartaDay(new Date())
  const link = (patch: Record<string, string | undefined>) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries({ all: sp.all, mine: sp.mine, ...patch })) if (v) p.set(k, v); return `/admin/dispositions?${p}` }
  const chip = (active: boolean) => `rounded-full border px-3 py-1 ${active ? 'border-forest bg-forest text-white' : 'border-line bg-white text-forest'}`

  return (
    <>
      <PageHeader title={mine && !officer ? 'Disposisi untuk saya' : 'Disposisi'} crumbs={[{ label: 'Disposisi' }]} description="Instruksi Pimpinan atas surat masuk beserta tindak lanjutnya." />
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        {officer && <><Link href={link({ mine: undefined })} className={chip(!sp.mine)}>Semua penerima</Link><Link href={link({ mine: '1' })} className={chip(!!sp.mine)}>Untuk saya</Link><span className="mx-1 w-px bg-line" /></>}
        <Link href={link({ all: sp.all ? undefined : '1' })} className={chip(!!sp.all)}>{sp.all ? 'Termasuk selesai' : 'Tampilkan yang selesai'}</Link>
      </div>
      {!data?.length ? <EmptyState title="Tidak ada disposisi" description={sp.all ? undefined : 'Semua disposisi sudah ditindaklanjuti.'} /> : (
        <ul className="space-y-3">
          {data.map((d) => {
            const l = (Array.isArray(d.incoming_letters) ? d.incoming_letters[0] : d.incoming_letters) as { number: string; subject: string; sender: string } | null
            const ds = DISPOSITION_STATUS[d.status]
            const late = d.due_date && d.status !== 'selesai' && d.due_date < today
            return (
              <li key={d.id} className="rounded-2xl border border-line bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/admin/letters/incoming/${d.letter_id}`} className="font-semibold text-forest hover:underline">{l?.subject ?? 'Surat'}</Link>
                    <p className="text-xs text-ink-soft"><span className="font-mono">{l?.number}</span> · {l?.sender}</p>
                    <p className="mt-2 whitespace-pre-line text-sm">{d.instruction}</p>
                    <p className="mt-1 text-xs text-ink-soft">{who.get(d.created_by) ?? 'Pimpinan'} → {d.assignee_id ? who.get(d.assignee_id) ?? '—' : d.assignee_name} · {formatDate(d.created_at)}{d.due_date ? ` · tenggat ${formatDate(d.due_date)}` : ''}</p>
                    {d.follow_up && <p className="mt-2 rounded-lg bg-ivory p-2 text-sm">{d.follow_up}</p>}
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <div className="flex gap-2"><Badge variant={ds.variant}>{ds.label}</Badge>{late && <Badge variant="danger">Lewat tenggat</Badge>}</div>
                    {(officer || d.assignee_id === user.id) && <FollowUpDialog id={d.id} status={d.status} followUp={d.follow_up} />}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
