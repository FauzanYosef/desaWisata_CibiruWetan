'use client'
import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input, Label, Select, Textarea } from '@/components/ui/input'
import { deleteArchive, deleteGuest, saveArchive, saveGuest, saveMember } from '@/features/office/actions'
import { ARCHIVE_ACCESS, ARCHIVE_CATEGORIES, MEMBER_STATUS } from '@/features/office/schema'
import { ProofField, ReasonDialog, useAct } from '@/components/admin/finance/common'

// ---------------------------------------------------------------- arsip
export interface ArchiveRow {
  id: string; doc_number: string | null; title: string; category: string; issued_date: string | null; valid_until: string | null
  file_path: string | null; owner: string | null; access: string; notes: string | null
}

export function ArchiveDialog({ doc }: { doc?: ArchiveRow }) {
  const { pending, act } = useAct()
  const [open, setOpen] = useState(false)
  const init = () => ({
    doc_number: doc?.doc_number ?? '', title: doc?.title ?? '', category: doc?.category ?? 'sk', issued_date: doc?.issued_date ?? '', valid_until: doc?.valid_until ?? '',
    file_path: doc?.file_path ?? '', owner: doc?.owner ?? '', access: doc?.access ?? 'internal', notes: doc?.notes ?? '',
  })
  const [f, setF] = useState(init)
  return (
    <>
      {doc ? <Button size="icon" variant="ghost" aria-label={`Ubah ${doc.title}`} onClick={() => { setF(init()); setOpen(true) }}><Pencil /></Button>
        : <Button onClick={() => { setF(init()); setOpen(true) }}><Plus />Tambah dokumen</Button>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogTitle className="font-display text-2xl text-forest">{doc ? 'Ubah dokumen' : 'Tambah dokumen arsip'}</DialogTitle>
          <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); act(() => saveArchive({ id: doc?.id, ...f }), 'Dokumen disimpan', () => setOpen(false)) }}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><Label htmlFor="ar-title">Judul dokumen</Label><Input id="ar-title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required minLength={2} maxLength={200} placeholder="SK Pengurus Pokdarwis 2026–2029" /></div>
              <div><Label htmlFor="ar-cat">Kategori</Label><Select id="ar-cat" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{Object.entries(ARCHIVE_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
              <div><Label htmlFor="ar-no">Nomor dokumen</Label><Input id="ar-no" value={f.doc_number} onChange={(e) => setF({ ...f, doc_number: e.target.value })} maxLength={120} /></div>
              <div><Label htmlFor="ar-issued">Tanggal terbit</Label><Input id="ar-issued" type="date" value={f.issued_date} onChange={(e) => setF({ ...f, issued_date: e.target.value })} /></div>
              <div><Label htmlFor="ar-valid">Berlaku sampai</Label><Input id="ar-valid" type="date" min={f.issued_date || undefined} value={f.valid_until} onChange={(e) => setF({ ...f, valid_until: e.target.value })} /></div>
              <div><Label htmlFor="ar-owner">Pemilik / penerbit</Label><Input id="ar-owner" value={f.owner} onChange={(e) => setF({ ...f, owner: e.target.value })} maxLength={160} /></div>
              <div><Label htmlFor="ar-access">Akses</Label><Select id="ar-access" value={f.access} onChange={(e) => setF({ ...f, access: e.target.value })}>{Object.entries(ARCHIVE_ACCESS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
            </div>
            <div><Label htmlFor="ar-notes">Keterangan</Label><Textarea id="ar-notes" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} maxLength={2000} className="min-h-16" /></div>
            <ProofField id="ar-file" endpoint="/api/office-file" folder="arsip" value={f.file_path} onChange={(v) => setF({ ...f, file_path: v })} label="Berkas dokumen (PDF/foto)" />
            <Button type="submit" size="lg" className="w-full" disabled={pending}>Simpan</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}

export function DeleteArchiveButton({ id, label }: { id: string; label: string }) {
  const { pending, act } = useAct()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button size="icon" variant="ghost" className="text-red-700" aria-label={`Hapus ${label}`} onClick={() => setOpen(true)}><Trash2 /></Button>
      <ReasonDialog open={open} onOpenChange={setOpen} title={`Hapus “${label}”?`} confirmLabel="Hapus" pending={pending}
        description="Dokumen disembunyikan dari arsip (hapus-lunak). Penghapusan dan alasannya tercatat di audit log."
        onConfirm={(r) => act(() => deleteArchive(id, r), 'Dokumen dihapus', () => setOpen(false))} />
    </>
  )
}

// ---------------------------------------------------------------- pengurus
export interface MemberRow {
  id: string; full_name: string; position: string; phone: string | null; address: string | null; joined_at: string | null; ended_at: string | null
  status: string; photo_path: string | null; doc_path: string | null; profile_id: string | null; notes: string | null; sort_order: number
}
export interface AccountLink { id: string; name: string }

export function MemberDialog({ member, accounts }: { member?: MemberRow; accounts: AccountLink[] }) {
  const { pending, act } = useAct()
  const [open, setOpen] = useState(false)
  const init = () => ({
    full_name: member?.full_name ?? '', position: member?.position ?? '', phone: member?.phone ?? '', address: member?.address ?? '', joined_at: member?.joined_at ?? '',
    ended_at: member?.ended_at ?? '', status: member?.status ?? 'aktif', photo_path: member?.photo_path ?? '', doc_path: member?.doc_path ?? '',
    profile_id: member?.profile_id ?? '', notes: member?.notes ?? '', sort_order: String(member?.sort_order ?? 0),
  })
  const [f, setF] = useState(init)
  return (
    <>
      {member ? <Button size="icon" variant="ghost" aria-label={`Ubah ${member.full_name}`} onClick={() => { setF(init()); setOpen(true) }}><Pencil /></Button>
        : <Button onClick={() => { setF(init()); setOpen(true) }}><Plus />Tambah pengurus</Button>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogTitle className="font-display text-2xl text-forest">{member ? 'Ubah data pengurus' : 'Tambah pengurus / anggota'}</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-ink-soft">Perubahan jabatan atau status tercatat otomatis di riwayat pergantian.</DialogDescription>
          <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); act(() => saveMember({ id: member?.id, ...f, sort_order: Number(f.sort_order || 0) }), 'Data pengurus disimpan', () => setOpen(false)) }}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="mb-name">Nama lengkap</Label><Input id="mb-name" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} required minLength={2} maxLength={160} /></div>
              <div><Label htmlFor="mb-pos">Jabatan</Label><Input id="mb-pos" value={f.position} onChange={(e) => setF({ ...f, position: e.target.value })} required minLength={2} maxLength={120} placeholder="Sekretaris" /></div>
              <div><Label htmlFor="mb-phone">Nomor HP</Label><Input id="mb-phone" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} maxLength={30} /></div>
              <div><Label htmlFor="mb-status">Status</Label><Select id="mb-status" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>{Object.entries(MEMBER_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
              <div><Label htmlFor="mb-join">Tanggal bergabung</Label><Input id="mb-join" type="date" value={f.joined_at} onChange={(e) => setF({ ...f, joined_at: e.target.value })} /></div>
              <div><Label htmlFor="mb-end">Tanggal berakhir</Label><Input id="mb-end" type="date" min={f.joined_at || undefined} value={f.ended_at} onChange={(e) => setF({ ...f, ended_at: e.target.value })} /></div>
              <div><Label htmlFor="mb-acc">Akun aplikasi</Label><Select id="mb-acc" value={f.profile_id} onChange={(e) => setF({ ...f, profile_id: e.target.value })}><option value="">— Tidak ada —</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></div>
              <div><Label htmlFor="mb-order">Urutan tampil</Label><Input id="mb-order" type="number" min={0} max={999} value={f.sort_order} onChange={(e) => setF({ ...f, sort_order: e.target.value })} /></div>
            </div>
            <div><Label htmlFor="mb-addr">Alamat</Label><Input id="mb-addr" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} maxLength={300} /></div>
            <div><Label htmlFor="mb-notes">Catatan</Label><Textarea id="mb-notes" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} maxLength={2000} className="min-h-16" /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <ProofField id="mb-photo" endpoint="/api/office-file" folder="pengurus" value={f.photo_path} onChange={(v) => setF({ ...f, photo_path: v })} label="Foto (opsional)" />
              <ProofField id="mb-doc" endpoint="/api/office-file" folder="pengurus" value={f.doc_path} onChange={(v) => setF({ ...f, doc_path: v })} label="Dokumen pendukung (opsional)" />
            </div>
            <Button type="submit" size="lg" className="w-full" disabled={pending}>Simpan</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}

// ---------------------------------------------------------------- buku tamu
export interface GuestRow {
  id: string; visit_date: string; name: string; institution: string | null; city: string | null; phone: string | null
  visitors: number; purpose: string | null; notes: string | null; invoice_id: string | null
}
export interface InvoiceLink { id: string; label: string }

export function GuestDialog({ guest, today, invoices }: { guest?: GuestRow; today: string; invoices: InvoiceLink[] }) {
  const { pending, act } = useAct()
  const [open, setOpen] = useState(false)
  const init = () => ({
    visit_date: guest?.visit_date ?? today, name: guest?.name ?? '', institution: guest?.institution ?? '', city: guest?.city ?? '', phone: guest?.phone ?? '',
    visitors: String(guest?.visitors ?? 1), purpose: guest?.purpose ?? '', notes: guest?.notes ?? '', invoice_id: guest?.invoice_id ?? '',
  })
  const [f, setF] = useState(init)
  return (
    <>
      {guest ? <Button size="icon" variant="ghost" aria-label={`Ubah ${guest.name}`} onClick={() => { setF(init()); setOpen(true) }}><Pencil /></Button>
        : <Button onClick={() => { setF(init()); setOpen(true) }}><Plus />Catat kunjungan</Button>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogTitle className="font-display text-2xl text-forest">{guest ? 'Ubah catatan tamu' : 'Catat tamu / kunjungan'}</DialogTitle>
          <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); act(() => saveGuest({ id: guest?.id, ...f, visitors: Number(f.visitors) }), 'Kunjungan dicatat', () => setOpen(false)) }}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="gb-date">Tanggal kunjungan</Label><Input id="gb-date" type="date" max={today} value={f.visit_date} onChange={(e) => setF({ ...f, visit_date: e.target.value })} required /></div>
              <div><Label htmlFor="gb-n">Jumlah orang</Label><Input id="gb-n" type="number" min={1} max={100000} value={f.visitors} onChange={(e) => setF({ ...f, visitors: e.target.value })} required /></div>
              <div><Label htmlFor="gb-name">Nama tamu / ketua rombongan</Label><Input id="gb-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required minLength={2} maxLength={160} /></div>
              <div><Label htmlFor="gb-inst">Instansi</Label><Input id="gb-inst" value={f.institution} onChange={(e) => setF({ ...f, institution: e.target.value })} maxLength={160} /></div>
              <div><Label htmlFor="gb-city">Asal kota</Label><Input id="gb-city" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} maxLength={80} /></div>
              <div><Label htmlFor="gb-phone">Nomor HP</Label><Input id="gb-phone" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} maxLength={30} /></div>
            </div>
            <div><Label htmlFor="gb-purpose">Keperluan</Label><Input id="gb-purpose" value={f.purpose} onChange={(e) => setF({ ...f, purpose: e.target.value })} maxLength={500} placeholder="Studi banding, wisata edukasi…" /></div>
            {invoices.length > 0 && <div><Label htmlFor="gb-inv">Terkait invoice (opsional)</Label><Select id="gb-inv" value={f.invoice_id} onChange={(e) => setF({ ...f, invoice_id: e.target.value })}><option value="">— Tidak ada —</option>{invoices.map((i) => <option key={i.id} value={i.id}>{i.label}</option>)}</Select></div>}
            <div><Label htmlFor="gb-notes">Catatan / kesan</Label><Textarea id="gb-notes" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} maxLength={1000} className="min-h-16" /></div>
            <Button type="submit" size="lg" className="w-full" disabled={pending}>Simpan</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}

export function DeleteGuestButton({ id, label }: { id: string; label: string }) {
  const { act } = useAct()
  return (
    <ConfirmDialog destructive title={`Hapus catatan “${label}”?`} description="Catatan dihapus dari buku tamu. Salinannya tetap tersimpan di audit log." confirmLabel="Hapus"
      trigger={<Button size="icon" variant="ghost" className="text-red-700" aria-label={`Hapus ${label}`}><Trash2 /></Button>}
      onConfirm={() => act(() => deleteGuest(id), 'Catatan dihapus')} />
  )
}
