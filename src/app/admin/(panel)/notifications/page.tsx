import Link from 'next/link'
import { Bell, CalendarClock, FileInput, FileOutput, Receipt, Send, ShoppingCart, Archive } from 'lucide-react'
import { requireUser } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/utils'
import { PageHeader } from '@/components/admin/page-header'
import { EmptyState } from '@/components/shared/states'
import { MarkAllReadButton } from '@/components/admin/notification-tools'

const ICONS: Record<string, typeof Bell> = {
  invoice_lunas: Receipt, pembelian_baru: ShoppingCart, pembelian_disetujui: ShoppingCart, pembelian_ditolak: ShoppingCart, pembelian_bayar: ShoppingCart, pembelian_dibayar: ShoppingCart,
  surat_masuk: FileInput, disposisi: Send, disposisi_selesai: Send, pengingat_disposisi: Send,
  surat_keluar_menunggu: FileOutput, surat_keluar_disetujui: FileOutput, surat_keluar_dikembalikan: FileOutput,
  pengingat_agenda: CalendarClock, pengingat_arsip: Archive,
}

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ unread?: string }> }) {
  await requireUser()
  const sp = await searchParams
  const supabase = await createClient()
  let q = supabase.from('notifications').select('id,kind,title,body,read_at,created_at')
  if (sp.unread) q = q.is('read_at', null)
  const { data } = await q.order('created_at', { ascending: false }).limit(150)
  const unread = (data ?? []).filter((n) => !n.read_at).length
  const chip = (active: boolean) => `rounded-full border px-3 py-1 ${active ? 'border-forest bg-forest text-white' : 'border-line bg-white text-forest'}`

  return (
    <>
      <PageHeader title="Notifikasi" crumbs={[{ label: 'Notifikasi' }]} description="Pemberitahuan alur kerja dan pengingat agenda, disposisi, serta masa berlaku dokumen."
        actions={unread > 0 && <MarkAllReadButton />} />
      <div className="mb-4 flex gap-2 text-sm"><Link href="/admin/notifications" className={chip(!sp.unread)}>Semua</Link><Link href="/admin/notifications?unread=1" className={chip(!!sp.unread)}>Belum dibaca</Link></div>
      {!data?.length ? <EmptyState icon={<Bell className="size-6" />} title="Tidak ada notifikasi" /> : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
          {data.map((n) => {
            const Icon = ICONS[n.kind] ?? Bell
            return (
              <li key={n.id}>
                <a href={`/admin/notifications/${n.id}`} className={`flex gap-3 px-5 py-4 hover:bg-ivory ${n.read_at ? '' : 'bg-forest-50/60'}`}>
                  <span className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full ${n.read_at ? 'bg-stone-100 text-stone-500' : 'bg-forest text-white'}`}><Icon className="size-4" /></span>
                  <span className="min-w-0 flex-1">
                    <span className={`block ${n.read_at ? 'text-ink' : 'font-semibold text-forest'}`}>{n.title}</span>
                    {n.body && <span className="block text-sm text-ink-soft">{n.body}</span>}
                    <span className="mt-0.5 block text-xs text-ink-soft">{formatDate(n.created_at, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                  </span>
                  {!n.read_at && <span className="mt-2 size-2.5 shrink-0 rounded-full bg-amber-500" aria-label="Belum dibaca" />}
                </a>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
