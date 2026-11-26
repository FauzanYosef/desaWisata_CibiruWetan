import Link from 'next/link'
import { ArrowRight, Clock3, FileClock, Hash, MessageSquare, ScrollText, ShieldCheck } from 'lucide-react'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { ACTIONS, ACTION_LABELS, can } from '@/lib/permissions'
import { ROLE_INTRO, SMDW_WORKSPACE } from '@/config/smdw'
import { modules, hasStatus } from '@/features/cms/modules'
import { adminNav } from '@/config/admin-nav'
import { PageHeader } from '@/components/admin/page-header'
import { Badge } from '@/components/ui/badge'
import { formatDate, jakartaDay } from '@/lib/utils'
import { rp } from '@/features/finance/schema'

const ACTION_LABEL: Record<string, string> = { insert: 'menambah', update: 'mengubah', delete: 'menghapus', soft_delete: 'memindahkan ke sampah', restore: 'memulihkan' }

export default async function DashboardPage() {
  const user = await requirePermission('dashboard', 'read')
  const supabase = await createClient()
  const mods = modules.filter((m) => hasStatus(m) && can(user.permissions, m.permission, 'read') && ['destinations', 'experiences', 'packages', 'umkm', 'culinary', 'homestays', 'articles', 'galleries'].includes(m.key))
  const workspace = SMDW_WORKSPACE.filter((m) => can(user.permissions, m.key, 'read'))
  const [kpis, office] = await Promise.all([financeKpis(supabase, user.permissions), officeKpis(supabase, user.permissions, user.id)])
  const iconFor = (perm: string) => adminNav.flatMap((g) => g.items).find((i) => i.permission === perm)?.icon

  const [counts, newMessages, pending, logs] = await Promise.all([
    Promise.all(mods.map(async (m) => {
      const base = () => supabase.from(m.table).select('id', { count: 'exact', head: true }).is('deleted_at', null)
      const [pub, draft] = await Promise.all([base().eq('status', 'published'), base().in('status', ['draft', 'review'])])
      return { m, pub: pub.count ?? 0, draft: draft.count ?? 0 }
    })),
    can(user.permissions, 'messages', 'read') ? supabase.from('contact_messages').select('id', { count: 'exact', head: true }).eq('status', 'new').is('deleted_at', null) : Promise.resolve({ count: null }),
    can(user.permissions, 'articles', 'publish')
      ? supabase.from('articles').select('id,title', { count: 'exact' }).eq('status', 'review').is('deleted_at', null).limit(5)
      : Promise.resolve({ count: null, data: null }),
    can(user.permissions, 'logs', 'read') ? supabase.from('activity_logs').select('id,user_email,action,table_name,summary,created_at').order('created_at', { ascending: false }).limit(8) : Promise.resolve({ data: null }),
  ])

  return (
    <>
      <PageHeader title={`Halo, ${user.fullName?.split(' ')[0] || 'Pengelola'}`} description={`Anda masuk sebagai ${user.roleName ?? 'pengguna tanpa role'}.`} />
      {user.permissions.length === 0 && <p role="alert" className="mb-6 rounded-xl bg-amber-50 px-4 py-3 text-amber-900">Akun Anda belum diberi role. Minta Super Admin untuk menetapkan role.</p>}

      {workspace.length > 0 && (
        <section aria-labelledby="ruang-kerja" className="mb-8 rounded-2xl border border-line bg-white p-6">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="ruang-kerja" className="flex items-center gap-2 font-semibold text-forest"><ShieldCheck className="size-4" />Ruang kerja {user.roleName}</h2>
              {user.roleKey && ROLE_INTRO[user.roleKey] && <p className="mt-1 max-w-2xl text-sm text-ink-soft">{ROLE_INTRO[user.roleKey]}</p>}
            </div>
            <Badge variant="sand">Sistem Manajemen Desa Wisata</Badge>
          </div>
          {office.todo.length > 0 && (
            <div className="mb-5">
              <h3 className="mb-2 text-xs font-bold uppercase tracking-[0.15em] text-amber-800">Perlu tindakan Anda</h3>
              <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {office.todo.map((k) => (
                  <li key={k.label}><Link href={k.href!} className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-950 transition hover:shadow-soft">
                    <span className="text-sm font-medium">{k.label}</span><span className="font-display text-3xl">{k.value}</span></Link></li>
                ))}
              </ul>
            </div>
          )}
          {[...kpis, ...office.stats].length > 0 && (
            <dl className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[...kpis, ...office.stats].map((k) => (
                <div key={k.label} className="rounded-xl bg-ivory p-4">
                  <dt className="text-sm text-ink-soft">{k.label}</dt>
                  <dd className="mt-1 font-display text-2xl text-forest">{k.href ? <Link href={k.href} className="hover:underline">{k.value}</Link> : k.value}</dd>
                </div>
              ))}
            </dl>
          )}
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {workspace.map((m) => (
              <li key={m.key} className={`relative rounded-xl border border-line p-4 ${m.href ? 'transition hover:border-leaf hover:shadow-soft' : ''}`}>
                <div className="flex items-start gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-forest-50 text-forest"><m.icon className="size-[18px]" /></span>
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">{m.href ? <Link href={m.href} className="after:absolute after:inset-0 hover:text-forest">{m.label}</Link> : m.label}</p>
                    <p className="text-sm text-ink-soft">{m.description}</p>
                    <p className="mt-2 text-xs text-ink-soft">Hak Anda: {ACTIONS.filter((a) => can(user.permissions, m.key, a)).map((a) => ACTION_LABELS[a]).join(' · ')}</p>
                    {!m.href && <Badge variant="outline" className="mt-2">Dibangun di tahap {m.phase}</Badge>}
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {(can(user.permissions, 'numbering', 'read') || can(user.permissions, 'logs', 'read')) && (
            <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-5">
              {can(user.permissions, 'numbering', 'read') && <Link href="/admin/numbering" className="inline-flex min-h-10 items-center gap-2 rounded-full bg-forest-50 px-4 text-sm font-semibold text-forest hover:bg-sage-100"><Hash className="size-4" />Penomoran Dokumen</Link>}
              {can(user.permissions, 'logs', 'read') && <Link href="/admin/logs" className="inline-flex min-h-10 items-center gap-2 rounded-full bg-forest-50 px-4 text-sm font-semibold text-forest hover:bg-sage-100"><ScrollText className="size-4" />Audit Log</Link>}
            </div>
          )}
        </section>
      )}

      {counts.length > 0 && <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {counts.map(({ m, pub, draft }) => {
          const Icon = iconFor(m.permission)
          return (
            <Link key={m.key} href={`/admin/${m.key}`} className="group rounded-2xl border border-line bg-white p-5 transition hover:shadow-soft">
              <div className="flex items-center justify-between">{Icon && <span className="flex size-10 items-center justify-center rounded-full bg-forest-50 text-forest"><Icon className="size-5" /></span>}<ArrowRight className="size-4 text-ink-soft transition group-hover:translate-x-1" /></div>
              <p className="mt-4 text-sm text-ink-soft">{m.label}</p>
              <p className="font-display text-4xl text-forest">{pub}<span className="ml-2 text-base font-sans text-ink-soft">terbit</span></p>
              {draft > 0 && <Badge variant="review" className="mt-2">{draft} draft/review</Badge>}
            </Link>
          )
        })}
      </div>}

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        {logs.data && <section className="rounded-2xl border border-line bg-white p-6 lg:col-span-2">
          <h2 className="mb-4 flex items-center gap-2 font-semibold text-forest"><Clock3 className="size-4" />Aktivitas terbaru</h2>
          {logs.data && logs.data.length > 0 ? (
            <ul className="divide-y divide-line">{logs.data.map((l) => <li key={l.id} className="flex flex-wrap items-baseline justify-between gap-2 py-3 text-sm"><span><strong>{l.user_email ?? 'Sistem'}</strong> {ACTION_LABEL[l.action] ?? l.action} <em className="not-italic text-ink-soft">{l.table_name}</em> · {l.summary}</span><time className="text-xs text-ink-soft" dateTime={l.created_at}>{formatDate(l.created_at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time></li>)}</ul>
          ) : <p className="text-sm text-ink-soft">Belum ada aktivitas.</p>}
        </section>}
        <div className="space-y-6">
          {newMessages.count !== null && (
            <Link href="/admin/messages" className="block rounded-2xl bg-forest p-6 text-white transition hover:bg-forest-700"><MessageSquare className="size-6 text-sage" /><p className="mt-3 font-display text-4xl">{newMessages.count}</p><p className="text-white/75">pesan baru dari pengunjung</p></Link>
          )}
          {pending.data && (
            <section className="rounded-2xl border border-line bg-white p-6"><h2 className="mb-3 flex items-center gap-2 font-semibold text-forest"><FileClock className="size-4" />Menunggu review</h2>
              {pending.data.length ? <ul className="space-y-2 text-sm">{pending.data.map((a) => <li key={a.id}><Link href={`/admin/articles/${a.id}`} className="hover:underline">{a.title}</Link></li>)}</ul> : <p className="text-sm text-ink-soft">Tidak ada artikel menunggu review.</p>}
            </section>
          )}
        </div>
      </div>
    </>
  )
}

type Kpi = { label: string; value: string; href?: string }

/** Ringkasan cepat sesuai hak akses (Spesifikasi SMDW §3: kartu ringkasan per role). */
async function financeKpis(supabase: Awaited<ReturnType<typeof createClient>>, perms: string[]): Promise<Kpi[]> {
  const today = jakartaDay(new Date())
  const monthStart = `${today.slice(0, 7)}-01`
  const in7 = new Date(Date.now() + 7 * 86400_000).toISOString()
  const [bal, month, open, ag] = await Promise.all([
    can(perms, 'cash', 'read') ? supabase.from('cash_balances').select('balance') : Promise.resolve({ data: null }),
    can(perms, 'cash', 'read') ? supabase.from('cash_transactions').select('direction,amount').gte('tx_date', monthStart) : Promise.resolve({ data: null }),
    can(perms, 'sales', 'read') ? supabase.from('invoices').select('total,paid_amount').in('status', ['unpaid', 'partial']) : Promise.resolve({ data: null }),
    can(perms, 'agendas', 'read') ? supabase.from('agendas').select('id', { count: 'exact', head: true }).neq('status', 'dibatalkan').gte('starts_at', `${today}T00:00:00+07:00`).lt('starts_at', in7) : Promise.resolve({ count: null }),
  ])
  const k: Kpi[] = []
  if (bal.data) k.push({ label: 'Saldo kas', value: rp(bal.data.reduce((s, r) => s + Number(r.balance), 0)), href: '/admin/cash' })
  if (month.data) {
    const sum = (d: string) => month.data!.filter((r) => r.direction === d).reduce((s, r) => s + Number(r.amount), 0)
    k.push({ label: 'Kas masuk bulan ini', value: rp(sum('in')) }, { label: 'Kas keluar bulan ini', value: rp(sum('out')) })
  }
  if (open.data) k.push({ label: `Belum lunas (${open.data.length} invoice)`, value: rp(open.data.reduce((s, r) => s + Number(r.total) - Number(r.paid_amount), 0)), href: '/admin/sales?status=unpaid' })
  if (ag.count !== null && ag.count !== undefined) k.push({ label: 'Agenda 7 hari ke depan', value: String(ag.count), href: '/admin/agendas' })
  return k
}

/** Persetujuan, disposisi, surat, aset, arsip — kartu "perlu tindakan" & ringkasan (Spesifikasi SMDW §3, §7). */
async function officeKpis(supabase: Awaited<ReturnType<typeof createClient>>, perms: string[], uid: string): Promise<{ todo: Kpi[]; stats: Kpi[] }> {
  const today = jakartaDay(new Date())
  const monthStart = `${today.slice(0, 7)}-01`
  const in30 = new Date(Date.parse(`${today}T00:00:00Z`) + 30 * 86_400_000).toISOString().slice(0, 10)
  const count = (q: PromiseLike<{ count: number | null }>) => q
  const none = Promise.resolve({ count: null as number | null })
  const head = { count: 'exact' as const, head: true }
  const [approvePur, approveOut, payPur, myDisp, myPur, incOpen, incMonth, outMonth, assets, expiring] = await Promise.all([
    can(perms, 'purchases', 'approve') ? count(supabase.from('purchase_requests').select('id', head).eq('status', 'diajukan')) : none,
    can(perms, 'outgoing_letters', 'approve') ? count(supabase.from('outgoing_letters').select('id', head).eq('status', 'menunggu')) : none,
    can(perms, 'purchases', 'update') ? count(supabase.from('purchase_requests').select('id', head).eq('status', 'disetujui')) : none,
    count(supabase.from('dispositions').select('id', head).eq('assignee_id', uid).neq('status', 'selesai')),
    can(perms, 'purchases', 'create') ? count(supabase.from('purchase_requests').select('id', head).eq('created_by', uid).eq('status', 'dibayar')) : none,
    can(perms, 'incoming_letters', 'read') ? count(supabase.from('incoming_letters').select('id', head).is('deleted_at', null).in('status', ['menunggu', 'didisposisikan', 'proses'])) : none,
    can(perms, 'incoming_letters', 'read') ? count(supabase.from('incoming_letters').select('id', head).is('deleted_at', null).gte('received_date', monthStart)) : none,
    can(perms, 'outgoing_letters', 'read') ? count(supabase.from('outgoing_letters').select('id', head).neq('status', 'dibatalkan').gte('created_at', `${monthStart}T00:00:00+07:00`)) : none,
    can(perms, 'assets', 'read') ? count(supabase.from('assets').select('id', head).eq('status', 'aktif')) : none,
    can(perms, 'archives', 'read') ? count(supabase.from('document_archives').select('id', head).is('deleted_at', null).not('valid_until', 'is', null).lte('valid_until', in30)) : none,
  ])
  const todo: Kpi[] = []
  if (approvePur.count) todo.push({ label: 'Pengajuan pembelian menunggu persetujuan', value: String(approvePur.count), href: '/admin/purchases?tab=diajukan' })
  if (approveOut.count) todo.push({ label: 'Surat keluar menunggu persetujuan', value: String(approveOut.count), href: '/admin/letters/outgoing?status=menunggu' })
  if (payPur.count) todo.push({ label: 'Pengajuan disetujui, siap dibayar', value: String(payPur.count), href: '/admin/purchases?tab=disetujui' })
  if (myDisp.count) todo.push({ label: 'Disposisi untuk Anda', value: String(myDisp.count), href: '/admin/dispositions?mine=1' })
  if (myPur.count) todo.push({ label: 'Barang sudah dibayar, konfirmasi penerimaan', value: String(myPur.count), href: '/admin/purchases?mine=1&tab=aktif' })
  if (expiring.count) todo.push({ label: 'Dokumen arsip habis ≤ 30 hari', value: String(expiring.count), href: '/admin/archives?exp=1' })
  const stats: Kpi[] = []
  if (incMonth.count !== null) stats.push({ label: 'Surat masuk bulan ini', value: String(incMonth.count), href: '/admin/letters/incoming' })
  if (incOpen.count !== null) stats.push({ label: 'Surat masuk belum selesai', value: String(incOpen.count), href: '/admin/letters/incoming?status=open' })
  if (outMonth.count !== null) stats.push({ label: 'Surat keluar bulan ini', value: String(outMonth.count), href: '/admin/letters/outgoing' })
  if (assets.count !== null) stats.push({ label: 'Aset aktif', value: String(assets.count), href: '/admin/assets' })
  return { todo, stats }
}
