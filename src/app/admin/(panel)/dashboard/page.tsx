import Link from 'next/link'
import { ArrowRight, Clock3, FileClock, MessageSquare } from 'lucide-react'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { can } from '@/lib/permissions'
import { modules, hasStatus } from '@/features/cms/modules'
import { adminNav } from '@/config/admin-nav'
import { PageHeader } from '@/components/admin/page-header'
import { Badge } from '@/components/ui/badge'
import { formatDate } from '@/lib/utils'

const ACTION_LABEL: Record<string, string> = { insert: 'menambah', update: 'mengubah', delete: 'menghapus', soft_delete: 'memindahkan ke sampah', restore: 'memulihkan' }

export default async function DashboardPage() {
  const user = await requirePermission('dashboard', 'read')
  const supabase = await createClient()
  const mods = modules.filter((m) => hasStatus(m) && can(user.permissions, m.permission, 'read') && ['destinations', 'experiences', 'packages', 'umkm', 'culinary', 'homestays', 'articles', 'galleries'].includes(m.key))
  const iconFor = (perm: string) => adminNav.flatMap((g) => g.items).find((i) => i.permission === perm)?.icon

  const [counts, newMessages, pending, logs] = await Promise.all([
    Promise.all(mods.map(async (m) => {
      const base = () => supabase.from(m.table).select('id', { count: 'exact', head: true }).is('deleted_at', null)
      const [pub, draft] = await Promise.all([base().eq('status', 'published'), base().in('status', ['draft', 'review'])])
      return { m, pub: pub.count ?? 0, draft: draft.count ?? 0 }
    })),
    can(user.permissions, 'messages', 'read') ? supabase.from('contact_messages').select('id', { count: 'exact', head: true }).eq('status', 'new').is('deleted_at', null) : Promise.resolve({ count: null }),
    can(user.permissions, 'articles', 'publish')
      ? supabase.from('articles').select('id,title', { count: 'exact' }).eq('status', 'review').is('deleted_at', null).limit(5)
      : Promise.resolve({ count: null, data: null }),
    can(user.permissions, 'logs', 'read') ? supabase.from('activity_logs').select('id,user_email,action,table_name,summary,created_at').order('created_at', { ascending: false }).limit(8) : Promise.resolve({ data: null }),
  ])

  return (
    <>
      <PageHeader title={`Halo, ${user.fullName?.split(' ')[0] || 'Pengelola'}`} description={`Anda masuk sebagai ${user.roleName ?? 'pengguna tanpa role'}.`} />
      {user.permissions.length === 0 && <p role="alert" className="mb-6 rounded-xl bg-amber-50 px-4 py-3 text-amber-900">Akun Anda belum diberi role. Minta Super Admin untuk menetapkan role.</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {counts.map(({ m, pub, draft }) => {
          const Icon = iconFor(m.permission)
          return (
            <Link key={m.key} href={`/admin/${m.key}`} className="group rounded-2xl border border-line bg-white p-5 transition hover:shadow-soft">
              <div className="flex items-center justify-between">{Icon && <span className="flex size-10 items-center justify-center rounded-full bg-forest-50 text-forest"><Icon className="size-5" /></span>}<ArrowRight className="size-4 text-ink-soft transition group-hover:translate-x-1" /></div>
              <p className="mt-4 text-sm text-ink-soft">{m.label}</p>
              <p className="font-display text-4xl text-forest">{pub}<span className="ml-2 text-base font-sans text-ink-soft">terbit</span></p>
              {draft > 0 && <Badge variant="review" className="mt-2">{draft} draft/review</Badge>}
            </Link>
          )
        })}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-line bg-white p-6 lg:col-span-2">
          <h2 className="mb-4 flex items-center gap-2 font-semibold text-forest"><Clock3 className="size-4" />Aktivitas terbaru</h2>
          {logs.data && logs.data.length > 0 ? (
            <ul className="divide-y divide-line">{logs.data.map((l) => <li key={l.id} className="flex flex-wrap items-baseline justify-between gap-2 py-3 text-sm"><span><strong>{l.user_email ?? 'Sistem'}</strong> {ACTION_LABEL[l.action] ?? l.action} <em className="not-italic text-ink-soft">{l.table_name}</em> · {l.summary}</span><time className="text-xs text-ink-soft" dateTime={l.created_at}>{formatDate(l.created_at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time></li>)}</ul>
          ) : <p className="text-sm text-ink-soft">{logs.data ? 'Belum ada aktivitas.' : 'Anda tidak memiliki akses ke log aktivitas.'}</p>}
        </section>
        <div className="space-y-6">
          {newMessages.count !== null && (
            <Link href="/admin/messages" className="block rounded-2xl bg-forest p-6 text-white transition hover:bg-forest-700"><MessageSquare className="size-6 text-sage" /><p className="mt-3 font-display text-4xl">{newMessages.count}</p><p className="text-white/75">pesan baru dari pengunjung</p></Link>
          )}
          {pending.data && (
            <section className="rounded-2xl border border-line bg-white p-6"><h2 className="mb-3 flex items-center gap-2 font-semibold text-forest"><FileClock className="size-4" />Menunggu review</h2>
              {pending.data.length ? <ul className="space-y-2 text-sm">{pending.data.map((a) => <li key={a.id}><Link href={`/admin/articles/${a.id}`} className="hover:underline">{a.title}</Link></li>)}</ul> : <p className="text-sm text-ink-soft">Tidak ada artikel menunggu review.</p>}
            </section>
          )}
        </div>
      </div>
    </>
  )
}
