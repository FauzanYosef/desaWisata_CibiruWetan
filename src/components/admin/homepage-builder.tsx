'use client'
import { useState, useTransition } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, Eye, EyeOff, Plus, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { saveHomepage } from '@/features/homepage/actions'
import { getSectionDef } from '@/config/homepage'
import type { Option } from '@/features/cms/types'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input, Label, Select, Textarea } from '@/components/ui/input'
import { FACILITY_ICONS, type FacilityIcon, type FacilityItem } from '@/features/homepage/facilities'
import { cn } from '@/lib/utils'
import { ImageField } from './image-field'

export interface SectionState {
  id: string; section_key: string; sort_order: number; is_visible: boolean
  eyebrow: string | null; title: string | null; subtitle: string | null; description: string | null
  image_url: string | null; image_alt: string | null; cta_label: string | null; cta_url: string | null
  secondary_cta_label: string | null; secondary_cta_url: string | null; item_limit: number | null; featured_ids: string[]
  settings?: Record<string, unknown> | null
}

export function HomepageBuilder({ initial, sources, canEdit }: { initial: SectionState[]; sources: Record<string, Option[]>; canEdit: boolean }) {
  const [sections, setSections] = useState(() => [...initial].sort((a, b) => a.sort_order - b.sort_order))
  const [openId, setOpenId] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [pending, start] = useTransition()

  const patch = (id: string, p: Partial<SectionState>) => { setSections((s) => s.map((x) => (x.id === id ? { ...x, ...p } : x))); setDirty(true) }
  const move = (i: number, d: -1 | 1) => setSections((s) => { const n = [...s]; [n[i], n[i + d]] = [n[i + d], n[i]]; setDirty(true); return n })
  const save = () => start(async () => {
    const payload = sections.map((s, i) => ({ ...s, sort_order: (i + 1) * 10 })).map(({ section_key, ...rest }) => { void section_key; return rest })
    const r = await saveHomepage(payload)
    if (r.ok) { toast.success('Homepage disimpan'); setDirty(false) } else toast.error(r.error)
  })

  return (
    <div>
      <div className="sticky top-16 z-20 -mx-4 mb-4 flex items-center justify-between gap-3 bg-[#F1F0EA]/95 px-4 py-3 backdrop-blur sm:-mx-8 sm:px-8">
        <p className="text-sm text-ink-soft">Atur urutan, visibilitas, dan isi tiap section. Klik judul untuk mengedit.</p>
        <div className="flex gap-2">
          <Button asChild variant="outline"><a href="/" target="_blank">Lihat beranda</a></Button>
          {canEdit && <Button onClick={save} disabled={pending || !dirty}><Save />{pending ? 'Menyimpan…' : dirty ? 'Simpan perubahan' : 'Tersimpan'}</Button>}
        </div>
      </div>

      <ol className="space-y-3">
        {sections.map((s, i) => {
          const def = getSectionDef(s.section_key)
          const f = def?.fields ?? []
          const options = sources[s.section_key] ?? []
          const open = openId === s.id
          return (
            <li key={s.id} className={cn('overflow-hidden rounded-2xl border bg-white', s.is_visible ? 'border-line' : 'border-dashed border-line opacity-75')}>
              <div className="flex items-center gap-2 p-3 pr-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-forest-50 text-sm font-bold text-forest">{i + 1}</span>
                <button type="button" onClick={() => setOpenId(open ? null : s.id)} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <span className="min-w-0"><span className="block truncate font-semibold text-forest">{def?.label ?? s.section_key}</span><span className="block truncate text-xs text-ink-soft">{s.title}</span></span>
                  {!s.is_visible && <Badge variant="archived">Disembunyikan</Badge>}
                  <ChevronDown className={cn('ml-auto size-4 shrink-0 transition', open && 'rotate-180')} />
                </button>
                {canEdit && <>
                  <Button size="icon" variant="ghost" onClick={() => patch(s.id, { is_visible: !s.is_visible })} aria-label={s.is_visible ? 'Sembunyikan section' : 'Tampilkan section'} aria-pressed={s.is_visible}>{s.is_visible ? <Eye /> : <EyeOff />}</Button>
                  <Button size="icon" variant="ghost" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Naikkan"><ArrowUp /></Button>
                  <Button size="icon" variant="ghost" disabled={i === sections.length - 1} onClick={() => move(i, 1)} aria-label="Turunkan"><ArrowDown /></Button>
                </>}
              </div>
              {open && (
                <fieldset disabled={!canEdit} className="grid gap-4 border-t border-line bg-ivory/60 p-5 sm:grid-cols-2">
                  {f.includes('eyebrow') && <div><Label>Label kecil (eyebrow)</Label><Input value={s.eyebrow ?? ''} onChange={(e) => patch(s.id, { eyebrow: e.target.value })} /></div>}
                  {f.includes('title') && <div><Label>Judul</Label><Input value={s.title ?? ''} onChange={(e) => patch(s.id, { title: e.target.value })} /></div>}
                  {f.includes('description') && <div className="sm:col-span-2"><Label>Deskripsi</Label><Textarea rows={3} value={s.description ?? ''} onChange={(e) => patch(s.id, { description: e.target.value })} /></div>}
                  {f.includes('image') && <div className="sm:col-span-2 grid gap-4 sm:grid-cols-2"><div><Label>Gambar</Label><ImageField value={s.image_url} onChange={(v) => patch(s.id, { image_url: v })} folder="homepage" compact /></div><div><Label>Teks alternatif gambar</Label><Input value={s.image_alt ?? ''} onChange={(e) => patch(s.id, { image_alt: e.target.value })} /></div></div>}
                  {f.includes('cta') && <><div><Label>Teks tombol (CTA)</Label><Input value={s.cta_label ?? ''} onChange={(e) => patch(s.id, { cta_label: e.target.value })} /></div><div><Label>Tautan CTA</Label><Input value={s.cta_url ?? ''} placeholder="/destinasi" onChange={(e) => patch(s.id, { cta_url: e.target.value })} /></div></>}
                  {f.includes('cta2') && <><div><Label>Teks tombol kedua</Label><Input value={s.secondary_cta_label ?? ''} onChange={(e) => patch(s.id, { secondary_cta_label: e.target.value })} /></div><div><Label>Tautan tombol kedua</Label><Input value={s.secondary_cta_url ?? ''} onChange={(e) => patch(s.id, { secondary_cta_url: e.target.value })} /></div></>}
                  {f.includes('limit') && <div><Label>Jumlah item ditampilkan</Label><Input type="number" min={1} max={24} value={s.item_limit ?? ''} placeholder={String(def?.defaultLimit ?? '')} onChange={(e) => patch(s.id, { item_limit: e.target.value ? Number(e.target.value) : null })} /></div>}
                  {f.includes('facilities') && (
                    <FacilitiesEditor items={Array.isArray(s.settings?.items) ? (s.settings.items as FacilityItem[]) : []} onChange={(items) => patch(s.id, { settings: { ...(s.settings ?? {}), items } })} />
                  )}
                  {def?.source && (
                    <div className="sm:col-span-2">
                      <Label>Konten unggulan — {def.source.label} <span className="font-normal text-ink-soft">(kosongkan untuk otomatis: yang ditandai unggulan/terbaru)</span></Label>
                      <div className="flex max-h-48 flex-wrap gap-2 overflow-y-auto rounded-xl bg-white p-3">
                        {options.length === 0 && <span className="text-sm text-ink-soft">Belum ada konten.</span>}
                        {options.map((o) => { const on = s.featured_ids.includes(o.value); return (
                          <button key={o.value} type="button" aria-pressed={on} onClick={() => patch(s.id, { featured_ids: on ? s.featured_ids.filter((x) => x !== o.value) : [...s.featured_ids, o.value] })} className={cn('min-h-9 rounded-full border px-3.5 text-sm', on ? 'border-forest bg-forest text-white' : 'border-line hover:bg-forest-50')}>{on && s.featured_ids.indexOf(o.value) + 1 + '. '}{o.label}</button>) })}
                      </div>
                      <p className="mt-1 text-xs text-ink-soft">Urutan tampil mengikuti urutan Anda memilih.</p>
                    </div>
                  )}
                </fieldset>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function FacilitiesEditor({ items, onChange }: { items: FacilityItem[]; onChange: (items: FacilityItem[]) => void }) {
  const set = (k: number, p: Partial<FacilityItem>) => onChange(items.map((x, j) => (j === k ? { ...x, ...p } : x)))
  const swap = (k: number, d: -1 | 1) => { const n = [...items]; [n[k], n[k + d]] = [n[k + d], n[k]]; onChange(n) }
  return (
    <div className="space-y-3 sm:col-span-2">
      <Label>Daftar fasilitas <span className="font-normal text-ink-soft">(maks. 12; tampil 4 per baris di layar lebar)</span></Label>
      {items.map((it, k) => (
        <div key={k} className="grid gap-3 rounded-xl bg-white p-4 sm:grid-cols-[180px_1fr_auto]">
          <Select aria-label="Ikon" value={it.icon} onChange={(e) => set(k, { icon: e.target.value as FacilityIcon })}>
            {Object.entries(FACILITY_ICONS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
          <div className="space-y-2">
            <Input aria-label="Judul fasilitas" value={it.title} maxLength={60} placeholder="mis. Transportasi" onChange={(e) => set(k, { title: e.target.value })} />
            <Textarea aria-label="Keterangan fasilitas" rows={2} value={it.description} maxLength={300} onChange={(e) => set(k, { description: e.target.value })} />
          </div>
          <div className="flex gap-1 sm:flex-col">
            <Button type="button" size="icon" variant="ghost" disabled={k === 0} onClick={() => swap(k, -1)} aria-label="Naikkan fasilitas"><ArrowUp /></Button>
            <Button type="button" size="icon" variant="ghost" disabled={k === items.length - 1} onClick={() => swap(k, 1)} aria-label="Turunkan fasilitas"><ArrowDown /></Button>
            <Button type="button" size="icon" variant="ghost" onClick={() => onChange(items.filter((_, j) => j !== k))} aria-label="Hapus fasilitas"><Trash2 /></Button>
          </div>
        </div>
      ))}
      {items.length < 12 && <Button type="button" variant="secondary" size="sm" onClick={() => onChange([...items, { icon: 'bus', title: '', description: '' }])}><Plus />Tambah fasilitas</Button>}
    </div>
  )
}
