import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { can } from '@/lib/permissions'
import { jakartaDay } from '@/lib/utils'
import { getSettings } from '@/lib/data/public'
import { buildXlsx } from '@/lib/files/xlsx'
import { buildReport } from '@/features/reports/build'
import { reportToSheets } from '@/features/reports/format'
import { canSeeReport, resolvePeriod, type ReportKey } from '@/features/reports/types'

export const runtime = 'nodejs'

/** Ekspor laporan ke Excel (.xlsx). Membutuhkan izin Ekspor Laporan; tercatat di audit log. */
export async function GET(req: Request, { params }: { params: Promise<{ key: string }> }) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Belum masuk.' }, { status: 401 })
  const { key } = await params
  if (!canSeeReport(user.permissions, key as ReportKey) || !can(user.permissions, 'reports', 'export')) return NextResponse.json({ error: 'Tidak berizin mengekspor laporan ini.' }, { status: 403 })
  const sp = new URL(req.url).searchParams
  const { from, to } = resolvePeriod(jakartaDay(new Date()), sp.get('from') ?? undefined, sp.get('to') ?? undefined)
  const [report, settings] = await Promise.all([buildReport(key as ReportKey, from, to, user.permissions), getSettings()])
  const site = ((settings as Record<string, unknown>).site_name as string) || 'Desa Wisata Cibiru Wetan'
  const bytes = buildXlsx(reportToSheets(report, site), { title: `${report.title} ${from} s.d. ${to}` })
  const supabase = await createClient()
  await supabase.rpc('log_export', { p_what: `${report.title} (Excel)`, p_detail: `${from} s.d. ${to}` })
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="laporan-${key}-${from}_${to}.xlsx"`,
      'Cache-Control': 'no-store',
    },
  })
}
