import Image from 'next/image'
import { notFound } from 'next/navigation'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { can } from '@/lib/permissions'
import { formatDate, jakartaDay } from '@/lib/utils'
import { getSettings } from '@/lib/data/public'
import { brandAssets } from '@/lib/brand'
import { buildReport } from '@/features/reports/build'
import { periodLabel } from '@/features/reports/format'
import { canSeeReport, resolvePeriod, type ReportKey } from '@/features/reports/types'
import { ReportView } from '@/components/admin/reports/report-view'
import { PrintButton } from '../../invoice/[id]/print-button'

export const metadata = { title: 'Cetak laporan', robots: { index: false } }

/** Laporan siap cetak / simpan PDF (A4). Membutuhkan izin Ekspor Laporan; tercatat di audit log. */
export default async function PrintReportPage({ params, searchParams }: { params: Promise<{ key: string }>; searchParams: Promise<{ from?: string; to?: string }> }) {
  const user = await requirePermission('reports', 'export')
  const { key } = await params
  if (!canSeeReport(user.permissions, key as ReportKey) || !can(user.permissions, 'reports', 'export')) notFound()
  const sp = await searchParams
  const { from, to } = resolvePeriod(jakartaDay(new Date()), sp.from, sp.to)
  const [report, settings] = await Promise.all([buildReport(key as ReportKey, from, to, user.permissions), getSettings()])
  const supabase = await createClient()
  await supabase.rpc('log_export', { p_what: `${report.title} (cetak/PDF)`, p_detail: `${from} s.d. ${to}` })
  const { logo } = brandAssets(settings)
  const site = ((settings as Record<string, unknown>).site_name as string) || 'Desa Wisata Cibiru Wetan'

  return (
    <div className="min-h-screen bg-stone-200 py-8 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-[210mm] justify-end px-4 print:hidden"><PrintButton /></div>
      <article className="mx-auto min-h-[297mm] max-w-[210mm] bg-white p-[14mm] text-[12px] text-ink shadow-lift print:min-h-0 print:p-0 print:shadow-none">
        <header className="mb-6 flex items-center justify-between gap-4 border-b-2 border-forest pb-4">
          <Image src={logo} alt={site} width={446} height={120} className="h-11 w-auto" />
          <div className="text-right"><h1 className="font-display text-2xl text-forest">{report.title}</h1><p className="text-ink-soft">Periode {periodLabel(from, to)}</p></div>
        </header>
        <ReportView report={report} print />
        <footer className="mt-10 flex justify-between border-t border-line pt-3 text-[10px] text-ink-soft">
          <span>{site} · dicetak oleh {user.fullName || user.email}</span>
          <span>{formatDate(report.generatedAt, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })} WIB</span>
        </footer>
      </article>
    </div>
  )
}
