'use client'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Archive, Mail, MailOpen, MessageCircle, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { deleteMessages, setMessageStatus } from '@/features/messages/actions'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle, ConfirmDialog } from '@/components/ui/dialog'
import { formatDate, whatsappLink } from '@/lib/utils'

export interface Msg { id: string; name: string; email: string | null; phone: string | null; subject: string | null; message: string; kind: string; reference_label: string | null; status: 'new' | 'read' | 'archived'; created_at: string }

export function MessagesManager({ rows, canUpdate, canDelete }: { rows: Msg[]; canUpdate: boolean; canDelete: boolean }) {
  const router = useRouter()
  const [open, setOpen] = useState<Msg | null>(null)
  const [del, setDel] = useState<Msg | null>(null)
  const [, start] = useTransition()
  const act = (fn: () => Promise<{ ok: boolean; error?: string }>, ok = 'Diperbarui') => start(async () => { const r = await fn(); if (r.ok) { toast.success(ok); router.refresh() } else toast.error(r.error) })
  const view = (m: Msg) => { setOpen(m); if (m.status === 'new' && canUpdate) act(() => setMessageStatus([m.id], 'read'), 'Ditandai dibaca') }
  const wa = open ? whatsappLink(open.phone, `Halo ${open.name}, kami dari pengelola Desa Wisata Cibiru Wetan menanggapi pesan Anda.`) : null

  return (
    <>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
        {rows.map((m) => (
          <li key={m.id}>
            <button type="button" onClick={() => view(m)} className="flex w-full items-start gap-4 px-5 py-4 text-left hover:bg-ivory">
              {m.status === 'new' ? <Mail className="mt-1 size-5 shrink-0 text-leaf" /> : <MailOpen className="mt-1 size-5 shrink-0 text-ink-soft" />}
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2"><strong className={m.status === 'new' ? 'text-ink' : 'font-medium text-ink-soft'}>{m.name}</strong>{m.kind === 'inquiry_paket' && <Badge variant="sage">Inquiry paket</Badge>}{m.status === 'new' && <Badge variant="published">Baru</Badge>}{m.status === 'archived' && <Badge variant="archived">Arsip</Badge>}</span>
                <span className="mt-0.5 block truncate text-sm text-ink-soft">{m.subject || m.reference_label || m.message}</span>
              </span>
              <time className="shrink-0 text-xs text-ink-soft" dateTime={m.created_at}>{formatDate(m.created_at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time>
            </button>
          </li>
        ))}
      </ul>
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent>
          {open && <>
            <DialogTitle className="pr-8 font-display text-2xl text-forest">{open.subject || open.reference_label || 'Pesan pengunjung'}</DialogTitle>
            <DialogDescription className="text-sm text-ink-soft">{open.name} · {formatDate(open.created_at, { dateStyle: 'long', timeStyle: 'short' })}</DialogDescription>
            <dl className="mt-4 space-y-1 text-sm">{open.email && <div><dt className="inline font-semibold">Email: </dt><dd className="inline"><a className="underline" href={`mailto:${open.email}`}>{open.email}</a></dd></div>}{open.phone && <div><dt className="inline font-semibold">Telepon: </dt><dd className="inline">{open.phone}</dd></div>}{open.reference_label && <div><dt className="inline font-semibold">Paket: </dt><dd className="inline">{open.reference_label}</dd></div>}</dl>
            <p className="mt-4 whitespace-pre-wrap rounded-xl bg-ivory p-4">{open.message}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {wa && <Button asChild size="sm"><a href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle />Balas WhatsApp</a></Button>}
              {canUpdate && open.status !== 'archived' && <Button size="sm" variant="secondary" onClick={() => { act(() => setMessageStatus([open.id], 'archived'), 'Diarsipkan'); setOpen(null) }}><Archive />Arsipkan</Button>}
              {canUpdate && open.status === 'read' && <Button size="sm" variant="ghost" onClick={() => { act(() => setMessageStatus([open.id], 'new')); setOpen(null) }}>Tandai belum dibaca</Button>}
              {canDelete && <Button size="sm" variant="ghost" className="ml-auto text-red-700" onClick={() => { setDel(open); setOpen(null) }}><Trash2 />Hapus</Button>}
            </div>
          </>}
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} destructive title="Hapus pesan?" description="Pesan akan disembunyikan dari daftar." confirmLabel="Hapus" onConfirm={() => { const m = del!; setDel(null); act(() => deleteMessages([m.id]), 'Pesan dihapus') }} />
    </>
  )
}
