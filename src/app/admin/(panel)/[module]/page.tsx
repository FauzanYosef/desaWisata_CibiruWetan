import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Plus } from 'lucide-react'
import { Suspense } from 'react'
import { getModule, hasSoftDelete, hasStatus, modules } from '@/features/cms/modules'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { can } from '@/lib/permissions'
import { PageHeader } from '@/components/admin/page-header'
import { DataTable } from '@/components/admin/data-table'
import { ListToolbar } from '@/components/admin/list-toolbar'
import { EmptyState } from '@/components/shared/states'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const PER_PAGE = 15

export default async function ModuleListPage({ params, searchParams }: { params: Promise<{ module: string }>; searchParams: Promise<{ q?: string; status?: string; page?: string; trash?: string }> }) {
  const { module: key } = await params
  const m = getModule(key)
  if (!m) notFound()
  const user = await requirePermission(m.permission, 'read')
  const sp = await searchParams
  const page = Math.max(1, Number(sp.page) || 1)
  const trash = sp.trash === '1' && hasSoftDelete(m)
  const supabase = await createClient()

  let q = supabase.from(m.table).select('*', { count: 'exact' })
  if (hasSoftDelete(m)) q = trash ? q.not('deleted_at', 'is', null) : q.is('deleted_at', null)
  if (hasStatus(m) && sp.status) q = q.eq('status', sp.status)
  if (sp.q) { const term = sp.q.replace(/[%_,()]/g, ' ').trim(); if (term) q = q.or(m.searchColumns.map((c) => `${c}.ilike.%${term}%`).join(',')) }
  const order = m.orderBy ?? { column: 'created_at', ascending: false }
  const { data, count, error } = await q.order(order.column, { ascending: order.ascending ?? false }).range((page - 1) * PER_PAGE, page * PER_PAGE - 1)
  const rows = (data as (Record<string, unknown> & { id: string })[]) ?? []

  // label untuk kolom relasi
  const relationLabels: Record<string, Record<string, string>> = {}
  await Promise.all(m.columns.filter((c) => c.kind === 'relation').map(async (c) => {
    const rel = m.fields.find((f) => f.name === c.key)?.relation
    const ids = [...new Set(rows.map((r) => r[c.key]).filter(Boolean))] as string[]
    if (!rel || !ids.length) return
    const { data: lab } = await supabase.from(rel.table).select(`id, ${rel.labelColumn}`).in('id', ids)
    relationLabels[c.key] = Object.fromEntries(((lab as unknown as Record<string, string>[]) ?? []).map((l) => [l.id, l[rel.labelColumn]]))
  }))

  const total = count ?? 0
  const pages = Math.max(1, Math.ceil(total / PER_PAGE))
  const href = (p: number) => { const n = new URLSearchParams(); for (const [k, v] of Object.entries({ ...sp, page: p > 1 ? String(p) : '' })) if (v) n.set(k, v); return `/admin/${m.key}${n.size ? `?${n}` : ''}` }
  const siblings = modules.filter((s) => s.permission === m.permission && s.key !== m.key)

  return (
    <>
      <PageHeader title={m.label} description={m.description} crumbs={[{ label: m.label }]}
        actions={can(user.permissions, m.permission, 'create') && <Button asChild><Link href={`/admin/${m.key}/new`}><Plus />Tambah {m.singular}</Link></Button>} />
      {siblings.length > 0 && <div className="mb-4 flex gap-2">{[m, ...siblings].map((s) => <Link key={s.key} href={`/admin/${s.key}`} className={cn('rounded-full px-4 py-2 text-sm font-semibold', s.key === m.key ? 'bg-forest text-white' : 'bg-white text-forest hover:bg-forest-50')}>{s.label}</Link>)}</div>}
      <Suspense><ListToolbar hasStatus={hasStatus(m)} softDelete={hasSoftDelete(m)} /></Suspense>
      {error ? <EmptyState title="Gagal memuat data" description={error.message} />
        : rows.length === 0 ? <EmptyState title={trash ? 'Sampah kosong' : sp.q || sp.status ? 'Tidak ada hasil' : `Belum ada ${m.singular.toLowerCase()}`} description={sp.q || sp.status ? 'Ubah kata kunci atau filter.' : 'Mulai dengan menambahkan data pertama.'}
            action={!trash && !sp.q && can(user.permissions, m.permission, 'create') ? <Button asChild><Link href={`/admin/${m.key}/new`}><Plus />Tambah {m.singular}</Link></Button> : undefined} />
        : <DataTable moduleKey={m.key} rows={rows} columns={m.columns} titleField={m.titleField} relationLabels={relationLabels} hasStatus={hasStatus(m)} softDelete={hasSoftDelete(m)} trash={trash}
            supportsFeatured={m.fields.some((f) => f.name === 'is_featured')} can={{ update: can(user.permissions, m.permission, 'update'), delete: can(user.permissions, m.permission, 'delete'), publish: can(user.permissions, m.permission, 'publish') }} />}
      {total > PER_PAGE && (
        <nav aria-label="Paginasi" className="mt-5 flex items-center justify-between text-sm text-ink-soft">
          <span>{total} data · halaman {page} dari {pages}</span>
          <div className="flex gap-2">
            {page > 1 && <Button asChild size="sm" variant="secondary"><Link href={href(page - 1)}>Sebelumnya</Link></Button>}
            {page < pages && <Button asChild size="sm" variant="secondary"><Link href={href(page + 1)}>Berikutnya</Link></Button>}
          </div>
        </nav>
      )}
    </>
  )
}
