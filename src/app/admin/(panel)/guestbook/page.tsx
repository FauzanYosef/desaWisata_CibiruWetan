import Link from 'next/link'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { can } from '@/lib/permissions'
import { formatDate, jakartaDay } from '@/lib/utils'
import { PageHeader } from '@/components/admin/page-header'
import { EmptyState } from '@/components/shared/states'
import { DeleteGuestButton, GuestDialog, type GuestRow } from '@/components/admin/office/records-tools'

export default async function GuestbookPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const user = await requirePermission('guestbook', 'read')
  const sp = await searchParams
  const today = jakartaDay(new Date())
  const month = /^\d{4}-\d{2}$/.test(sp.month ?? '') ? sp.month! : today.slice(0, 7)
  const [y, mo] = month.split('-').map(Number)
  const next = `${mo === 12 ? y + 1 : y}-${String(mo === 12 ? 1 : mo + 1).padStart(2, '0')}`
  const prev = `${mo === 1 ? y - 1 : y}-${String(mo === 1 ? 12 : mo - 1).padStart(2, '0')}`
  const supabase = await createClient()
  const [{ data }, invoices] = await Promise.all([
    supabase.from('guestbook_entries').select('id,visit_date,name,institution,city,phone,visitors,purpose,notes,invoice_id,invoices(number)').gte('visit_date', `${month}-01`).lt('visit_date', `${next}-01`).order('visit_date', { ascending: false }).order('created_at', { ascending: false }),
    can(user.permissions, 'sales', 'read') && can(user.permissions, 'guestbook', 'create')
      ? supabase.from('invoices').select('id,number,addressed_to').neq('status', 'cancelled').order('visit_date', { ascending: false }).limit(100)
      : Promise.resolve({ data: [] as { id: string; number: string; addressed_to: string }[] }),
  ])
  const invOpts = (invoices.data ?? []).map((i) => ({ id: i.id, label: `${i.number} — ${i.addressed_to}` }))
  const total = (data ?? []).reduce((s, g) => s + g.visitors, 0)
  const label = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`))

  return (
    <>
      <PageHeader title="Buku Tamu & Kunjungan" crumbs={[{ label: 'Buku Tamu' }]} description="Catatan tamu dan rombongan yang berkunjung — sumber data kunjungan untuk laporan Pimpinan."
        actions={can(user.permissions, 'guestbook', 'create') && <GuestDialog today={today} invoices={invOpts} />} />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm">
          <Link href={`/admin/guestbook?month=${prev}`} className="rounded-full border border-line bg-white px-3 py-1 text-forest">‹</Link>
          <span className="min-w-36 text-center font-semibold capitalize text-forest">{label}</span>
          {next <= today.slice(0, 7) ? <Link href={`/admin/guestbook?month=${next}`} className="rounded-full border border-line bg-white px-3 py-1 text-forest">›</Link> : <span className="w-8" />}
        </div>
        <p className="text-sm text-ink-soft"><span className="font-display text-2xl text-forest">{total}</span> pengunjung · {data?.length ?? 0} catatan</p>
      </div>
      {!data?.length ? <EmptyState title="Belum ada kunjungan bulan ini" /> : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-line bg-ivory text-xs uppercase tracking-wider text-ink-soft"><tr><th className="px-4 py-3">Tanggal</th><th className="px-4 py-3">Tamu</th><th className="px-4 py-3">Asal</th><th className="px-4 py-3 text-right">Orang</th><th className="px-4 py-3">Keperluan</th><th className="px-4 py-3" /></tr></thead>
            <tbody className="divide-y divide-line">{data.map((g) => {
              const inv = (Array.isArray(g.invoices) ? g.invoices[0] : g.invoices) as { number: string } | null
              return (
                <tr key={g.id} className="align-top">
                  <td className="whitespace-nowrap px-4 py-3">{formatDate(g.visit_date, { day: 'numeric', month: 'short' })}</td>
                  <td className="px-4 py-3"><p className="font-medium">{g.name}</p>{g.institution && <p className="text-xs text-ink-soft">{g.institution}</p>}</td>
                  <td className="px-4 py-3">{g.city ?? '—'}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{g.visitors}</td>
                  <td className="px-4 py-3">{g.purpose ?? '—'}{inv && g.invoice_id && <Link href={`/admin/sales/${g.invoice_id}`} className="ml-2 font-mono text-xs text-leaf hover:underline">{inv.number}</Link>}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">{can(user.permissions, 'guestbook', 'update') && <GuestDialog guest={g as GuestRow} today={today} invoices={invOpts} />}{can(user.permissions, 'guestbook', 'delete') && <DeleteGuestButton id={g.id} label={g.name} />}</td>
                </tr>
              )
            })}</tbody>
          </table>
        </div>
      )}
    </>
  )
}
