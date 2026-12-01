import Link from 'next/link'
import { MapPin, Receipt, Users } from 'lucide-react'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { can } from '@/lib/permissions'
import { formatDate, jakartaDay } from '@/lib/utils'
import { PageHeader } from '@/components/admin/page-header'
import { EmptyState } from '@/components/shared/states'
import { Badge } from '@/components/ui/badge'
import { AGENDA_KINDS, AGENDA_STATUS } from '@/features/finance/schema'
import { AgendaDialog, type AgendaRow } from '@/components/admin/finance/org-tools'

const monthKey = (iso: string) => new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', month: 'long', year: 'numeric' }).format(new Date(iso))
const time = (iso: string) => new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))

export default async function AgendasPage({ searchParams }: { searchParams: Promise<{ past?: string }> }) {
  const user = await requirePermission('agendas', 'read')
  const past = !!(await searchParams).past
  const supabase = await createClient()
  const cutoff = `${jakartaDay(new Date())}T00:00:00+07:00` // awal hari ini (WIB)
  let q = supabase.from('agendas').select('id,title,kind,starts_at,ends_at,location,description,participants,status,invoice_id,reminder_days,invoices(number)')
  q = past ? q.lt('starts_at', cutoff).order('starts_at', { ascending: false }) : q.gte('starts_at', cutoff).order('starts_at')
  const { data } = await q.limit(200)
  const canUpdate = can(user.permissions, 'agendas', 'update')
  const canCancel = can(user.permissions, 'agendas', 'cancel')
  const groups = new Map<string, typeof data>()
  for (const a of data ?? []) { const k = monthKey(a.starts_at); groups.set(k, [...(groups.get(k) ?? []), a]) }
  const chip = (active: boolean) => `rounded-full border px-3 py-1 ${active ? 'border-forest bg-forest text-white' : 'border-line bg-white text-forest'}`

  return (
    <>
      <PageHeader title="Agenda Organisasi" crumbs={[{ label: 'Agenda Organisasi' }]} description="Rapat, kunjungan, pelatihan, studi banding, dan undangan. Kunjungan dari invoice lunas muncul otomatis. Agenda ini internal, terpisah dari Agenda Kegiatan di website."
        actions={can(user.permissions, 'agendas', 'create') && <AgendaDialog canCancel={canCancel} />} />
      <div className="mb-5 flex gap-2 text-sm"><Link href="/admin/agendas" className={chip(!past)}>Mendatang</Link><Link href="/admin/agendas?past=1" className={chip(past)}>Sudah lewat</Link></div>
      {!data?.length ? <EmptyState title={past ? 'Belum ada agenda lampau' : 'Tidak ada agenda mendatang'} /> : (
        <div className="space-y-8">
          {[...groups.entries()].map(([month, items]) => (
            <section key={month}>
              <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.15em] text-leaf">{month}</h2>
              <ul className="space-y-3">
                {(items ?? []).map((a) => {
                  const inv = (Array.isArray(a.invoices) ? a.invoices[0] : a.invoices) as { number: string } | null
                  const d = new Date(a.starts_at)
                  return (
                    <li key={a.id} className={`flex gap-4 rounded-2xl border border-line bg-white p-4 ${a.status === 'dibatalkan' ? 'opacity-60' : ''}`}>
                      <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-forest-50 py-2 text-forest">
                        <span className="font-display text-2xl leading-none">{new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric' }).format(d)}</span>
                        <span className="text-[11px] uppercase">{new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'short' }).format(d)}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2"><Badge variant={a.kind === 'kunjungan' ? 'default' : 'sand'}>{AGENDA_KINDS[a.kind as keyof typeof AGENDA_KINDS]}</Badge>
                          {a.status !== 'terjadwal' && <Badge variant={a.status === 'selesai' ? 'published' : 'archived'}>{AGENDA_STATUS[a.status as keyof typeof AGENDA_STATUS]}</Badge>}</div>
                        <p className={`mt-1 font-semibold text-forest ${a.status === 'dibatalkan' ? 'line-through' : ''}`}>{a.title}</p>
                        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-soft">
                          <span>{time(a.starts_at)}{a.ends_at ? `–${formatDate(a.ends_at, { day: 'numeric', month: 'short' }) === formatDate(a.starts_at, { day: 'numeric', month: 'short' }) ? time(a.ends_at) : formatDate(a.ends_at, { day: 'numeric', month: 'short' })}` : ''} WIB</span>
                          {a.location && <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{a.location}</span>}
                          {a.participants && <span className="inline-flex items-center gap-1"><Users className="size-3.5" />{a.participants} orang</span>}
                          {inv && a.invoice_id && <Link href={`/admin/sales/${a.invoice_id}`} className="inline-flex items-center gap-1 font-mono text-leaf hover:underline"><Receipt className="size-3.5" />{inv.number}</Link>}
                        </p>
                        {a.description && <p className="mt-1 line-clamp-2 text-sm text-ink-soft">{a.description}</p>}
                      </div>
                      {canUpdate && <AgendaDialog agenda={a as AgendaRow} canCancel={canCancel} />}
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  )
}
