import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { can } from '@/lib/permissions'
import { jakartaDay } from '@/lib/utils'
import { buildXlsx, type XCell } from '@/lib/files/xlsx'
import { BACKUP_TABLES } from '@/features/backup/tables'

export const runtime = 'nodejs'
export const maxDuration = 60

/**
 * Unduh cadangan data (JSON untuk pemulihan, Excel untuk dibaca). Isi mengikuti hak baca (RLS)
 * pengguna; Super Admin mendapat semuanya. Berkas di penyimpanan (scan, foto) tidak termasuk.
 */
export async function GET(req: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Belum masuk.' }, { status: 401 })
  if (!can(user.permissions, 'backup', 'read')) return NextResponse.json({ error: 'Tidak berizin.' }, { status: 403 })
  const format = new URL(req.url).searchParams.get('format') === 'xlsx' ? 'xlsx' : 'json'
  const supabase = await createClient()
  const tables: Record<string, Record<string, unknown>[]> = {}
  const skipped: string[] = []
  for (const t of BACKUP_TABLES) {
    const rows: Record<string, unknown>[] = []
    let failed = false
    for (let off = 0; off < 100_000; off += 1000) {
      const { data, error } = await supabase.from(t).select('*').range(off, off + 999)
      if (error) { failed = true; break }
      rows.push(...((data ?? []) as Record<string, unknown>[]))
      if (!data || data.length < 1000) break
    }
    if (failed) skipped.push(t); else tables[t] = rows
  }
  const stamp = jakartaDay(new Date())
  const total = Object.values(tables).reduce((s, r) => s + r.length, 0)
  await supabase.rpc('log_export', { p_what: `Cadangan data (${format.toUpperCase()})`, p_detail: `${Object.keys(tables).length} tabel, ${total} baris` })

  if (format === 'json') {
    const body = JSON.stringify({ app: 'desa-wisata-cibiru-wetan', exported_at: new Date().toISOString(), exported_by: user.email, skipped, tables })
    return new NextResponse(body, { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="cadangan-cibiru-wetan-${stamp}.json"`, 'Cache-Control': 'no-store' } })
  }
  const cell = (v: unknown): XCell => (v === null || v === undefined ? null : typeof v === 'number' ? v : typeof v === 'object' ? JSON.stringify(v) : String(v))
  const sheets = Object.entries(tables).map(([name, rows]) => {
    const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))].filter((c) => c !== 'search_vector')
    return { name, rows: [cols, ...rows.map((r) => cols.map((c) => cell(r[c])))] as XCell[][], boldRows: [0] }
  })
  return new NextResponse(Buffer.from(buildXlsx(sheets, { title: `Cadangan data ${stamp}` })), {
    headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="cadangan-cibiru-wetan-${stamp}.xlsx"`, 'Cache-Control': 'no-store' },
  })
}
