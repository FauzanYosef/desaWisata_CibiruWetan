import Link from 'next/link'
import { Inbox } from 'lucide-react'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { can } from '@/lib/permissions'
import { PageHeader } from '@/components/admin/page-header'
import { MessagesManager, type Msg } from '@/components/admin/messages-manager'
import { EmptyState } from '@/components/shared/states'
import { cn } from '@/lib/utils'

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const user = await requirePermission('messages', 'read')
  const { status } = await searchParams
  const supabase = await createClient()
  let q = supabase.from('contact_messages').select('*').is('deleted_at', null)
  q = status === 'archived' ? q.eq('status', 'archived') : status === 'new' ? q.eq('status', 'new') : q.neq('status', 'archived')
  const { data } = await q.order('created_at', { ascending: false }).limit(100)
  const tabs = [['', 'Masuk'], ['new', 'Belum dibaca'], ['archived', 'Arsip']]
  return (
    <>
      <PageHeader title="Pesan Pengunjung" description="Pesan dari formulir kontak dan inquiry paket wisata." crumbs={[{ label: 'Pesan Pengunjung' }]} />
      <div className="mb-4 flex gap-2">{tabs.map(([v, l]) => <Link key={l} href={v ? `/admin/messages?status=${v}` : '/admin/messages'} className={cn('rounded-full px-4 py-2 text-sm font-semibold', (status ?? '') === v ? 'bg-forest text-white' : 'bg-white text-forest hover:bg-forest-50')}>{l}</Link>)}</div>
      {!data?.length ? <EmptyState icon={<Inbox className="size-6" />} title="Tidak ada pesan" /> : <MessagesManager rows={data as Msg[]} canUpdate={can(user.permissions, 'messages', 'update')} canDelete={can(user.permissions, 'messages', 'delete')} />}
    </>
  )
}
