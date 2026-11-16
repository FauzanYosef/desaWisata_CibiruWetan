'use client'
import { useState, useTransition } from 'react'
import { Plus, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input, Label, Textarea } from '@/components/ui/input'
import { formatRupiah, slugify } from '@/lib/utils'
import { saveEstimators } from '@/features/estimator/actions'
import type { Estimator } from '@/features/estimator/schema'

// Angka disimpan sebagai string selama diedit supaya input bisa dikosongkan.
type Priced = { label: string; price: string }
type Tier = { min: string; max: string; price: string }
interface Draft {
  slug: string; title: string; description: string; note: string
  audiences: string; themeLabel: string; themes: string
  packageLabel: string; packages: Priced[]; tiers: Tier[]; addonsLabel: string; addons: Priced[]
  includesLabel: string; includes: string; bonuses: string
}

const toDraft = (c: Estimator): Draft => ({
  slug: c.slug, title: c.title, description: c.description, note: c.note,
  audiences: c.audiences.join('\n'), themeLabel: c.themeLabel, themes: c.themes.join('\n'),
  packageLabel: c.packageLabel, packages: c.packages.map((p) => ({ label: p.label, price: String(p.price) })),
  tiers: c.tiers.map((t) => ({ min: String(t.min), max: String(t.max), price: String(t.price) })),
  addonsLabel: c.addonsLabel, addons: c.addons.map((a) => ({ label: a.label, price: String(a.price) })),
  includesLabel: c.includesLabel, includes: c.includes.join('\n'), bonuses: c.bonuses.join('\n'),
})
const lines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean)
const num = (s: string) => (s.trim() === '' ? NaN : Number(s))
const fromDraft = (d: Draft) => ({
  slug: d.slug.trim(), title: d.title, description: d.description, note: d.note,
  audiences: lines(d.audiences), themeLabel: d.themeLabel, themes: lines(d.themes),
  packageLabel: d.packageLabel, packages: d.packages.filter((p) => p.label.trim()).map((p) => ({ label: p.label, price: num(p.price || '0') })),
  tiers: d.tiers.map((t) => ({ min: num(t.min), max: num(t.max), price: num(t.price) })),
  addonsLabel: d.addonsLabel, addons: d.addons.filter((a) => a.label.trim()).map((a) => ({ label: a.label, price: num(a.price || '0') })),
  includesLabel: d.includesLabel, includes: lines(d.includes), bonuses: lines(d.bonuses),
})
const blank = (i: number): Draft => ({ slug: `kalkulator-${i}`, title: 'Kalkulator baru', description: '', note: '', audiences: '', themeLabel: '', themes: '', packageLabel: '', packages: [], tiers: [{ min: '1', max: '10', price: '0' }], addonsLabel: '', addons: [], includesLabel: '', includes: '', bonuses: '' })

export function EstimatorEditor({ initial, canEdit }: { initial: Estimator[]; canEdit: boolean }) {
  const [drafts, setDrafts] = useState<Draft[]>(() => initial.map(toDraft))
  const [pending, start] = useTransition()
  const patch = (i: number, p: Partial<Draft>) => setDrafts((all) => all.map((d, j) => (j === i ? { ...d, ...p } : d)))

  const save = () => start(async () => {
    const payload = drafts.map(fromDraft)
    // tunjukkan kalkulator mana yang bermasalah (zod hanya memberi indeks)
    const r = await saveEstimators(payload)
    if (r.ok) toast.success('Tarif estimasi disimpan')
    else toast.error(r.error?.replace(/^(\d+)/, (m) => `Kalkulator "${drafts[Number(m)]?.title ?? m}"`) ?? 'Gagal menyimpan')
  })

  return (
    <form onSubmit={(e) => { e.preventDefault(); save() }} className="space-y-8">
      {drafts.map((d, i) => (
        <fieldset key={i} disabled={!canEdit} className="space-y-6 rounded-2xl border border-line bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <legend className="font-display text-2xl text-forest">{d.title || 'Tanpa judul'}</legend>
            {canEdit && <Button type="button" variant="ghost" size="sm" onClick={() => { if (confirm(`Hapus kalkulator "${d.title}"? Perubahan baru berlaku setelah disimpan.`)) setDrafts((all) => all.filter((_, j) => j !== i)) }}><Trash2 />Hapus kalkulator</Button>}
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Judul" id={`t${i}`}><Input id={`t${i}`} value={d.title} onChange={(e) => patch(i, { title: e.target.value })} /></Field>
            <Field label="Slug (alamat #tab)" id={`s${i}`}><Input id={`s${i}`} value={d.slug} onChange={(e) => patch(i, { slug: e.target.value })} onBlur={(e) => patch(i, { slug: slugify(e.target.value) })} /></Field>
            <Field label="Deskripsi" id={`d${i}`} wide><Textarea id={`d${i}`} value={d.description} onChange={(e) => patch(i, { description: e.target.value })} /></Field>
            <Field label="Jenis instansi / lembaga (satu per baris)" id={`a${i}`}><Textarea id={`a${i}`} rows={6} value={d.audiences} onChange={(e) => patch(i, { audiences: e.target.value })} /></Field>
            <div className="space-y-3">
              <Field label="Judul pilihan tema (kosongkan bila tidak dipakai)" id={`tl${i}`}><Input id={`tl${i}`} value={d.themeLabel} onChange={(e) => patch(i, { themeLabel: e.target.value })} placeholder="mis. Tema kunjungan" /></Field>
              <Field label="Pilihan tema (satu per baris, tanpa harga)" id={`th${i}`}><Textarea id={`th${i}`} rows={4} value={d.themes} onChange={(e) => patch(i, { themes: e.target.value })} /></Field>
            </div>
          </div>

          <section>
            <h3 className="mb-1 font-semibold">Tarif dasar per jumlah peserta</h3>
            <p className="mb-3 text-sm text-ink-soft">Harga per orang. Pengunjung mengetik jumlah peserta; tarif dipilih otomatis dari rentang ini.</p>
            <div className="space-y-2">
              {d.tiers.map((t, k) => (
                <div key={k} className="grid grid-cols-[1fr_1fr_2fr_auto] items-center gap-2">
                  <Input aria-label="Peserta minimal" type="number" min={1} value={t.min} onChange={(e) => patch(i, { tiers: d.tiers.map((x, j) => (j === k ? { ...x, min: e.target.value } : x)) })} />
                  <Input aria-label="Peserta maksimal" type="number" min={1} value={t.max} onChange={(e) => patch(i, { tiers: d.tiers.map((x, j) => (j === k ? { ...x, max: e.target.value } : x)) })} />
                  <PriceInput value={t.price} onChange={(v) => patch(i, { tiers: d.tiers.map((x, j) => (j === k ? { ...x, price: v } : x)) })} />
                  <RemoveButton onClick={() => patch(i, { tiers: d.tiers.filter((_, j) => j !== k) })} />
                </div>
              ))}
              <p className="text-xs text-ink-soft">Kolom: peserta min · peserta maks · harga/orang</p>
              {canEdit && <Button type="button" variant="secondary" size="sm" onClick={() => { const last = d.tiers[d.tiers.length - 1]; const from = last ? Number(last.max) + 1 : 1; patch(i, { tiers: [...d.tiers, { min: String(from), max: String(from + 9), price: last?.price ?? '0' }] }) }}><Plus />Tambah rentang</Button>}
            </div>
          </section>

          <PricedList title="Paket (pilih salah satu, wajib bila diisi)" labelValue={d.packageLabel} onLabel={(v) => patch(i, { packageLabel: v })} labelPlaceholder="mis. Jenis paket"
            items={d.packages} onItems={(items) => patch(i, { packages: items })} canEdit={canEdit} hint="Harga ditambahkan ke tarif per orang. Isi 0 bila tidak menambah biaya." />
          <PricedList title="Tambahan (boleh pilih beberapa)" labelValue={d.addonsLabel} onLabel={(v) => patch(i, { addonsLabel: v })} labelPlaceholder="mis. Perlengkapan & suvenir"
            items={d.addons} onItems={(items) => patch(i, { addons: items })} canEdit={canEdit} hint="Harga per orang, ditambahkan bila dicentang pengunjung." />

          <section>
            <h3 className="mb-1 font-semibold">Fasilitas yang sudah termasuk harga</h3>
            <p className="mb-3 text-sm text-ink-soft">Ditampilkan di bawah kalkulator. Satu fasilitas per baris; kosongkan bila tidak dipakai.</p>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Keterangan (opsional)" id={`il${i}`} wide><Input id={`il${i}`} value={d.includesLabel} onChange={(e) => patch(i, { includesLabel: e.target.value })} placeholder="mis. Paket 2 hari 1 malam" /></Field>
              <Field label="Sudah termasuk" id={`in${i}`}><Textarea id={`in${i}`} rows={8} value={d.includes} onChange={(e) => patch(i, { includes: e.target.value })} /></Field>
              <Field label="Gratis / bonus" id={`bo${i}`}><Textarea id={`bo${i}`} rows={8} value={d.bonuses} onChange={(e) => patch(i, { bonuses: e.target.value })} /></Field>
            </div>
          </section>

          <Field label="Catatan di bawah ringkasan" id={`n${i}`} wide><Textarea id={`n${i}`} value={d.note} onChange={(e) => patch(i, { note: e.target.value })} /></Field>
        </fieldset>
      ))}

      {canEdit && (
        <div className="flex flex-wrap gap-3">
          <Button type="button" variant="secondary" onClick={() => setDrafts((all) => [...all, blank(all.length + 1)])}><Plus />Tambah kalkulator</Button>
          <Button type="submit" size="lg" disabled={pending}><Save />{pending ? 'Menyimpan…' : 'Simpan tarif'}</Button>
        </div>
      )}
    </form>
  )
}

function Field({ label, id, wide, children }: { label: string; id: string; wide?: boolean; children: React.ReactNode }) {
  return <div className={wide ? 'sm:col-span-2' : ''}><Label htmlFor={id}>{label}</Label>{children}</div>
}

function PriceInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const n = Number(value)
  return (
    <div className="relative">
      <Input aria-label="Harga per orang (Rp)" type="number" min={0} step={1000} value={value} onChange={(e) => onChange(e.target.value)} className="pr-28" />
      {value !== '' && Number.isFinite(n) && <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-ink-soft">{formatRupiah(n)}</span>}
    </div>
  )
}

function RemoveButton({ onClick }: { onClick: () => void }) {
  return <Button type="button" variant="ghost" size="icon" onClick={onClick} aria-label="Hapus baris"><Trash2 /></Button>
}

function PricedList({ title, labelValue, onLabel, labelPlaceholder, items, onItems, canEdit, hint }: { title: string; labelValue: string; onLabel: (v: string) => void; labelPlaceholder: string; items: Priced[]; onItems: (i: Priced[]) => void; canEdit: boolean; hint: string }) {
  return (
    <section>
      <h3 className="mb-1 font-semibold">{title}</h3>
      <p className="mb-3 text-sm text-ink-soft">{hint}</p>
      <div className="mb-3 max-w-sm"><Input aria-label={`Judul bagian: ${title}`} value={labelValue} onChange={(e) => onLabel(e.target.value)} placeholder={labelPlaceholder} /></div>
      <div className="space-y-2">
        {items.map((it, k) => (
          <div key={k} className="grid grid-cols-[3fr_2fr_auto] items-center gap-2">
            <Input aria-label="Nama" value={it.label} onChange={(e) => onItems(items.map((x, j) => (j === k ? { ...x, label: e.target.value } : x)))} />
            <PriceInput value={it.price} onChange={(v) => onItems(items.map((x, j) => (j === k ? { ...x, price: v } : x)))} />
            <RemoveButton onClick={() => onItems(items.filter((_, j) => j !== k))} />
          </div>
        ))}
        {canEdit && <Button type="button" variant="secondary" size="sm" onClick={() => onItems([...items, { label: '', price: '0' }])}><Plus />Tambah pilihan</Button>}
      </div>
    </section>
  )
}
