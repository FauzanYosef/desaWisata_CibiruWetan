import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { requirePermission } from '@/lib/auth/session'
import { PageHeader } from '@/components/admin/page-header'
import { EmptyState } from '@/components/shared/states'
import { REPORTS, canSeeReport } from '@/features/reports/types'

export default async function ReportsPage() {
  const user = await requirePermission('reports', 'read')
  const list = REPORTS.filter((r) => canSeeReport(user.permissions, r.key))
  return (
    <>
      <PageHeader title="Laporan" crumbs={[{ label: 'Laporan' }]} description="Pilih laporan, atur periode, lalu tampilkan di layar, cetak/simpan PDF, atau unduh Excel." />
      {!list.length ? <EmptyState title="Tidak ada laporan untuk role Anda" /> : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((r) => (
            <li key={r.key}>
              <Link href={`/admin/reports/${r.key}`} className="group flex h-full flex-col rounded-2xl border border-line bg-white p-5 transition hover:border-leaf hover:shadow-soft">
                <span className="flex size-10 items-center justify-center rounded-full bg-forest-50 text-forest"><r.icon className="size-5" /></span>
                <span className="mt-3 font-semibold text-forest">{r.title}</span>
                <span className="mt-1 flex-1 text-sm text-ink-soft">{r.description}</span>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-leaf">Buka<ArrowRight className="size-4 transition group-hover:translate-x-1" /></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
