'use client'
import { useState } from 'react'
import { Archive, CheckCheck, MessageSquareReply, Pencil, Plus, Send, Trash2, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input, Label, Select, Textarea } from '@/components/ui/input'
import { createDisposition, deleteIncoming, saveIncoming, setIncomingStatus, updateDisposition } from '@/features/office/actions'
import { DISPOSITION_STATUS, INCOMING_CATEGORIES, LETTER_NATURE } from '@/features/office/schema'
import { ProofField, ReasonDialog, useAct } from '@/components/admin/finance/common'

export interface IncomingRow {
  id: string; number: string; received_date: string; letter_number: string | null; letter_date: string | null; sender: string; subject: string
  category: string | null; nature: string; recipient: string | null; scan_path: string | null; notes: string | null
}

export function IncomingDialog({ letter, today }: { letter?: IncomingRow; today: string }) {
  const { pending, act } = useAct()
  const [open, setOpen] = useState(false)
  const init = () => ({
    received_date: letter?.received_date ?? today, letter_number: letter?.letter_number ?? '', letter_date: letter?.letter_date ?? '', sender: letter?.sender ?? '',
    subject: letter?.subject ?? '', category: letter?.category ?? '', nature: letter?.nature ?? 'biasa', recipient: letter?.recipient ?? '', scan_path: letter?.scan_path ?? '', notes: letter?.notes ?? '',
  })
  const [f, setF] = useState(init)
  return (
    <>
      {letter ? <Button variant="secondary" onClick={() => { setF(init()); setOpen(true) }}><Pencil />Ubah</Button>
        : <Button onClick={() => { setF(init()); setOpen(true) }}><Plus />Catat surat masuk</Button>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogTitle className="font-display text-2xl text-forest">{letter ? `Ubah ${letter.number}` : 'Catat surat masuk'}</DialogTitle>
          {!letter && <DialogDescription className="mt-1 text-sm text-ink-soft">Nomor agenda dibuat otomatis saat disimpan.</DialogDescription>}
          <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); act(() => saveIncoming({ id: letter?.id, ...f }), 'Surat masuk disimpan', () => setOpen(false)) }}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="in-recv">Tanggal diterima</Label><Input id="in-recv" type="date" max={today} value={f.received_date} onChange={(e) => setF({ ...f, received_date: e.target.value })} required /></div>
              <div><Label htmlFor="in-nature">Sifat</Label><Select id="in-nature" value={f.nature} onChange={(e) => setF({ ...f, nature: e.target.value })}>{Object.entries(LETTER_NATURE).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></div>
              <div><Label htmlFor="in-no">Nomor surat</Label><Input id="in-no" value={f.letter_number} onChange={(e) => setF({ ...f, letter_number: e.target.value })} maxLength={120} /></div>
              <div><Label htmlFor="in-date">Tanggal surat</Label><Input id="in-date" type="date" value={f.letter_date} onChange={(e) => setF({ ...f, letter_date: e.target.value })} /></div>
              <div className="sm:col-span-2"><Label htmlFor="in-from">Asal surat</Label><Input id="in-from" value={f.sender} onChange={(e) => setF({ ...f, sender: e.target.value })} required minLength={2} maxLength={200} placeholder="Dinas Pariwisata Kab. Bandung" /></div>
              <div className="sm:col-span-2"><Label htmlFor="in-subj">Perihal</Label><Input id="in-subj" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} required minLength={2} maxLength={300} /></div>
              <div><Label htmlFor="in-cat">Kategori</Label><Input id="in-cat" list="in-cats" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} maxLength={60} />
                <datalist id="in-cats">{INCOMING_CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist></div>
              <div><Label htmlFor="in-to">Penerima internal</Label><Input id="in-to" value={f.recipient} onChange={(e) => setF({ ...f, recipient: e.target.value })} maxLength={160} placeholder="Ketua" /></div>
            </div>
            <div><Label htmlFor="in-notes">Keterangan</Label><Textarea id="in-notes" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} maxLength={2000} className="min-h-16" /></div>
            <ProofField id="in-scan" endpoint="/api/office-file" folder="surat-masuk" value={f.scan_path} onChange={(v) => setF({ ...f, scan_path: v })} label="Scan surat (PDF/foto)" />
            <Button type="submit" size="lg" className="w-full" disabled={pending}>Simpan</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}

export function IncomingStatusButtons({ id, status, canDelete }: { id: string; status: string; canDelete: boolean }) {
  const { pending, act } = useAct()
  const [del, setDel] = useState(false)
  return (
    <div className="flex flex-wrap gap-2">
      {status !== 'selesai' && status !== 'arsip' && <Button variant="secondary" disabled={pending} onClick={() => act(() => setIncomingStatus(id, 'selesai'), 'Ditandai selesai')}><CheckCheck />Tandai selesai</Button>}
      {status !== 'arsip' && <Button variant="secondary" disabled={pending} onClick={() => act(() => setIncomingStatus(id, 'arsip'), 'Surat diarsipkan')}><Archive />Arsipkan</Button>}
      {(status === 'arsip' || status === 'selesai') && <Button variant="ghost" disabled={pending} onClick={() => act(() => setIncomingStatus(id, 'menunggu'), 'Status dibuka kembali')}><Undo2 />Buka kembali</Button>}
      {canDelete && <>
        <Button variant="ghost" className="text-red-700" onClick={() => setDel(true)}><Trash2 />Hapus</Button>
        <ReasonDialog open={del} onOpenChange={setDel} title="Hapus surat masuk?" confirmLabel="Hapus" pending={pending}
          description="Surat disembunyikan dari daftar (hapus-lunak). Penghapusan dan alasannya tercatat di audit log."
          onConfirm={(r) => act(() => deleteIncoming(id, r), 'Surat dihapus', () => setDel(false))} />
      </>}
    </div>
  )
}

export interface StaffOption { id: string; name: string; role: string }

/** Pimpinan menulis disposisi kepada petugas (akun) atau pihak lain (nama). */
export function DispositionDialog({ letterId, staff, today }: { letterId: string; staff: StaffOption[]; today: string }) {
  const { pending, act } = useAct()
  const [open, setOpen] = useState(false)
  const blank = () => ({ instruction: '', assignee_id: '', assignee_name: '', due_date: '' })
  const [f, setF] = useState(blank)
  return (
    <>
      <Button onClick={() => { setF(blank()); setOpen(true) }}><Send />Buat disposisi</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle className="font-display text-2xl text-forest">Disposisi surat</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-ink-soft">Penerima yang punya akun dapat melihat surat ini dan mengisi tindak lanjut sendiri.</DialogDescription>
          <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); act(() => createDisposition({ letter_id: letterId, ...f }), 'Disposisi dikirim', () => setOpen(false)) }}>
            <div><Label htmlFor="ds-ins">Instruksi</Label><Textarea id="ds-ins" value={f.instruction} onChange={(e) => setF({ ...f, instruction: e.target.value })} required minLength={2} maxLength={2000} className="min-h-20" placeholder="Hadiri dan laporkan hasilnya" /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="ds-to">Kepada (akun)</Label><Select id="ds-to" value={f.assignee_id} onChange={(e) => setF({ ...f, assignee_id: e.target.value })}>
                <option value="">— Tulis nama di bawah —</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.role}</option>)}</Select></div>
              <div><Label htmlFor="ds-due">Tenggat</Label><Input id="ds-due" type="date" min={today} value={f.due_date} onChange={(e) => setF({ ...f, due_date: e.target.value })} /></div>
            </div>
            {!f.assignee_id && <div><Label htmlFor="ds-name">Nama penerima</Label><Input id="ds-name" value={f.assignee_name} onChange={(e) => setF({ ...f, assignee_name: e.target.value })} maxLength={160} required minLength={2} placeholder="Ketua RW 05" /></div>}
            <Button type="submit" size="lg" className="w-full" disabled={pending}>Kirim disposisi</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}

export function FollowUpDialog({ id, status, followUp }: { id: string; status: string; followUp: string | null }) {
  const { pending, act } = useAct()
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ status, follow_up: followUp ?? '' })
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => { setF({ status: status === 'didisposisikan' ? 'proses' : status, follow_up: followUp ?? '' }); setOpen(true) }}><MessageSquareReply />Tindak lanjut</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle className="font-display text-2xl text-forest">Tindak lanjut disposisi</DialogTitle>
          <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); act(() => updateDisposition({ id, ...f }), 'Tindak lanjut disimpan', () => setOpen(false)) }}>
            <div><Label htmlFor="fu-st">Status</Label><Select id="fu-st" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>{Object.entries(DISPOSITION_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></div>
            <div><Label htmlFor="fu-note">Catatan tindak lanjut</Label><Textarea id="fu-note" value={f.follow_up} onChange={(e) => setF({ ...f, follow_up: e.target.value })} maxLength={2000} className="min-h-24" /></div>
            <Button type="submit" size="lg" className="w-full" disabled={pending}>Simpan</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
