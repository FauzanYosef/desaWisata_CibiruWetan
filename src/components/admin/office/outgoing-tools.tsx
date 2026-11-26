'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Archive, Ban, Check, FileSignature, Save, Send, Undo2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input, Label, Select, Textarea } from '@/components/ui/input'
import { cancelOutgoing, outgoingStep, reviewOutgoing, saveOutgoing } from '@/features/office/actions'
import { OUTGOING_KINDS, SENT_VIA, type OutgoingDraft } from '@/features/office/schema'
import { ProofField, ReasonDialog, useAct } from '@/components/admin/finance/common'

export function OutgoingForm({ initial }: { initial: OutgoingDraft }) {
  const router = useRouter()
  const { pending, act } = useAct()
  const [f, setF] = useState(initial)
  const set = (k: keyof OutgoingDraft) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => { const v = e.target.value; setF((p) => ({ ...p, [k]: v })) }
  return (
    <form className="space-y-6" onSubmit={(e) => {
      e.preventDefault()
      act(async () => {
        const r = await saveOutgoing(f)
        if (r.ok && !f.id && r.data) router.push(`/admin/letters/outgoing/${r.data}`)
        return r
      }, 'Draft surat disimpan')
    }}>
      <section className="grid gap-4 rounded-2xl border border-line bg-white p-6 sm:grid-cols-2">
        <div className="sm:col-span-2"><Label htmlFor="og-to">Kepada (tujuan)</Label><Input id="og-to" value={f.recipient} onChange={set('recipient')} required minLength={2} maxLength={200} placeholder="Yth. Kepala Dinas Pariwisata Kab. Bandung" /></div>
        <div className="sm:col-span-2"><Label htmlFor="og-addr">Alamat tujuan</Label><Input id="og-addr" value={f.recipient_address} onChange={set('recipient_address')} maxLength={300} placeholder="di Tempat" /></div>
        <div className="sm:col-span-2"><Label htmlFor="og-subj">Perihal</Label><Input id="og-subj" value={f.subject} onChange={set('subject')} required minLength={2} maxLength={300} /></div>
        <div><Label htmlFor="og-kind">Jenis surat</Label><Select id="og-kind" value={f.kind} onChange={set('kind')}>{Object.entries(OUTGOING_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
        <div><Label htmlFor="og-date">Tanggal surat</Label><Input id="og-date" type="date" value={f.letter_date} onChange={set('letter_date')} /><p className="mt-1 text-xs text-ink-soft">Kosongkan untuk memakai tanggal persetujuan.</p></div>
        <div><Label htmlFor="og-att">Lampiran</Label><Input id="og-att" value={f.attachment_note} onChange={set('attachment_note')} maxLength={120} placeholder="1 berkas" /></div>
      </section>
      <section className="rounded-2xl border border-line bg-white p-6">
        <Label htmlFor="og-body">Isi surat</Label>
        <Textarea id="og-body" value={f.body} onChange={set('body')} maxLength={20000} className="min-h-72 font-serif leading-relaxed" placeholder={'Dengan hormat,\n\n…\n\nDemikian surat ini kami sampaikan. Atas perhatiannya kami ucapkan terima kasih.'} />
        <p className="mt-1 text-xs text-ink-soft">Baris kosong memisahkan paragraf. Kop, nomor, tanggal, dan tanda tangan ditambahkan otomatis saat dicetak.</p>
      </section>
      <section className="grid gap-4 rounded-2xl border border-line bg-white p-6 sm:grid-cols-2">
        <div><Label htmlFor="og-st">Jabatan penanda tangan</Label><Input id="og-st" value={f.signer_title} onChange={set('signer_title')} maxLength={160} /></div>
        <div><Label htmlFor="og-sn">Nama penanda tangan</Label><Input id="og-sn" value={f.signer_name} onChange={set('signer_name')} maxLength={160} /></div>
        <div className="sm:col-span-2"><ProofField id="og-draft" endpoint="/api/office-file" folder="surat-keluar" value={f.draft_path} onChange={(v) => setF({ ...f, draft_path: v })} label="Atau unggah draft jadi (PDF, opsional)" /></div>
      </section>
      <div className="flex justify-end"><Button type="submit" size="lg" disabled={pending}><Save />Simpan draft</Button></div>
    </form>
  )
}

/** Tombol alur sesuai status & izin. */
export function OutgoingActions({ id, status, canUpdate, canApprove, canCancel, today }: {
  id: string; status: string; canUpdate: boolean; canApprove: boolean; canCancel: boolean; today: string
}) {
  const { pending, act } = useAct()
  const [dlg, setDlg] = useState<null | 'approve' | 'return' | 'sign' | 'send' | 'cancel'>(null)
  const [note, setNote] = useState('')
  const [signed, setSigned] = useState('')
  const [send, setSend] = useState({ sent_at: today, sent_via: 'Email', sent_proof_path: '' })
  const close = () => setDlg(null)
  return (
    <div className="flex flex-wrap gap-2">
      {canUpdate && status === 'draft' && <Button disabled={pending} onClick={() => act(() => outgoingStep(id, { step: 'submit' }), 'Diajukan ke Pimpinan')}><Send />Ajukan persetujuan</Button>}
      {canApprove && status === 'menunggu' && <>
        <Button onClick={() => { setNote(''); setDlg('approve') }}><Check />Setujui</Button>
        <Button variant="secondary" onClick={() => { setNote(''); setDlg('return') }}><Undo2 />Kembalikan untuk diperbaiki</Button>
      </>}
      {canUpdate && status === 'disetujui' && <Button onClick={() => { setSigned(''); setDlg('sign') }}><FileSignature />Tandai sudah ditandatangani</Button>}
      {canUpdate && (status === 'disetujui' || status === 'ditandatangani') && <Button variant={status === 'ditandatangani' ? 'default' : 'secondary'} onClick={() => { setSend({ sent_at: today, sent_via: 'Email', sent_proof_path: '' }); setDlg('send') }}><Upload />Catat pengiriman</Button>}
      {canUpdate && status === 'dikirim' && <Button variant="secondary" disabled={pending} onClick={() => act(() => outgoingStep(id, { step: 'archive' }), 'Surat diarsipkan')}><Archive />Arsipkan</Button>}
      {canCancel && !['dikirim', 'arsip', 'dibatalkan'].includes(status) && <Button variant="ghost" className="text-red-700" onClick={() => setDlg('cancel')}><Ban />Batalkan surat</Button>}

      <Dialog open={dlg === 'approve' || dlg === 'return'} onOpenChange={(o) => !o && close()}>
        <DialogContent>
          <DialogTitle className="font-display text-2xl text-forest">{dlg === 'approve' ? 'Setujui surat?' : 'Kembalikan ke Sekretaris'}</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-ink-soft">{dlg === 'approve' ? 'Nomor surat dibuat dan dikunci saat disetujui; isi surat tidak bisa diubah lagi.' : 'Surat kembali menjadi draft beserta catatan Anda.'}</DialogDescription>
          <form className="mt-4 space-y-4" onSubmit={(e) => {
            e.preventDefault()
            act(async () => {
              const r = await reviewOutgoing({ id, approve: dlg === 'approve', note })
              if (r.ok && r.data) toast.message(`Nomor surat: ${r.data}`)
              return r
            }, dlg === 'approve' ? 'Surat disetujui' : 'Surat dikembalikan', close)
          }}>
            <div><Label htmlFor="rv-note">{dlg === 'approve' ? 'Catatan (opsional)' : 'Catatan perbaikan'}</Label>
              <Textarea id="rv-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} required={dlg === 'return'} minLength={dlg === 'return' ? 3 : undefined} className="min-h-16" /></div>
            <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={close}>Kembali</Button><Button type="submit" disabled={pending}>{dlg === 'approve' ? 'Setujui' : 'Kembalikan'}</Button></div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={dlg === 'sign'} onOpenChange={(o) => !o && close()}>
        <DialogContent>
          <DialogTitle className="font-display text-2xl text-forest">Surat sudah ditandatangani</DialogTitle>
          <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); act(() => outgoingStep(id, { step: 'sign', signed_path: signed }), 'Status: ditandatangani', close) }}>
            <ProofField id="sg-file" endpoint="/api/office-file" folder="surat-keluar" value={signed} onChange={setSigned} label="Scan surat bertanda tangan (opsional)" />
            <Button type="submit" size="lg" className="w-full" disabled={pending}>Simpan</Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={dlg === 'send'} onOpenChange={(o) => !o && close()}>
        <DialogContent>
          <DialogTitle className="font-display text-2xl text-forest">Catat pengiriman (ekspedisi)</DialogTitle>
          <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); act(() => outgoingStep(id, { step: 'send', ...send }), 'Pengiriman dicatat', close) }}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="sd-date">Tanggal kirim</Label><Input id="sd-date" type="date" max={today} value={send.sent_at} onChange={(e) => setSend({ ...send, sent_at: e.target.value })} required /></div>
              <div><Label htmlFor="sd-via">Dikirim melalui</Label><Input id="sd-via" list="sd-vias" value={send.sent_via} onChange={(e) => setSend({ ...send, sent_via: e.target.value })} maxLength={60} />
                <datalist id="sd-vias">{SENT_VIA.map((v) => <option key={v} value={v} />)}</datalist></div>
            </div>
            <ProofField id="sd-proof" endpoint="/api/office-file" folder="surat-keluar" value={send.sent_proof_path} onChange={(v) => setSend({ ...send, sent_proof_path: v })} label="Bukti kirim / tanda terima (opsional)" />
            <Button type="submit" size="lg" className="w-full" disabled={pending}>Simpan</Button>
          </form>
        </DialogContent>
      </Dialog>

      <ReasonDialog open={dlg === 'cancel'} onOpenChange={(o) => !o && close()} title="Batalkan surat ini?" description="Surat ditandai Dibatalkan. Bila sudah bernomor, nomornya tidak dipakai ulang." pending={pending}
        onConfirm={(r) => act(() => cancelOutgoing(id, r), 'Surat dibatalkan', close)} />
    </div>
  )
}
