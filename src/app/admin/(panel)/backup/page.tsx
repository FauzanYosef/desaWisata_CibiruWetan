import { DatabaseBackup, FileJson, FileSpreadsheet, ShieldAlert } from 'lucide-react'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/utils'
import { PageHeader } from '@/components/admin/page-header'
import { BACKUP_GROUPS } from '@/features/backup/tables'

export default async function BackupPage() {
  await requirePermission('backup', 'read')
  const supabase = await createClient()
  const { data: last } = await supabase.from('activity_logs').select('user_email,summary,created_at').eq('action', 'export').like('summary', 'Cadangan data%').order('created_at', { ascending: false }).limit(5)
  return (
    <>
      <PageHeader title="Cadangan Data" crumbs={[{ label: 'Cadangan Data' }]} description="Unduh salinan seluruh data secara berkala dan simpan di tempat lain (mis. Google Drive pengurus atau flashdisk)." />
      <div className="grid gap-6 xl:grid-cols-3">
        <section className="rounded-2xl border border-line bg-white p-6 xl:col-span-2">
          <h2 className="flex items-center gap-2 font-semibold text-forest"><DatabaseBackup className="size-5" />Unduh cadangan</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <a href="/api/backup?format=json" className="rounded-xl border border-line p-4 transition hover:border-leaf hover:shadow-soft">
              <FileJson className="size-6 text-leaf" /><p className="mt-2 font-semibold text-forest">JSON (untuk pemulihan)</p>
              <p className="text-sm text-ink-soft">Format lengkap apa adanya; dipakai bila data perlu dipulihkan.</p></a>
            <a href="/api/backup?format=xlsx" className="rounded-xl border border-line p-4 transition hover:border-leaf hover:shadow-soft">
              <FileSpreadsheet className="size-6 text-leaf" /><p className="mt-2 font-semibold text-forest">Excel (untuk dibaca)</p>
              <p className="text-sm text-ink-soft">Satu sheet per tabel; mudah diperiksa pengurus.</p></a>
          </div>
          <p className="mt-4 flex gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900"><ShieldAlert className="mt-0.5 size-4 shrink-0" />
            Berkas cadangan berisi data pribadi konsumen dan keuangan. Simpan di tempat yang aman dan jangan dibagikan. Berkas unggahan (scan surat, foto, bukti bayar) tidak termasuk.</p>
          <h3 className="mt-6 text-sm font-semibold text-forest">Isi cadangan</h3>
          <ul className="mt-2 grid gap-2 text-sm sm:grid-cols-2">{BACKUP_GROUPS.map((g) => <li key={g.title} className="rounded-lg bg-ivory p-3"><span className="font-medium">{g.title}</span><span className="block text-xs text-ink-soft">{g.tables.length} tabel</span></li>)}</ul>
        </section>
        <section className="rounded-2xl border border-line bg-white p-6">
          <h2 className="font-semibold text-forest">Riwayat unduhan</h2>
          {!last?.length ? <p className="mt-2 text-sm text-ink-soft">Belum pernah diunduh.</p> : (
            <ul className="mt-3 space-y-2 text-sm">{last.map((l, i) => <li key={i}><p>{l.summary}</p><p className="text-xs text-ink-soft">{l.user_email} · {formatDate(l.created_at, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p></li>)}</ul>
          )}
          <p className="mt-4 text-xs text-ink-soft">Disarankan mengunduh minimal sekali seminggu dan sebelum perubahan besar.</p>
        </section>
      </div>
    </>
  )
}
