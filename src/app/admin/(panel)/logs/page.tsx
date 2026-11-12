import Link from 'next/link'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/admin/page-header'
import { EmptyState } from '@/components/shared/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatDate } from '@/lib/utils'

const PER = 25
const tone: Record<string, 'published' | 'review' | 'danger' | 'default'> = { insert: 'published', update: 'review', delete: 'danger', soft_delete: 'danger', restore: 'default' }

export default async function LogsPage({ searchParams }: { searchParams: Promise<{ page?: string; table?: string }> }) {
  await requirePermission('logs', 'read')
  const sp = await searchParams
  const page = Math.max(1, Number(sp.page) || 1)
  const supabase = await createClient()
  let q = supabase.from('activity_logs').select('*', { count: 'exact' })
  if (sp.table) q = q.eq('table_name', sp.table)
  const { data, count } = await q.order('created_at', { ascending: false }).range((page - 1) * PER, page * PER - 1)
  const total = count ?? 0
  return (
    <>
      <PageHeader title="Activity Logs" description="Jejak perubahan konten, dicatat otomatis oleh database (tidak dapat diubah dari aplikasi)." crumbs={[{ label: 'Activity Logs' }]} />
      {!data?.length ? <EmptyState title="Belum ada aktivitas" /> : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-line bg-ivory text-xs uppercase tracking-wider text-ink-soft"><tr><th className="px-4 py-3">Waktu</th><th className="px-4 py-3">Pengguna</th><th className="px-4 py-3">Aksi</th><th className="px-4 py-3">Tabel</th><th className="px-4 py-3">Data</th></tr></thead>
            <tbody className="divide-y divide-line">{data.map((l) => <tr key={l.id}><td className="whitespace-nowrap px-4 py-3 text-ink-soft">{formatDate(l.created_at, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</td><td className="px-4 py-3">{l.user_email ?? 'Sistem'}</td><td className="px-4 py-3"><Badge variant={tone[l.action] ?? 'default'}>{l.action}</Badge></td><td className="px-4 py-3"><Link href={`/admin/logs?table=${l.table_name}`} className="hover:underline">{l.table_name}</Link></td><td className="px-4 py-3 text-ink-soft">{l.summary}</td></tr>)}</tbody>
          </table>
        </div>
      )}
      <div className="mt-5 flex items-center justify-between text-sm text-ink-soft"><span>{total} entri</span>
        <div className="flex gap-2">{page > 1 && <Button asChild size="sm" variant="secondary"><Link href={`/admin/logs?page=${page - 1}${sp.table ? `&table=${sp.table}` : ''}`}>Sebelumnya</Link></Button>}{page * PER < total && <Button asChild size="sm" variant="secondary"><Link href={`/admin/logs?page=${page + 1}${sp.table ? `&table=${sp.table}` : ''}`}>Berikutnya</Link></Button>}</div></div>
    </>
  )
}
