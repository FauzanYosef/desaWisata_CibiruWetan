import Link from 'next/link'
import { History, Phone } from 'lucide-react'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { getStaffDirectory } from '@/lib/data/office'
import { can } from '@/lib/permissions'
import { formatDate } from '@/lib/utils'
import { PageHeader } from '@/components/admin/page-header'
import { EmptyState } from '@/components/shared/states'
import { Badge } from '@/components/ui/badge'
import { MEMBER_STATUS } from '@/features/office/schema'
import { MemberDialog, type MemberRow } from '@/components/admin/office/records-tools'
import { FileLink } from '@/components/admin/office/file-link'

export default async function MembersPage({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  const user = await requirePermission('members', 'read')
  const sp = await searchParams
  const supabase = await createClient()
  let q = supabase.from('members').select('*, member_history(position,status,note,changed_at)')
  if (!sp.all) q = q.eq('status', 'aktif')
  const [{ data }, staff] = await Promise.all([q.order('sort_order').order('full_name'), getStaffDirectory()])
  const canUpdate = can(user.permissions, 'members', 'update')
  const accounts = staff.map((s) => ({ id: s.id, name: s.full_name }))
  const accountName = new Map(accounts.map((a) => [a.id, a.name]))
  const chip = (active: boolean) => `rounded-full border px-3 py-1 ${active ? 'border-forest bg-forest text-white' : 'border-line bg-white text-forest'}`

  return (
    <>
      <PageHeader title="Data Pengurus" crumbs={[{ label: 'Data Pengurus' }]} description="Pengurus dan anggota desa wisata, termasuk riwayat pergantian jabatan."
        actions={can(user.permissions, 'members', 'create') && <MemberDialog accounts={accounts} />} />
      <div className="mb-4 flex gap-2 text-sm"><Link href="/admin/members" className={chip(!sp.all)}>Aktif</Link><Link href="/admin/members?all=1" className={chip(!!sp.all)}>Semua</Link></div>
      {!data?.length ? <EmptyState title="Belum ada data pengurus" /> : (
        <ul className="grid gap-3 md:grid-cols-2">
          {data.map((m) => {
            const hist = [...((m.member_history ?? []) as { position: string; status: string; note: string | null; changed_at: string }[])].sort((a, b) => b.changed_at.localeCompare(a.changed_at))
            return (
              <li key={m.id} className={`rounded-2xl border border-line bg-white p-5 ${m.status === 'aktif' ? '' : 'opacity-70'}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-forest">{m.full_name}</p>
                    <p className="text-sm">{m.position}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-soft">
                      {m.status !== 'aktif' && <Badge variant="archived">{MEMBER_STATUS[m.status as keyof typeof MEMBER_STATUS]}</Badge>}
                      {m.phone && <a href={`tel:${m.phone}`} className="inline-flex items-center gap-1 hover:text-forest"><Phone className="size-3" />{m.phone}</a>}
                      {m.joined_at && <span>Sejak {formatDate(m.joined_at, { month: 'short', year: 'numeric' })}{m.ended_at ? ` – ${formatDate(m.ended_at, { month: 'short', year: 'numeric' })}` : ''}</span>}
                      {m.profile_id && <span>Akun: {accountName.get(m.profile_id) ?? '—'}</span>}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-3"><FileLink path={m.photo_path} label="Foto" /><FileLink path={m.doc_path} label="Dokumen" /></div>
                  </div>
                  {canUpdate && <MemberDialog member={m as MemberRow} accounts={accounts} />}
                </div>
                {hist.length > 1 && (
                  <details className="mt-3 border-t border-line pt-2 text-xs text-ink-soft">
                    <summary className="flex cursor-pointer items-center gap-1 font-semibold"><History className="size-3.5" />Riwayat ({hist.length})</summary>
                    <ul className="mt-2 space-y-1">{hist.map((h, i) => <li key={i}>{formatDate(h.changed_at, { day: 'numeric', month: 'short', year: 'numeric' })} · {h.note ?? `${h.position} (${h.status})`}</li>)}</ul>
                  </details>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
