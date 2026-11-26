import Image from 'next/image'
import { notFound } from 'next/navigation'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { getSettings } from '@/lib/data/public'
import { brandAssets } from '@/lib/brand'
import { formatDate } from '@/lib/utils'
import { INVOICE_STATUS, PAYMENT_METHODS, rp, type InvoiceStatus } from '@/features/finance/schema'
import { PrintButton } from './print-button'

export const metadata = { title: 'Cetak invoice', robots: { index: false } }

/** Tampilan cetak invoice (A4). Simpan sebagai PDF lewat dialog cetak browser. */
export default async function PrintInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission('sales', 'read')
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const supabase = await createClient()
  const [{ data: inv }, items, pays, settings] = await Promise.all([
    supabase.from('invoices').select('*').eq('id', id).maybeSingle(),
    supabase.from('invoice_items').select('description,qty,unit_price,amount').eq('invoice_id', id).order('sort_order'),
    supabase.from('payments').select('paid_at,amount,method').eq('invoice_id', id).eq('status', 'confirmed').order('paid_at'),
    getSettings(),
  ])
  if (!inv) notFound()
  const { logo } = brandAssets(settings)
  const s = settings as Record<string, unknown>
  const str = (k: string) => (typeof s[k] === 'string' ? (s[k] as string) : '')
  const st = INVOICE_STATUS[inv.status as InvoiceStatus]
  const remaining = Number(inv.total) - Number(inv.paid_amount)

  return (
    <div className="min-h-screen bg-stone-200 py-8 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-[210mm] justify-end px-4 print:hidden"><PrintButton /></div>
      <article className="relative mx-auto min-h-[297mm] max-w-[210mm] bg-white p-[16mm] text-[13px] text-ink shadow-lift print:min-h-0 print:p-0 print:shadow-none">
        {inv.status === 'cancelled' && <p aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center text-[96px] font-black uppercase tracking-widest text-red-700/10 [transform:rotate(-24deg)]">Batal</p>}
        <header className="flex items-start justify-between gap-6 border-b-2 border-forest pb-5">
          <div>
            <Image src={logo} alt={str('site_name') || 'Desa Wisata Cibiru Wetan'} width={446} height={120} className="h-12 w-auto" />
            <p className="mt-3 max-w-xs text-xs leading-relaxed text-ink-soft">{[str('contact_address'), str('contact_whatsapp') && `WA ${str('contact_whatsapp')}`, str('contact_email')].filter(Boolean).join(' · ')}</p>
          </div>
          <div className="text-right">
            <h1 className="font-display text-4xl text-forest">INVOICE</h1>
            <p className="mt-1 font-mono text-base font-semibold">{inv.number}</p>
            <p className="mt-2 inline-block rounded-full border border-current px-3 py-0.5 text-xs font-bold uppercase tracking-wider" style={{ color: { unpaid: '#B91C1C', partial: '#B45309', paid: '#065F46', cancelled: '#57534E' }[inv.status as InvoiceStatus] }}>{st.label}</p>
          </div>
        </header>

        <section className="mt-6 grid grid-cols-2 gap-6">
          <div><p className="text-xs font-bold uppercase tracking-wider text-ink-soft">Ditujukan kepada</p>
            <p className="mt-1 text-base font-semibold">{inv.addressed_to}</p>{inv.institution && <p>{inv.institution}</p>}<p className="text-ink-soft">{[inv.city, inv.phone].filter(Boolean).join(' · ')}</p></div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 self-start text-right">
            <dt className="text-ink-soft">Tanggal invoice</dt><dd>{formatDate(inv.issue_date)}</dd>
            <dt className="text-ink-soft">Tanggal kunjungan</dt><dd>{formatDate(inv.visit_date)}</dd>
            {inv.participants && <><dt className="text-ink-soft">Jumlah peserta</dt><dd>{inv.participants} orang</dd></>}
            {inv.due_date && <><dt className="text-ink-soft">Jatuh tempo</dt><dd>{formatDate(inv.due_date)}</dd></>}
          </dl>
        </section>

        <table className="mt-8 w-full border-collapse">
          <thead><tr className="bg-forest text-left text-xs uppercase tracking-wider text-white"><th className="px-3 py-2">No</th><th className="px-3 py-2">Keterangan</th><th className="px-3 py-2 text-right">Qty</th><th className="px-3 py-2 text-right">Harga satuan</th><th className="px-3 py-2 text-right">Jumlah</th></tr></thead>
          <tbody>{(items.data ?? []).map((l, i) => <tr key={i} className="border-b border-line"><td className="px-3 py-2.5">{i + 1}</td><td className="px-3 py-2.5">{l.description}</td><td className="px-3 py-2.5 text-right tabular-nums">{Number(l.qty)}</td><td className="px-3 py-2.5 text-right tabular-nums">{rp(l.unit_price)}</td><td className="px-3 py-2.5 text-right tabular-nums">{rp(l.amount)}</td></tr>)}</tbody>
        </table>
        <dl className="ml-auto mt-4 w-72 space-y-1">
          <div className="flex justify-between"><dt className="text-ink-soft">Subtotal</dt><dd className="tabular-nums">{rp(inv.subtotal)}</dd></div>
          {Number(inv.discount) > 0 && <div className="flex justify-between"><dt className="text-ink-soft">Diskon</dt><dd className="tabular-nums">−{rp(inv.discount)}</dd></div>}
          <div className="flex justify-between border-t-2 border-forest pt-1 text-base font-bold text-forest"><dt>Total</dt><dd className="tabular-nums">{rp(inv.total)}</dd></div>
          {Number(inv.paid_amount) > 0 && <div className="flex justify-between"><dt className="text-ink-soft">Sudah dibayar</dt><dd className="tabular-nums">{rp(inv.paid_amount)}</dd></div>}
          {inv.status !== 'cancelled' && Number(inv.paid_amount) > 0 && <div className="flex justify-between font-semibold"><dt>Sisa</dt><dd className="tabular-nums">{rp(remaining)}</dd></div>}
        </dl>

        {(pays.data ?? []).length > 0 && (
          <section className="mt-8"><p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-soft">Riwayat pembayaran</p>
            <ul className="space-y-0.5">{(pays.data ?? []).map((p, i) => <li key={i} className="flex justify-between border-b border-dashed border-line py-1"><span>{formatDate(p.paid_at)} · {PAYMENT_METHODS[p.method as keyof typeof PAYMENT_METHODS] ?? p.method}</span><span className="tabular-nums">{rp(p.amount)}</span></li>)}</ul></section>
        )}
        {inv.notes && <section className="mt-8"><p className="mb-1 text-xs font-bold uppercase tracking-wider text-ink-soft">Catatan</p><p className="whitespace-pre-line">{inv.notes}</p></section>}
        <footer className="mt-16 grid grid-cols-2 gap-6">
          <p className="text-xs text-ink-soft">Terima kasih atas kunjungan Anda ke {str('site_name') || 'Desa Wisata Cibiru Wetan'}.</p>
          <div className="text-center"><p>Hormat kami,</p><div className="h-20" /><p className="border-t border-ink pt-1 font-semibold">Bendahara</p></div>
        </footer>
      </article>
    </div>
  )
}
