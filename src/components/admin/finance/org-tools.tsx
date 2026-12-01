'use client'
import { useState } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input, Label, Select, Textarea } from '@/components/ui/input'
import { saveAgenda, saveConsumer } from '@/features/finance/actions'
import { AGENDA_KINDS, AGENDA_STATUS, REMINDER_OPTIONS } from '@/features/finance/schema'
import { useAct } from './common'

export interface ConsumerRow { id: string; name: string; institution: string | null; phone: string | null; city: string | null; email: string | null; notes: string | null }

export function ConsumerDialog({ c }: { c: ConsumerRow }) {
  const { pending, act } = useAct()
  const [open, setOpen] = useState(false)
  const init = () => ({ name: c.name, institution: c.institution ?? '', phone: c.phone ?? '', city: c.city ?? '', email: c.email ?? '', notes: c.notes ?? '' })
  const [f, setF] = useState(init)
  const field = (k: keyof typeof f, label: string, type = 'text', max = 160) => (
    <div><Label htmlFor={`cs-${k}`}>{label}</Label><Input id={`cs-${k}`} type={type} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} maxLength={max} required={k === 'name'} /></div>
  )
  return (
    <>
      <Button size="icon" variant="ghost" aria-label={`Ubah ${c.name}`} onClick={() => { setF(init()); setOpen(true) }}><Pencil /></Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle className="font-display text-2xl text-forest">Ubah konsumen</DialogTitle>
          <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); act(() => saveConsumer({ id: c.id, ...f }), 'Konsumen diperbarui', () => setOpen(false)) }}>
            <div className="grid gap-4 sm:grid-cols-2">{field('name', 'Nama')}{field('institution', 'Instansi')}{field('phone', 'Nomor HP', 'tel', 30)}{field('city', 'Kota', 'text', 80)}{field('email', 'Email', 'email')}</div>
            <div><Label htmlFor="cs-notes">Catatan</Label><Textarea id="cs-notes" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} maxLength={2000} className="min-h-16" /></div>
            <Button type="submit" size="lg" className="w-full" disabled={pending}>Simpan</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}

export interface AgendaRow { id: string; title: string; kind: string; starts_at: string; ends_at: string | null; location: string | null; description: string | null; participants: number | null; status: string; invoice_id: string | null; reminder_days?: number[] | null }

/** ISO → nilai datetime-local dalam WIB */
const toLocal = (iso: string | null) => {
  if (!iso) return ''
  const d = new Date(new Date(iso).getTime() + 7 * 3600_000)
  return d.toISOString().slice(0, 16)
}

export function AgendaDialog({ agenda, canCancel }: { agenda?: AgendaRow; canCancel: boolean }) {
  const { pending, act } = useAct()
  const [open, setOpen] = useState(false)
  const init = () => ({
    title: agenda?.title ?? '', kind: agenda?.kind ?? 'rapat', starts_at: toLocal(agenda?.starts_at ?? null), ends_at: toLocal(agenda?.ends_at ?? null),
    location: agenda?.location ?? '', description: agenda?.description ?? '', participants: agenda?.participants ? String(agenda.participants) : '', status: agenda?.status ?? 'terjadwal',
    reminder_days: agenda?.reminder_days ?? [7, 1, 0],
  })
  const [f, setF] = useState(init)
  const statuses = Object.entries(AGENDA_STATUS).filter(([k]) => k !== 'dibatalkan' || canCancel || agenda?.status === 'dibatalkan')
  return (
    <>
      {agenda ? <Button size="icon" variant="ghost" aria-label={`Ubah ${agenda.title}`} onClick={() => { setF(init()); setOpen(true) }}><Pencil /></Button>
        : <Button onClick={() => { setF(init()); setOpen(true) }}><Plus />Tambah agenda</Button>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogTitle className="font-display text-2xl text-forest">{agenda ? 'Ubah agenda' : 'Tambah agenda'}</DialogTitle>
          {agenda?.invoice_id && <DialogDescription className="mt-1 text-sm text-ink-soft">Agenda ini dibuat otomatis dari invoice lunas dan tetap terhubung ke invoice tersebut.</DialogDescription>}
          <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); act(() => saveAgenda({ id: agenda?.id, ...f, participants: f.participants === '' ? '' : Number(f.participants) }), 'Agenda disimpan', () => setOpen(false)) }}>
            <div><Label htmlFor="ag-title">Judul</Label><Input id="ag-title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required minLength={2} maxLength={200} /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="ag-kind">Jenis</Label><Select id="ag-kind" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>{Object.entries(AGENDA_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
              <div><Label htmlFor="ag-status">Status</Label><Select id="ag-status" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} disabled={!agenda}>{statuses.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
              <div><Label htmlFor="ag-start">Mulai (WIB)</Label><Input id="ag-start" type="datetime-local" value={f.starts_at} onChange={(e) => setF({ ...f, starts_at: e.target.value })} required /></div>
              <div><Label htmlFor="ag-end">Selesai (opsional)</Label><Input id="ag-end" type="datetime-local" min={f.starts_at} value={f.ends_at} onChange={(e) => setF({ ...f, ends_at: e.target.value })} /></div>
              <div><Label htmlFor="ag-loc">Tempat</Label><Input id="ag-loc" value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} maxLength={200} /></div>
              <div><Label htmlFor="ag-pax">Peserta</Label><Input id="ag-pax" type="number" min={1} value={f.participants} onChange={(e) => setF({ ...f, participants: e.target.value })} /></div>
            </div>
            <fieldset><legend className="mb-1.5 text-sm font-semibold text-ink">Pengingat notifikasi</legend>
              <div className="flex flex-wrap gap-2">{REMINDER_OPTIONS.map((o) => {
                const on = f.reminder_days.includes(o.days)
                return <label key={o.days} className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-full border px-3 text-sm ${on ? 'border-forest bg-forest-50 text-forest' : 'border-line'}`}>
                  <input type="checkbox" className="size-4 accent-forest" checked={on} onChange={(e) => setF({ ...f, reminder_days: e.target.checked ? [...f.reminder_days, o.days] : f.reminder_days.filter((d) => d !== o.days) })} />{o.label}</label>
              })}</div>
              <p className="mt-1 text-xs text-ink-soft">Dikirim ke pembuat agenda dan pengelola agenda.</p>
            </fieldset>
            <div><Label htmlFor="ag-desc">Keterangan</Label><Textarea id="ag-desc" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={3000} /></div>
            <Button type="submit" size="lg" className="w-full" disabled={pending}>Simpan</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
