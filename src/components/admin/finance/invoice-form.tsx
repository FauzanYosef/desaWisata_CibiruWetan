'use client'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Save } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input, Label, Textarea } from '@/components/ui/input'
import { saveInvoice } from '@/features/finance/actions'
import { invoiceTotals, rp } from '@/features/finance/schema'
import { LinesEditor, emptyLine, toPayloadLines, type CatalogItem, type EditLine } from './common'

export interface InvoiceDraft {
  id?: string; addressed_to: string; institution: string; phone: string; city: string; participants: string
  issue_date: string; visit_date: string; due_date: string; discount: string; notes: string; lines: EditLine[]
}
export interface ConsumerHint { name: string; institution: string | null; phone: string | null; city: string | null }

export const blankInvoice = (today: string): InvoiceDraft => ({
  addressed_to: '', institution: '', phone: '', city: '', participants: '', issue_date: today, visit_date: '', due_date: '', discount: '0', notes: '', lines: [emptyLine()],
})

export function InvoiceForm({ initial, today, catalog, consumers, onDone }: { initial?: InvoiceDraft; today?: string; catalog: CatalogItem[]; consumers: ConsumerHint[]; onDone?: () => void }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [f, setF] = useState(() => initial ?? blankInvoice(today ?? ''))
  const set = (patch: Partial<InvoiceDraft>) => setF((v) => ({ ...v, ...patch }))
  const { subtotal, total } = invoiceTotals(f.lines, f.discount)

  // Isi otomatis data konsumen lama saat nomor HP cocok
  const fillFromPhone = (phone: string) => {
    const digits = phone.replace(/\D/g, '').replace(/^0/, '62')
    const c = digits.length >= 9 ? consumers.find((x) => (x.phone ?? '').replace(/\D/g, '').replace(/^0/, '62') === digits) : undefined
    if (c && !f.addressed_to) { set({ addressed_to: c.name, institution: c.institution ?? '', city: c.city ?? '' }); toast.info(`Konsumen lama: ${c.name}`) }
  }
  // Jumlah peserta → qty rincian paket pertama (rumus spesifikasi: peserta × biaya per pax)
  const setParticipants = (v: string) => {
    const lines = f.lines.map((l, i) => (i === 0 && l.kind === 'package' ? { ...l, qty: v || l.qty } : l))
    set({ participants: v, lines })
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    start(async () => {
      const r = await saveInvoice({
        id: f.id, addressed_to: f.addressed_to, institution: f.institution, phone: f.phone, city: f.city,
        participants: f.participants === '' ? '' : Number(f.participants), issue_date: f.issue_date, visit_date: f.visit_date, due_date: f.due_date,
        discount: Number(f.discount || 0), notes: f.notes, package_id: f.lines.find((l) => l.kind === 'package')?.ref_id ?? '', items: toPayloadLines(f.lines),
      })
      if (!r.ok) { toast.error(r.error); return }
      toast.success(f.id ? 'Invoice diperbarui' : 'Invoice dibuat')
      onDone?.()
      if (!f.id && r.data) router.push(`/admin/sales/${r.data}`); else router.refresh()
    })
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <section className="rounded-2xl border border-line bg-white p-6">
        <h2 className="mb-4 font-semibold text-forest">Konsumen</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><Label htmlFor="inv-phone">Nomor HP / WhatsApp</Label><Input id="inv-phone" type="tel" value={f.phone} onChange={(e) => set({ phone: e.target.value })} onBlur={(e) => fillFromPhone(e.target.value)} placeholder="0812…" maxLength={30} />
            <p className="mt-1 text-xs text-ink-soft">Nomor yang sama dicatat sebagai konsumen yang sama.</p></div>
          <div><Label htmlFor="inv-to">Ditujukan kepada</Label><Input id="inv-to" value={f.addressed_to} onChange={(e) => set({ addressed_to: e.target.value })} required minLength={2} maxLength={160} placeholder="Nama penanggung jawab" /></div>
          <div><Label htmlFor="inv-inst">Instansi / rombongan</Label><Input id="inv-inst" value={f.institution} onChange={(e) => set({ institution: e.target.value })} maxLength={160} placeholder="Opsional" /></div>
          <div><Label htmlFor="inv-city">Kota asal</Label><Input id="inv-city" value={f.city} onChange={(e) => set({ city: e.target.value })} maxLength={80} /></div>
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-white p-6">
        <h2 className="mb-4 font-semibold text-forest">Kunjungan</h2>
        <div className="grid gap-4 sm:grid-cols-4">
          <div><Label htmlFor="inv-visit">Tanggal kunjungan</Label><Input id="inv-visit" type="date" value={f.visit_date} onChange={(e) => set({ visit_date: e.target.value })} required /></div>
          <div><Label htmlFor="inv-pax">Jumlah peserta</Label><Input id="inv-pax" type="number" min={1} value={f.participants} onChange={(e) => setParticipants(e.target.value)} /></div>
          <div><Label htmlFor="inv-issue">Tanggal invoice</Label><Input id="inv-issue" type="date" value={f.issue_date} onChange={(e) => set({ issue_date: e.target.value })} disabled={!!f.id} /></div>
          <div><Label htmlFor="inv-due">Jatuh tempo</Label><Input id="inv-due" type="date" value={f.due_date} onChange={(e) => set({ due_date: e.target.value })} /></div>
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-white p-6">
        <h2 className="mb-1 font-semibold text-forest">Rincian</h2>
        <p className="mb-4 text-sm text-ink-soft">Pilih paket wisata atau produk dari website (harga terisi otomatis), atau ketik bebas.</p>
        <LinesEditor idPrefix="inv" lines={f.lines} onChange={(lines) => set({ lines })} catalog={catalog} />
        <dl className="mt-5 space-y-2 border-t border-line pt-4 text-sm sm:ml-auto sm:max-w-sm">
          <div className="flex justify-between"><dt className="text-ink-soft">Subtotal</dt><dd className="tabular-nums">{rp(subtotal)}</dd></div>
          <div className="flex items-center justify-between gap-3"><dt><Label htmlFor="inv-disc" className="mb-0 font-normal text-ink-soft">Diskon</Label></dt><dd><Input id="inv-disc" type="number" min={0} step={1} value={f.discount} onChange={(e) => set({ discount: e.target.value })} className="h-9 w-40 text-right" /></dd></div>
          <div className="flex justify-between border-t border-line pt-2 text-base font-bold text-forest"><dt>Total</dt><dd className="tabular-nums">{rp(total)}</dd></div>
        </dl>
      </section>

      <section className="rounded-2xl border border-line bg-white p-6">
        <Label htmlFor="inv-notes">Catatan (tampil di invoice)</Label>
        <Textarea id="inv-notes" value={f.notes} onChange={(e) => set({ notes: e.target.value })} maxLength={2000} placeholder="Contoh: pembayaran ke rekening …" />
      </section>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg" disabled={pending}><Save />{pending ? 'Menyimpan…' : f.id ? 'Simpan perubahan' : 'Buat invoice'}</Button>
        {onDone && <Button type="button" size="lg" variant="ghost" onClick={onDone}>Batal</Button>}
      </div>
    </form>
  )
}
