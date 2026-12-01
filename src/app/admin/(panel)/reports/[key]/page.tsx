import Link from 'next/link'
import { notFound } from 'next/navigation'
import { FileSpreadsheet, Printer } from 'lucide-react'
import { requirePermission } from '@/lib/auth/session'
import { can } from '@/lib/permissions'
import { jakartaDay } from '@/lib/utils'
import { PageHeader } from '@/components/admin/page-header'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { buildReport } from '@/features/reports/build'
import { periodLabel } from '@/features/reports/format'
import { REPORTS, canSeeReport, quickRanges, resolvePeriod, type ReportKey } from '@/features/reports/types'
import { ReportView } from '@/components/admin/reports/report-view'

export default async function ReportPage({ params, searchParams }: { params: Promise<{ key: string }>; searchParams: Promise<{ from?: string; to?: string }> }) {
  const user = await requirePermission('reports', 'read')
  const { key } = await params
  const meta = REPORTS.find((r) => r.key === key)
  if (!meta || !canSeeReport(user.permissions, key as ReportKey)) notFound()
  const sp = await searchParams
  const today = jakartaDay(new Date())
  const { from, to } = resolvePeriod(today, sp.from, sp.to)
  const report = await buildReport(key as ReportKey, from, to, user.permissions)
  const qs = new URLSearchParams({ from, to }).toString()
  const canExport = can(user.permissions, 'reports', 'export')

  return (
    <>
      <PageHeader title={meta.title} crumbs={[{ label: 'Laporan', href: '/admin/reports' }, { label: meta.title }]} description={`Periode ${periodLabel(from, to)}`}
        actions={canExport && <div className="flex flex-wrap gap-2">
          <Button asChild variant="secondary"><a href={`/api/reports/${key}?${qs}`}><FileSpreadsheet />Unduh Excel</a></Button>
          <Button asChild><Link href={`/admin/print/report/${key}?${qs}`} target="_blank"><Printer />Cetak / PDF</Link></Button>
        </div>} />
      <form className="mb-6 flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-white p-4" action={`/admin/reports/${key}`}>
        <div><Label htmlFor="rp-from">Dari</Label><Input id="rp-from" name="from" type="date" defaultValue={from} max={today} /></div>
        <div><Label htmlFor="rp-to">Sampai</Label><Input id="rp-to" name="to" type="date" defaultValue={to} max={today} /></div>
        <Button type="submit">Tampilkan</Button>
        <div className="flex flex-wrap gap-2 text-sm sm:ml-auto">
          {quickRanges(today).map((q) => <Link key={q.label} href={`/admin/reports/${key}?from=${q.from}&to=${q.to}`} className={`rounded-full border px-3 py-1 ${q.from === from && q.to === to ? 'border-forest bg-forest text-white' : 'border-line bg-white text-forest'}`}>{q.label}</Link>)}
        </div>
      </form>
      <ReportView report={report} />
    </>
  )
}
