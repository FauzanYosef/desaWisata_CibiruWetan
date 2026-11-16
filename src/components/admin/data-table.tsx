'use client'
import Link from 'next/link'
import { SmartImage } from '@/components/shared/smart-image'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { Archive, Check, Eye, FileEdit, Pencil, RotateCcw, Star, Trash2 } from 'lucide-react'
import type { ColumnSpec } from '@/features/cms/types'
import { deleteEntities, purgeEntities, restoreEntities, setStatus, toggleFeatured } from '@/features/cms/actions'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/dialog'
import { formatDate, formatRupiah } from '@/lib/utils'

type Row = Record<string, unknown> & { id: string }
interface Props {
  moduleKey: string; rows: Row[]; columns: ColumnSpec[]; titleField: string; relationLabels: Record<string, Record<string, string>>
  hasStatus: boolean; softDelete: boolean; trash: boolean; supportsFeatured: boolean
  can: { update: boolean; delete: boolean; publish: boolean }
}

const STATUS_LABEL: Record<string, string> = { draft: 'Draft', review: 'Review', published: 'Terbit', archived: 'Arsip' }

function Cell({ col, row, labels }: { col: ColumnSpec; row: Row; labels: Record<string, string> }) {
  const v = row[col.key]
  switch (col.kind) {
    case 'image': return v ? <SmartImage src={String(v)} alt="" width={44} height={44} sizes="44px" className="size-11 rounded-lg bg-sand object-cover" /> : <span className="block size-11 rounded-lg bg-sand" />
    case 'money': return <>{v == null ? '—' : formatRupiah(Number(v))}</>
    case 'date': return <>{v ? formatDate(String(v), { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}</>
    case 'bool': return <Badge variant={v ? 'published' : 'draft'}>{v ? 'Ya' : 'Tidak'}</Badge>
    case 'relation': return <>{(v && labels[String(v)]) || '—'}</>
    default: return <>{v == null || v === '' ? '—' : String(v)}</>
  }
}

export function DataTable({ moduleKey, rows, columns, titleField, relationLabels, hasStatus, softDelete, trash, supportsFeatured, can }: Props) {
  const router = useRouter()
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [confirm, setConfirm] = useState<null | { kind: 'delete' | 'purge'; ids: string[] }>(null)
  const [, start] = useTransition()
  const allSelected = rows.length > 0 && sel.size === rows.length
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })

  const run = (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) =>
    start(async () => {
      const r = await fn()
      if (r.ok) { toast.success(r.message ?? 'Berhasil'); setSel(new Set()); router.refresh() } else toast.error(r.error)
    })
  const ids = sel.size ? [...sel] : []

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white">
      {sel.size > 0 && (
        <div role="region" aria-label="Aksi massal" className="flex flex-wrap items-center gap-2 border-b border-line bg-forest-50 px-4 py-3">
          <span className="mr-2 text-sm font-semibold text-forest">{sel.size} dipilih</span>
          {trash ? <>
            {can.delete && <Button size="sm" variant="secondary" onClick={() => run(() => restoreEntities(moduleKey, ids))}><RotateCcw />Pulihkan</Button>}
            {can.delete && <Button size="sm" variant="destructive" onClick={() => setConfirm({ kind: 'purge', ids })}><Trash2 />Hapus permanen</Button>}
          </> : <>
            {hasStatus && can.publish && <Button size="sm" variant="secondary" onClick={() => run(() => setStatus(moduleKey, ids, 'published'))}><Check />Terbitkan</Button>}
            {hasStatus && can.update && <Button size="sm" variant="secondary" onClick={() => run(() => setStatus(moduleKey, ids, 'draft'))}><FileEdit />Jadikan draft</Button>}
            {hasStatus && can.publish && <Button size="sm" variant="secondary" onClick={() => run(() => setStatus(moduleKey, ids, 'archived'))}><Archive />Arsipkan</Button>}
            {can.delete && <Button size="sm" variant="destructive" onClick={() => setConfirm({ kind: 'delete', ids })}><Trash2 />Hapus</Button>}
          </>}
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-line bg-ivory text-xs uppercase tracking-wider text-ink-soft">
            <tr>
              <th className="w-12 px-4 py-3"><input type="checkbox" aria-label="Pilih semua" checked={allSelected} onChange={() => setSel(allSelected ? new Set() : new Set(rows.map((r) => r.id)))} className="size-4 accent-[#174C3C]" /></th>
              {columns.map((c) => <th key={c.key} scope="col" className="px-4 py-3 font-semibold">{c.label}</th>)}
              {hasStatus && <th scope="col" className="px-4 py-3 font-semibold">Status</th>}
              <th scope="col" className="px-4 py-3 text-right font-semibold">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-ivory/60">
                <td className="px-4 py-3"><input type="checkbox" aria-label={`Pilih ${String(r[titleField])}`} checked={sel.has(r.id)} onChange={() => toggle(r.id)} className="size-4 accent-[#174C3C]" /></td>
                {columns.map((c, i) => (
                  <td key={c.key} className={i === 0 || c.key === titleField ? 'px-4 py-3 font-medium text-ink' : 'px-4 py-3 text-ink-soft'}>
                    {c.key === titleField && !trash ? <Link href={`/admin/${moduleKey}/${r.id}`} className="hover:text-leaf hover:underline"><Cell col={c} row={r} labels={relationLabels[c.key] ?? {}} /></Link> : <Cell col={c} row={r} labels={relationLabels[c.key] ?? {}} />}
                    {c.key === titleField && r.is_demo ? <Badge variant="demo" className="ml-2">demo</Badge> : null}
                  </td>
                ))}
                {hasStatus && <td className="px-4 py-3"><Badge variant={String(r.status) as 'draft'}>{STATUS_LABEL[String(r.status)] ?? String(r.status)}</Badge>{r.status === 'published' && r.published_at && new Date(String(r.published_at)) > new Date() ? <Badge variant="review" className="ml-1">Terjadwal</Badge> : null}</td>}
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-0.5">
                    {supportsFeatured && !trash && can.update && (
                      <button type="button" aria-label={r.is_featured ? 'Hapus dari unggulan' : 'Jadikan unggulan'} aria-pressed={!!r.is_featured} onClick={() => run(() => toggleFeatured(moduleKey, r.id, !r.is_featured))} className="flex size-9 items-center justify-center rounded-full hover:bg-sand"><Star className={`size-4 ${r.is_featured ? 'fill-amber-400 text-amber-500' : 'text-ink-soft'}`} /></button>
                    )}
                    {!trash && hasStatus && <Button asChild size="icon" variant="ghost" aria-label="Pratinjau"><Link href={`/admin/preview/${moduleKey}/${r.id}`} target="_blank"><Eye /></Link></Button>}
                    {!trash && <Button asChild size="icon" variant="ghost" aria-label="Ubah"><Link href={`/admin/${moduleKey}/${r.id}`}><Pencil /></Link></Button>}
                    {trash && can.delete && <Button size="icon" variant="ghost" aria-label="Pulihkan" onClick={() => run(() => restoreEntities(moduleKey, [r.id]))}><RotateCcw /></Button>}
                    {can.delete && !trash && <Button size="icon" variant="ghost" aria-label="Hapus" className="text-red-700" onClick={() => setConfirm({ kind: 'delete', ids: [r.id] })}><Trash2 /></Button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ConfirmDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)} destructive confirmLabel={confirm?.kind === 'purge' ? 'Hapus permanen' : 'Hapus'}
        title={confirm?.kind === 'purge' ? 'Hapus permanen?' : `Hapus ${confirm?.ids.length ?? 0} data?`}
        description={confirm?.kind === 'purge' ? 'Tindakan ini tidak dapat dibatalkan.' : softDelete ? 'Data dipindahkan ke Sampah dan dapat dipulihkan.' : 'Data akan dihapus dan tidak dapat dipulihkan.'}
        onConfirm={() => { const c = confirm!; setConfirm(null); run(() => (c.kind === 'purge' ? purgeEntities(moduleKey, c.ids) : deleteEntities(moduleKey, c.ids))) }} />
    </div>
  )
}
