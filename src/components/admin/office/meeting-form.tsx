'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Save, Trash2, UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input, Label, Select, Textarea } from '@/components/ui/input'
import { saveMeeting } from '@/features/office/actions'
import type { MeetingAction, MeetingAttendee } from '@/features/office/schema'
import { ProofField, useAct } from '@/components/admin/finance/common'

export interface MeetingDraft {
  id?: string; title: string; held_at: string; location: string; chair: string; agenda_id: string
  attendees: MeetingAttendee[]; topics: string; decisions: string; actions: MeetingAction[]; doc_path: string; notes: string
}
export interface AgendaOption { id: string; label: string }

export function MeetingForm({ initial, agendas, members }: { initial: MeetingDraft; agendas: AgendaOption[]; members: { name: string; position: string }[] }) {
  const router = useRouter()
  const { pending, act } = useAct()
  const [f, setF] = useState(initial)
  const setAtt = (i: number, p: Partial<MeetingAttendee>) => setF({ ...f, attendees: f.attendees.map((a, j) => (j === i ? { ...a, ...p } : a)) })
  const setAct = (i: number, p: Partial<MeetingAction>) => setF({ ...f, actions: f.actions.map((a, j) => (j === i ? { ...a, ...p } : a)) })
  const addPengurus = () => {
    const have = new Set(f.attendees.map((a) => a.name.toLowerCase()))
    setF({ ...f, attendees: [...f.attendees, ...members.filter((m) => !have.has(m.name.toLowerCase())).map((m) => ({ name: m.name, role: m.position, present: true }))] })
  }
  const present = f.attendees.filter((a) => a.present).length

  return (
    <form className="space-y-6" onSubmit={(e) => {
      e.preventDefault()
      const payload = { ...f, attendees: f.attendees.filter((a) => a.name.trim()), actions: f.actions.filter((a) => a.task.trim()) }
      act(async () => {
        const r = await saveMeeting(payload)
        if (r.ok && !f.id && r.data) router.push(`/admin/meetings/${r.data}`)
        return r
      }, 'Notulen disimpan')
    }}>
      <section className="grid gap-4 rounded-2xl border border-line bg-white p-6 sm:grid-cols-2">
        <div className="sm:col-span-2"><Label htmlFor="mt-title">Nama rapat</Label><Input id="mt-title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required minLength={2} maxLength={200} placeholder="Rapat koordinasi persiapan kunjungan" /></div>
        <div><Label htmlFor="mt-at">Waktu (WIB)</Label><Input id="mt-at" type="datetime-local" value={f.held_at} onChange={(e) => setF({ ...f, held_at: e.target.value })} required /></div>
        <div><Label htmlFor="mt-loc">Tempat</Label><Input id="mt-loc" value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} maxLength={200} /></div>
        <div><Label htmlFor="mt-chair">Pimpinan rapat</Label><Input id="mt-chair" value={f.chair} onChange={(e) => setF({ ...f, chair: e.target.value })} maxLength={160} /></div>
        <div><Label htmlFor="mt-agenda">Agenda terkait</Label><Select id="mt-agenda" value={f.agenda_id} onChange={(e) => setF({ ...f, agenda_id: e.target.value })}><option value="">— Tidak ada —</option>{agendas.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</Select></div>
      </section>

      <section className="rounded-2xl border border-line bg-white p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-forest">Daftar hadir <span className="text-sm font-normal text-ink-soft">· {present} hadir dari {f.attendees.length}</span></h2>
          <div className="flex gap-2">
            {members.length > 0 && <Button type="button" size="sm" variant="secondary" onClick={addPengurus}><UserPlus />Isi dari data pengurus</Button>}
            <Button type="button" size="sm" variant="secondary" onClick={() => setF({ ...f, attendees: [...f.attendees, { name: '', role: '', present: true }] })}><Plus />Tambah</Button>
          </div>
        </div>
        {f.attendees.length === 0 ? <p className="text-sm text-ink-soft">Belum ada peserta.</p> : (
          <ul className="space-y-2">
            {f.attendees.map((a, i) => (
              <li key={i} className="grid items-center gap-2 sm:grid-cols-[1fr_1fr_auto_auto]">
                <Input aria-label={`Nama peserta ${i + 1}`} value={a.name} onChange={(e) => setAtt(i, { name: e.target.value })} placeholder="Nama" maxLength={160} />
                <Input aria-label={`Jabatan peserta ${i + 1}`} value={a.role ?? ''} onChange={(e) => setAtt(i, { role: e.target.value })} placeholder="Jabatan / unsur" maxLength={120} />
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-forest" checked={a.present} onChange={(e) => setAtt(i, { present: e.target.checked })} />Hadir</label>
                <Button type="button" size="icon" variant="ghost" className="text-red-700" aria-label={`Hapus peserta ${i + 1}`} onClick={() => setF({ ...f, attendees: f.attendees.filter((_, j) => j !== i) })}><Trash2 /></Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="grid gap-4 rounded-2xl border border-line bg-white p-6">
        <div><Label htmlFor="mt-topics">Pokok bahasan</Label><Textarea id="mt-topics" value={f.topics} onChange={(e) => setF({ ...f, topics: e.target.value })} maxLength={10000} className="min-h-32" /></div>
        <div><Label htmlFor="mt-dec">Keputusan</Label><Textarea id="mt-dec" value={f.decisions} onChange={(e) => setF({ ...f, decisions: e.target.value })} maxLength={10000} className="min-h-32" /></div>
      </section>

      <section className="rounded-2xl border border-line bg-white p-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-semibold text-forest">Tindak lanjut</h2>
          <Button type="button" size="sm" variant="secondary" onClick={() => setF({ ...f, actions: [...f.actions, { task: '', pic: '', due: '', done: false }] })}><Plus />Tambah</Button>
        </div>
        {f.actions.length === 0 ? <p className="text-sm text-ink-soft">Belum ada tindak lanjut.</p> : (
          <ul className="space-y-2">
            {f.actions.map((a, i) => (
              <li key={i} className="grid items-center gap-2 sm:grid-cols-[2fr_1fr_160px_auto_auto]">
                <Input aria-label={`Tindak lanjut ${i + 1}`} value={a.task} onChange={(e) => setAct(i, { task: e.target.value })} placeholder="Apa yang dikerjakan" maxLength={500} />
                <Input aria-label={`Penanggung jawab ${i + 1}`} value={a.pic ?? ''} onChange={(e) => setAct(i, { pic: e.target.value })} placeholder="Penanggung jawab" maxLength={160} />
                <Input aria-label={`Tenggat ${i + 1}`} type="date" value={a.due ?? ''} onChange={(e) => setAct(i, { due: e.target.value })} />
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-forest" checked={a.done} onChange={(e) => setAct(i, { done: e.target.checked })} />Selesai</label>
                <Button type="button" size="icon" variant="ghost" className="text-red-700" aria-label={`Hapus tindak lanjut ${i + 1}`} onClick={() => setF({ ...f, actions: f.actions.filter((_, j) => j !== i) })}><Trash2 /></Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="grid gap-4 rounded-2xl border border-line bg-white p-6">
        <ProofField id="mt-doc" endpoint="/api/office-file" folder="notulen" value={f.doc_path} onChange={(v) => setF({ ...f, doc_path: v })} label="Dokumentasi / daftar hadir bertanda tangan (opsional)" />
        <div><Label htmlFor="mt-notes">Catatan lain</Label><Textarea id="mt-notes" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} maxLength={2000} className="min-h-16" /></div>
      </section>
      <div className="flex justify-end"><Button type="submit" size="lg" disabled={pending}><Save />Simpan notulen</Button></div>
    </form>
  )
}
