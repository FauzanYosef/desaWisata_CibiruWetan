import { formatDate } from '@/lib/utils'
import { rp } from '@/features/finance/schema'
import type { XSheet } from '@/lib/files/xlsx'
import type { Cell, ColType, Report } from './types'

export function fmtCell(v: Cell | undefined, type: ColType = 'text') {
  if (v === null || v === undefined || v === '') return '—'
  if (type === 'money' && typeof v === 'number') return rp(v)
  if (type === 'number' && typeof v === 'number') return v.toLocaleString('id-ID')
  if (type === 'date' && typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return formatDate(`${v}T00:00:00+07:00`, { day: 'numeric', month: 'short', year: 'numeric' })
  return String(v)
}

export const periodLabel = (from: string, to: string) =>
  `${formatDate(`${from}T00:00:00+07:00`, { day: 'numeric', month: 'long', year: 'numeric' })} – ${formatDate(`${to}T00:00:00+07:00`, { day: 'numeric', month: 'long', year: 'numeric' })}`

/** Satu sheet per bagian laporan; angka tetap angka (bisa dijumlah di Excel). */
export function reportToSheets(r: Report, site: string): XSheet[] {
  return r.sections.map((s) => {
    const rows: XSheet['rows'] = [[`${r.title} — ${s.title}`], [site], [`Periode: ${periodLabel(r.from, r.to)}`]]
    const bold = [0]
    if (s.note) rows.push([s.note])
    if (s.stats?.length) { rows.push([]); for (const st of s.stats) rows.push([st.label, typeof st.value === 'number' ? st.value : String(st.value)]) }
    const money: number[] = []
    if (s.columns?.length) {
      rows.push([])
      bold.push(rows.length)
      rows.push(s.columns.map((c) => c.label))
      s.columns.forEach((c, i) => { if (c.type === 'money') money.push(i) })
      if (!s.rows?.length) rows.push([s.empty ?? 'Tidak ada data'])
      for (const row of s.rows ?? []) rows.push(s.columns.map((c) => row[c.key] ?? null))
      if (s.totals && s.rows?.length) { bold.push(rows.length); rows.push(s.columns.map((c) => s.totals![c.key] ?? null)) }
    }
    if (s.stats?.length && !money.includes(1)) money.push(1)
    const widths = (s.columns ?? [{ key: 'a', label: '' }, { key: 'b', label: '' }]).map((c, i) => (i === 0 ? 34 : c.type === 'money' ? 18 : c.type === 'number' ? 12 : c.type === 'date' ? 13 : 26))
    return { name: s.title, rows, boldRows: bold, moneyCols: money, widths }
  })
}
