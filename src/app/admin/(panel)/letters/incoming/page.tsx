import Link from 'next/link'
import { Search } from 'lucide-react'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { can } from '@/lib/permissions'
import { formatDate, jakartaDay } from '@/lib/utils'
import { PageHeader } from '@/components/admin/page-header'
import { EmptyState } from '@/components/shared/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { INCOMING_STATUS, LETTER_NATURE } from '@/features/office/schema'
import { IncomingDialog } from '@/components/admin/office/letter-tools'

const PER = 30

export default async function IncomingLettersPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  const user = await requirePermission('incoming_letters', 'read')
  const sp = await searchParams
  const page = Math.max(1, Number(sp.page) || 1)
  const supabase = await createClient()
  let q = supabase.from('incoming_letters').select('id,number,received_date,letter_number,sender,subject,nature,status,scan_path', { count: 'exact' }).is('deleted_at', null)
  if (sp.status === 'open') q = q.in('status', ['menunggu', 'didisposisikan', 'proses'])
  else if (sp.status && sp.status in INCOMING_STATUS) q = q.eq('status', sp.status)
  const term = (sp.q ?? '').trim().replace(/[%,()]/g, ' ').slice(0, 60)
  if (term) q = q.or(`number.ilike.%${term}%,letter_number.ilike.%${term}%,sender.ilike.%${term}%,subject.ilike.%${term}%`)
  const { data, count } = await q.order('received_date', { ascending: false }).order('number', { ascending: false }).range((page - 1) * PER, page * PER - 1)
  const total = count ?? 0
  const link = (patch: Record<string, string | undefined>) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries({ q: sp.q, status: sp.status, ...patch })) if (v) p.set(k, v); return `/admin/letters/incoming?${p}` }
  const chip = (active: boolean) => `rounded-full border px-3 py-1 ${active ? 'border-forest bg-forest text-white' : 'border-line bg-white text-forest'}`

  return (
    <>
      <PageHeader title="Surat Masuk" crumbs={[{ label: 'Surat Masuk' }]} description="Buku agenda surat masuk. Nomor agenda otomatis; Pimpinan membuat disposisi dari halaman detail surat."
        actions={can(user.permissions, 'incoming_letters', 'create') && <IncomingDialog today={jakartaDay(new Date())} />} />
      <form className="mb-3 flex gap-2" action="/admin/letters/incoming">
        {sp.status && <input type="hidden" name="status" value={sp.status} />}
        <div className="relative flex-1"><Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-soft" /><Input name="q" defaultValue={sp.q} placeholder="Cari nomor, asal, perihal" className="pl-10" aria-label="Cari surat masuk" /></div>
        <Button type="submit" variant="secondary">Cari</Button>
      </form>
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        <Link href={link({ status: undefined, page: undefined })} className={chip(!sp.status)}>Semua</Link>
        <Link href={link({ status: 'open', page: undefined })} className={chip(sp.status === 'open')}>Belum selesai</Link>
        {Object.entries(INCOMING_STATUS).map(([k, v]) => <Link key={k} href={link({ status: k, page: undefined })} className={chip(sp.status === k)}>{v.label}</Link>)}
      </div>
      {!data?.length ? <EmptyState title="Belum ada surat masuk" /> : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-line bg-ivory text-xs uppercase tracking-wider text-ink-soft"><tr><th className="px-4 py-3">No. agenda</th><th className="px-4 py-3">Diterima</th><th className="px-4 py-3">Asal</th><th className="px-4 py-3">Perihal</th><th className="px-4 py-3">Status</th></tr></thead>
            <tbody className="divide-y divide-line">{data.map((l) => {
              const st = INCOMING_STATUS[l.status]; const nat = LETTER_NATURE[l.nature]
              return (
                <tr key={l.id} className="hover:bg-ivory">
                  <td className="px-4 py-3"><Link href={`/admin/letters/incoming/${l.id}`} className="font-mono font-semibold text-forest hover:underline">{l.number}</Link></td>
                  <td className="whitespace-nowrap px-4 py-3">{formatDate(l.received_date, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                  <td className="px-4 py-3">{l.sender}{l.letter_number && <p className="text-xs text-ink-soft">{l.letter_number}</p>}</td>
                  <td className="px-4 py-3"><Link href={`/admin/letters/incoming/${l.id}`} className="hover:underline">{l.subject}</Link>{l.nature !== 'biasa' && <Badge variant={nat.variant} className="ml-2">{nat.label}</Badge>}</td>
                  <td className="px-4 py-3"><Badge variant={st.variant}>{st.label}</Badge></td>
                </tr>
              )
            })}</tbody>
          </table>
        </div>
      )}
      <div className="mt-5 flex items-center justify-between text-sm text-ink-soft"><span>{total} surat</span>
        <div className="flex gap-2">{page > 1 && <Button asChild size="sm" variant="secondary"><Link href={link({ page: String(page - 1) })}>Sebelumnya</Link></Button>}{page * PER < total && <Button asChild size="sm" variant="secondary"><Link href={link({ page: String(page + 1) })}>Berikutnya</Link></Button>}</div></div>
    </>
  )
}
