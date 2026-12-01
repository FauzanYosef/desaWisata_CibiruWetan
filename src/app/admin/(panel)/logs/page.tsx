import Link from 'next/link'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/admin/page-header'
import { EmptyState } from '@/components/shared/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ROLE_LABELS } from '@/lib/permissions'
import { formatDate } from '@/lib/utils'

const PER = 25
const tone: Record<string, 'published' | 'review' | 'danger' | 'default'> = { insert: 'published', update: 'review', delete: 'danger', soft_delete: 'danger', restore: 'default', export: 'default' }
const ACTION: Record<string, string> = { insert: 'Tambah', update: 'Ubah', delete: 'Hapus', soft_delete: 'Ke sampah', restore: 'Pulihkan', export: 'Ekspor' }
const TABLE: Record<string, string> = {
  role_permissions: 'Hak akses role', roles: 'Role', profiles: 'Pengguna', number_sequences: 'Format penomoran', number_counters: 'Nomor terakhir',
  website_settings: 'Pengaturan', page_sections: 'Homepage', navigation_items: 'Menu navigasi', articles: 'Artikel', destinations: 'Destinasi',
  tourism_experiences: 'Pengalaman', tourism_packages: 'Paket wisata', events: 'Agenda', media: 'Media', galleries: 'Galeri',
}
const show = (v: unknown) => v === null || v === undefined || v === '' ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v)

type Change = Record<string, { old?: unknown; new?: unknown } | unknown>
const keep = (sp: Record<string, string | undefined>, patch: Record<string, string | number | undefined>) => {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries({ ...sp, ...patch })) if (v !== undefined && v !== '') q.set(k, String(v))
  return `/admin/logs?${q}`
}

export default async function LogsPage({ searchParams }: { searchParams: Promise<{ page?: string; table?: string; role?: string }> }) {
  await requirePermission('logs', 'read')
  const sp = await searchParams
  const page = Math.max(1, Number(sp.page) || 1)
  const supabase = await createClient()
  let q = supabase.from('activity_logs').select('*', { count: 'exact' })
  if (sp.table && /^[a-z_]+$/.test(sp.table)) q = q.eq('table_name', sp.table)
  if (sp.role && /^[a-z_]+$/.test(sp.role)) q = q.eq('actor_role', sp.role)
  const { data, count } = await q.order('created_at', { ascending: false }).range((page - 1) * PER, page * PER - 1)
  const total = count ?? 0
  const filters = [sp.table && `Data: ${TABLE[sp.table] ?? sp.table}`, sp.role && `Role: ${ROLE_LABELS[sp.role] ?? sp.role}`].filter(Boolean)

  return (
    <>
      <PageHeader title="Audit Log" crumbs={[{ label: 'Audit Log' }]}
        description="Jejak setiap perubahan: siapa, kapan, role apa, dan nilai lama → baru. Dicatat otomatis oleh database dan tidak dapat diubah atau dihapus dari aplikasi." />
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-ink-soft">Saring role:</span>
        {Object.entries(ROLE_LABELS).map(([k, v]) => <Link key={k} href={keep(sp, { role: sp.role === k ? undefined : k, page: undefined })} aria-current={sp.role === k ? 'true' : undefined}
          className={`rounded-full border px-3 py-1 ${sp.role === k ? 'border-forest bg-forest text-white' : 'border-line bg-white text-forest hover:bg-forest-50'}`}>{v}</Link>)}
        {filters.length > 0 && <Link href="/admin/logs" className="ml-1 text-leaf underline">Hapus saringan ({filters.join(', ')})</Link>}
      </div>
      {!data?.length ? <EmptyState title="Belum ada aktivitas" /> : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="border-b border-line bg-ivory text-xs uppercase tracking-wider text-ink-soft"><tr><th className="px-4 py-3">Waktu</th><th className="px-4 py-3">Pengguna</th><th className="px-4 py-3">Aksi</th><th className="px-4 py-3">Data</th><th className="px-4 py-3">Keterangan & perubahan</th></tr></thead>
            <tbody className="divide-y divide-line">{data.map((l) => {
              const changes = (l.changes ?? null) as Change | null
              const entries = changes ? Object.entries(changes) : []
              const isDiff = entries.length > 0 && entries.every(([, v]) => v !== null && typeof v === 'object' && ('old' in (v as object) || 'new' in (v as object)))
              return (
                <tr key={l.id} className="align-top">
                  <td className="whitespace-nowrap px-4 py-3 text-ink-soft">{formatDate(l.created_at, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>
                  <td className="px-4 py-3"><p>{l.user_email ?? 'Sistem'}</p>{l.actor_role === 'super_admin' ? <Badge variant="demo" className="mt-1">Super Admin</Badge> : l.actor_role && <p className="mt-0.5 text-xs text-ink-soft">{ROLE_LABELS[l.actor_role] ?? l.actor_role}</p>}</td>
                  <td className="px-4 py-3"><Badge variant={tone[l.action] ?? 'default'}>{ACTION[l.action] ?? l.action}</Badge></td>
                  <td className="px-4 py-3"><Link href={keep(sp, { table: l.table_name, page: undefined })} className="hover:underline">{TABLE[l.table_name] ?? l.table_name}</Link></td>
                  <td className="px-4 py-3">
                    <p className="text-ink-soft">{l.summary}</p>
                    {entries.length > 0 && (
                      <details className="mt-1.5">
                        <summary className="cursor-pointer text-xs font-semibold text-leaf">{isDiff ? `${entries.length} kolom berubah` : 'Data yang dihapus'}</summary>
                        <dl className="mt-2 space-y-1 rounded-lg bg-ivory p-3 font-mono text-xs">
                          {entries.map(([k, v]) => <div key={k} className="break-all"><dt className="inline font-semibold text-forest">{k}: </dt>
                            <dd className="inline">{isDiff ? <><span className="text-red-700 line-through decoration-red-700/40">{show((v as { old?: unknown }).old)}</span> → <span className="text-forest">{show((v as { new?: unknown }).new)}</span></> : show(v)}</dd></div>)}
                        </dl>
                      </details>
                    )}
                  </td>
                </tr>
              )
            })}</tbody>
          </table>
        </div>
      )}
      <div className="mt-5 flex items-center justify-between text-sm text-ink-soft"><span>{total} entri</span>
        <div className="flex gap-2">{page > 1 && <Button asChild size="sm" variant="secondary"><Link href={keep(sp, { page: page - 1 })}>Sebelumnya</Link></Button>}{page * PER < total && <Button asChild size="sm" variant="secondary"><Link href={keep(sp, { page: page + 1 })}>Berikutnya</Link></Button>}</div></div>
    </>
  )
}
