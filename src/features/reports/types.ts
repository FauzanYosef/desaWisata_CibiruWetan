import { BarChart3, Boxes, FileText, Users, Wallet, type LucideIcon } from 'lucide-react'
import { can } from '@/lib/permissions'

export type Cell = string | number | null
export type ColType = 'text' | 'money' | 'number' | 'date'
export interface Column { key: string; label: string; type?: ColType }
export interface Stat { label: string; value: number | string; type?: ColType }
export interface Section {
  title: string
  note?: string
  stats?: Stat[]
  columns?: Column[]
  rows?: Record<string, Cell>[]
  totals?: Record<string, Cell>
  empty?: string
}
export interface Report { key: ReportKey; title: string; from: string; to: string; generatedAt: string; sections: Section[] }

export type ReportKey = 'keuangan' | 'penjualan' | 'kunjungan' | 'aset' | 'sekretariat'

/** Laporan & syarat izin (selain reports.read). Data tetap dibatasi RLS. */
export const REPORTS: { key: ReportKey; title: string; description: string; icon: LucideIcon; needs: [string, 'read'][] }[] = [
  { key: 'keuangan', title: 'Laporan Keuangan', description: 'Saldo & arus kas, rekap kategori, keuntungan per kegiatan, hutang-piutang.', icon: Wallet, needs: [['cash', 'read']] },
  { key: 'penjualan', title: 'Laporan Penjualan', description: 'Invoice, status pembayaran, peserta, konsumen per kota, paket terlaris.', icon: BarChart3, needs: [['sales', 'read']] },
  { key: 'kunjungan', title: 'Laporan Kunjungan', description: 'Buku tamu, kunjungan dari invoice, pendaftar agenda, asal pengunjung.', icon: Users, needs: [] },
  { key: 'aset', title: 'Laporan Aset', description: 'Jumlah & nilai perolehan per kategori, kondisi, lokasi; pengajuan pembelian.', icon: Boxes, needs: [['assets', 'read']] },
  { key: 'sekretariat', title: 'Laporan Sekretariat', description: 'Surat masuk/keluar, disposisi tertunda, agenda, notulen, pengurus, arsip.', icon: FileText, needs: [['incoming_letters', 'read']] },
]

export function canSeeReport(perms: readonly string[], key: ReportKey) {
  const r = REPORTS.find((x) => x.key === key)
  if (!r || !can(perms, 'reports', 'read')) return false
  if (key === 'kunjungan') return can(perms, 'guestbook', 'read') || can(perms, 'sales', 'read') || can(perms, 'agendas', 'read')
  return r.needs.every(([m, a]) => can(perms, m, a))
}

const isDay = (s: string | undefined) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`))

/** Periode laporan (WIB). Bawaan: awal bulan ini s.d. hari ini. Maks. 5 tahun. */
export function resolvePeriod(today: string, from?: string, to?: string) {
  let t = isDay(to) ? to! : today
  let f = isDay(from) ? from! : `${t.slice(0, 7)}-01`
  if (f > t) [f, t] = [t, f]
  const max = new Date(Date.parse(`${t}T00:00:00Z`) - 5 * 366 * 86_400_000).toISOString().slice(0, 10)
  if (f < max) f = max
  return { from: f, to: t }
}

/** Pilihan cepat periode */
export function quickRanges(today: string) {
  const y = Number(today.slice(0, 4)); const m = Number(today.slice(5, 7))
  const pm = m === 1 ? 12 : m - 1; const py = m === 1 ? y - 1 : y
  const lastDay = (yy: number, mm: number) => new Date(Date.UTC(yy, mm, 0)).getUTCDate()
  const p2 = (n: number) => String(n).padStart(2, '0')
  return [
    { label: 'Bulan ini', from: `${y}-${p2(m)}-01`, to: today },
    { label: 'Bulan lalu', from: `${py}-${p2(pm)}-01`, to: `${py}-${p2(pm)}-${p2(lastDay(py, pm))}` },
    { label: 'Tahun ini', from: `${y}-01-01`, to: today },
    { label: 'Tahun lalu', from: `${y - 1}-01-01`, to: `${y - 1}-12-31` },
  ]
}
