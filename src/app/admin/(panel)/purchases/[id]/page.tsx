import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Check, Circle, X } from 'lucide-react'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { getActiveAccounts } from '@/lib/data/finance'
import { can } from '@/lib/permissions'
import { formatDate, jakartaDay } from '@/lib/utils'
import { staffNames } from '@/lib/data/office'
import { PageHeader } from '@/components/admin/page-header'
import { Badge } from '@/components/ui/badge'
import { rp } from '@/features/finance/schema'
import { PURCHASE_METHODS, PURCHASE_STATUS } from '@/features/office/schema'
import { CancelPurchaseButton, DecidePurchase, PayPurchaseDialog, PurchaseDialog, ReceivePurchaseDialog, type PurchaseRow } from '@/components/admin/office/purchase-tools'
import type { CategoryOption } from '@/components/admin/office/asset-tools'
import { FileLink } from '@/components/admin/office/file-link'

export default async function PurchasePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePermission('purchases', 'read')
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const supabase = await createClient()
  const { data: p } = await supabase.from('purchase_requests')
    .select('*, asset_categories(code,name), assets!purchase_requests_asset_fk(id,number,name)')
    .eq('id', id).maybeSingle()
  if (!p) notFound()
  const perms = user.permissions
  const own = p.created_by === user.id
  const [cats, history, accounts, name] = await Promise.all([
    supabase.from('asset_categories').select('id,code,name,is_active').order('sort_order'),
    supabase.from('purchase_approvals').select('decision,note,created_at,decided_by').eq('purchase_id', id).order('created_at'),
    p.status === 'disetujui' && can(perms, 'purchases', 'update') && can(perms, 'expenses', 'create') ? getActiveAccounts() : Promise.resolve([]),
    staffNames(),
  ])
  const categories = (cats.data ?? []) as CategoryOption[]
  const st = PURCHASE_STATUS[p.status]
  const cat = (Array.isArray(p.asset_categories) ? p.asset_categories[0] : p.asset_categories) as { code: string; name: string } | null
  const asset = (Array.isArray(p.assets) ? p.assets[0] : p.assets) as { id: string; number: string; name: string } | null
  const today = jakartaDay(new Date())
  const steps = [
    { label: 'Diajukan', done: true, note: `${name(p.created_by)} · ${formatDate(p.created_at)}` },
    { label: p.status === 'ditolak' ? 'Ditolak Pimpinan' : 'Disetujui Pimpinan', done: !!p.decided_at, failed: p.status === 'ditolak', note: p.decided_at ? `${name(p.decided_by)} · ${formatDate(p.decided_at)}${p.decision_note ? ` — “${p.decision_note}”` : ''}` : null },
    { label: 'Dibayar Bendahara', done: !!p.paid_at, note: p.paid_at ? `${rp(p.paid_amount)} · ${formatDate(p.paid_at)}` : null },
    { label: 'Barang diterima', done: !!p.received_at, note: p.received_at ? `${formatDate(p.received_at)}${p.received_note ? ` — ${p.received_note}` : ''}` : null },
  ]
  const ended = p.status === 'ditolak' || p.status === 'dibatalkan'

  return (
    <>
      <PageHeader title={p.number} crumbs={[{ label: 'Pengajuan Pembelian', href: '/admin/purchases' }, { label: p.number }]} description={p.item_name}
        actions={<Badge variant={st.variant} className="px-3 py-1 text-sm">{st.label}</Badge>} />
      {p.status === 'dibatalkan' && <p role="status" className="mb-6 rounded-xl bg-stone-200 px-4 py-3 text-sm text-stone-700">Dibatalkan {formatDate(p.cancelled_at)}: {p.cancel_reason}</p>}
      <div className="grid gap-6 xl:grid-cols-3">
        <section className="rounded-2xl border border-line bg-white p-6 xl:col-span-2">
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div><dt className="text-ink-soft">Barang</dt><dd className="font-semibold text-forest">{p.item_name}{p.qty > 1 ? ` × ${p.qty}` : ''}</dd></div>
            <div><dt className="text-ink-soft">Harga perkiraan</dt><dd className="font-semibold">{rp(p.est_price)}</dd></div>
            <div><dt className="text-ink-soft">Kategori</dt><dd>{cat ? `${cat.code} — ${cat.name}` : 'Bukan aset / habis pakai'}</dd></div>
            <div><dt className="text-ink-soft">Metode</dt><dd>{PURCHASE_METHODS[p.method as keyof typeof PURCHASE_METHODS]}</dd></div>
            <div className="sm:col-span-2"><dt className="text-ink-soft">Alasan</dt><dd className="whitespace-pre-line">{p.reason}</dd></div>
            {p.description && <div className="sm:col-span-2"><dt className="text-ink-soft">Deskripsi</dt><dd className="whitespace-pre-line">{p.description}</dd></div>}
            {p.reference && <div className="sm:col-span-2"><dt className="text-ink-soft">Referensi</dt><dd className="break-all">{/^https?:\/\//.test(p.reference) ? <a href={p.reference} target="_blank" rel="noopener noreferrer" className="text-leaf hover:underline">{p.reference}</a> : p.reference}</dd></div>}
          </dl>
          <div className="mt-4 flex flex-wrap gap-4">{p.photo_path && <FileLink path={p.photo_path} label="Foto / referensi" />}{asset && <Link href="/admin/assets" className="text-sm font-semibold text-leaf hover:underline">Tercatat sebagai aset {asset.number}</Link>}{p.expense_id && can(perms, 'expenses', 'read') && <Link href="/admin/expenses" className="text-sm font-semibold text-leaf hover:underline">Lihat pengeluaran</Link>}</div>
          {!ended && (
            <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
              {p.status === 'diajukan' && can(perms, 'purchases', 'approve') && <DecidePurchase id={id} />}
              {p.status === 'diajukan' && own && can(perms, 'purchases', 'create') && <PurchaseDialog purchase={{ ...p, est_price: Number(p.est_price) } as PurchaseRow} categories={categories} />}
              {p.status === 'disetujui' && can(perms, 'purchases', 'update') && can(perms, 'expenses', 'create') && <PayPurchaseDialog id={id} estimate={Number(p.est_price)} accounts={accounts} today={today} />}
              {p.status === 'dibayar' && (can(perms, 'purchases', 'update') || own) && <ReceivePurchaseDialog id={id} itemName={p.item_name} categoryId={p.category_id} categories={categories} today={today} />}
              {(p.status === 'diajukan' && own) || ((p.status === 'diajukan' || p.status === 'disetujui') && can(perms, 'purchases', 'cancel')) ? <CancelPurchaseButton id={id} /> : null}
            </div>
          )}
        </section>
        <section className="rounded-2xl border border-line bg-white p-6">
          <h2 className="mb-4 font-semibold text-forest">Alur</h2>
          <ol className="space-y-4">
            {steps.map((s, i) => (
              <li key={i} className="flex gap-3">
                <span className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full ${s.failed ? 'bg-red-100 text-red-700' : s.done ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-100 text-stone-400'}`}>
                  {s.failed ? <X className="size-3.5" /> : s.done ? <Check className="size-3.5" /> : <Circle className="size-3" />}</span>
                <div><p className={`text-sm font-semibold ${s.done ? 'text-forest' : 'text-ink-soft'}`}>{s.label}</p>{s.note && <p className="text-xs text-ink-soft">{s.note}</p>}</div>
              </li>
            ))}
          </ol>
          {(history.data ?? []).length > 1 && (
            <div className="mt-5 border-t border-line pt-4 text-xs text-ink-soft">
              <p className="mb-1 font-semibold">Riwayat keputusan</p>
              <ul className="space-y-1">{(history.data ?? []).map((h, i) => <li key={i}>{formatDate(h.created_at)} · {h.decision} · {name(h.decided_by)}{h.note ? ` — ${h.note}` : ''}</li>)}</ul>
            </div>
          )}
        </section>
      </div>
    </>
  )
}
