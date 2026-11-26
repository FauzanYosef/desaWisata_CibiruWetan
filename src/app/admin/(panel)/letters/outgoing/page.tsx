import Link from 'next/link'
import { Plus, Search } from 'lucide-react'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { can } from '@/lib/permissions'
import { formatDate } from '@/lib/utils'
import { PageHeader } from '@/components/admin/page-header'
import { EmptyState } from '@/components/shared/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { OUTGOING_KINDS, OUTGOING_STATUS } from '@/features/office/schema'

export default async function OutgoingLettersPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const user = await requirePermission('outgoing_letters', 'read')
  const sp = await searchParams
  const approver = can(user.permissions, 'outgoing_letters', 'approve') && !can(user.permissions, 'outgoing_letters', 'create')
  const status = sp.status ?? (approver ? 'menunggu' : undefined)
  const supabase = await createClient()
  let q = supabase.from('outgoing_letters').select('id,number,letter_date,recipient,subject,kind,status,created_at,review_note')
  if (status === 'open') q = q.in('status', ['draft', 'menunggu', 'disetujui', 'ditandatangani'])
  else if (status && status in OUTGOING_STATUS) q = q.eq('status', status)
  const term = (sp.q ?? '').trim().replace(/[%,()]/g, ' ').slice(0, 60)
  if (term) q = q.or(`number.ilike.%${term}%,recipient.ilike.%${term}%,subject.ilike.%${term}%`)
  const { data } = await q.order('created_at', { ascending: false }).limit(300)
  const link = (patch: Record<string, string | undefined>) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries({ q: sp.q, status, ...patch })) if (v) p.set(k, v); return `/admin/letters/outgoing?${p}` }
  const chip = (active: boolean) => `rounded-full border px-3 py-1 ${active ? 'border-forest bg-forest text-white' : 'border-line bg-white text-forest'}`

  return (
    <>
      <PageHeader title="Surat Keluar" crumbs={[{ label: 'Surat Keluar' }]} description="Draft → persetujuan Pimpinan (nomor dikunci) → tanda tangan → kirim → arsip."
        actions={can(user.permissions, 'outgoing_letters', 'create') && <Button asChild><Link href="/admin/letters/outgoing/new"><Plus />Buat surat</Link></Button>} />
      <form className="mb-3 flex gap-2" action="/admin/letters/outgoing">
        {status && <input type="hidden" name="status" value={status} />}
        <div className="relative flex-1"><Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-soft" /><Input name="q" defaultValue={sp.q} placeholder="Cari nomor, tujuan, perihal" className="pl-10" aria-label="Cari surat keluar" /></div>
        <Button type="submit" variant="secondary">Cari</Button>
      </form>
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        <Link href={link({ status: 'all' })} className={chip(!status || status === 'all')}>Semua</Link>
        <Link href={link({ status: 'open' })} className={chip(status === 'open')}>Dalam proses</Link>
        {Object.entries(OUTGOING_STATUS).map(([k, v]) => <Link key={k} href={link({ status: k })} className={chip(status === k)}>{v.label}</Link>)}
      </div>
      {!data?.length ? <EmptyState title="Tidak ada surat" /> : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-line bg-ivory text-xs uppercase tracking-wider text-ink-soft"><tr><th className="px-4 py-3">Nomor</th><th className="px-4 py-3">Tanggal</th><th className="px-4 py-3">Tujuan</th><th className="px-4 py-3">Perihal</th><th className="px-4 py-3">Status</th></tr></thead>
            <tbody className="divide-y divide-line">{data.map((l) => {
              const st = OUTGOING_STATUS[l.status]
              return (
                <tr key={l.id} className="hover:bg-ivory">
                  <td className="px-4 py-3"><Link href={`/admin/letters/outgoing/${l.id}`} className="font-mono font-semibold text-forest hover:underline">{l.number ?? '(belum bernomor)'}</Link></td>
                  <td className="whitespace-nowrap px-4 py-3">{l.letter_date ? formatDate(l.letter_date, { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}</td>
                  <td className="px-4 py-3">{l.recipient}</td>
                  <td className="px-4 py-3"><Link href={`/admin/letters/outgoing/${l.id}`} className="hover:underline">{l.subject}</Link><p className="text-xs text-ink-soft">{OUTGOING_KINDS[l.kind as keyof typeof OUTGOING_KINDS]}{l.status === 'draft' && l.review_note ? ' · ada catatan perbaikan' : ''}</p></td>
                  <td className="px-4 py-3"><Badge variant={st.variant}>{st.label}</Badge></td>
                </tr>
              )
            })}</tbody>
          </table>
        </div>
      )}
    </>
  )
}
