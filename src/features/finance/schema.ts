import { z } from 'zod'
import { formatRupiah } from '@/lib/utils'

export const rp = (v: number | string | null | undefined) => formatRupiah(Number(v ?? 0)) ?? 'Rp0'

export type InvoiceStatus = 'unpaid' | 'partial' | 'paid' | 'cancelled'
/** Warna status mengikuti Spesifikasi SMDW §4.1: merah, kuning, hijau, abu-abu. */
export const INVOICE_STATUS: Record<InvoiceStatus, { label: string; variant: 'danger' | 'review' | 'published' | 'archived' }> = {
  unpaid: { label: 'Belum Dibayar', variant: 'danger' },
  partial: { label: 'Dibayar Sebagian', variant: 'review' },
  paid: { label: 'Lunas', variant: 'published' },
  cancelled: { label: 'Dibatalkan', variant: 'archived' },
}
export const PAYMENT_METHODS = { tunai: 'Tunai', transfer: 'Transfer bank', qris: 'QRIS', lainnya: 'Lainnya' } as const
export const DEBT_KINDS = { hutang: 'Hutang', piutang: 'Piutang' } as const
export const DEBT_STATUS = {
  open: { label: 'Belum dibayar', variant: 'danger' }, partial: { label: 'Sebagian', variant: 'review' },
  paid: { label: 'Lunas', variant: 'published' }, cancelled: { label: 'Dibatalkan', variant: 'archived' },
} as const
export const AGENDA_KINDS = { kunjungan: 'Kunjungan', rapat: 'Rapat', pelatihan: 'Pelatihan', studi_banding: 'Studi banding', undangan: 'Undangan', lainnya: 'Lainnya' } as const
export const AGENDA_STATUS = { terjadwal: 'Terjadwal', selesai: 'Selesai', dibatalkan: 'Dibatalkan' } as const
export const ACCOUNT_KINDS = { tunai: 'Tunai', bank: 'Bank', lainnya: 'Lainnya' } as const
export const CASH_IN_CATEGORIES = ['Penjualan', 'Donasi', 'Hibah / bantuan', 'Iuran', 'Pendapatan lain']
export const CASH_OUT_CATEGORIES = ['Biaya kegiatan', 'Operasional', 'Pembelian barang', 'Honor', 'Konsumsi', 'Transportasi', 'Pengeluaran lain']

const money = z.coerce.number().int('Nominal harus bilangan bulat').min(0).max(99_999_999_999)
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal tidak valid')
const optDate = z.union([date, z.literal('')]).optional()
const text = (max: number) => z.string().trim().max(max)

export const lineSchema = z.object({
  kind: z.enum(['package', 'product', 'custom']).default('custom'),
  ref_id: z.union([z.uuid(), z.literal('')]).optional(),
  description: z.string().trim().min(1, 'Keterangan rincian wajib diisi').max(200),
  qty: z.coerce.number().positive('Jumlah harus lebih dari 0').max(100000),
  unit_price: money,
})
export type Line = z.infer<typeof lineSchema>

export const invoiceSchema = z.object({
  id: z.uuid().optional(),
  addressed_to: z.string().trim().min(2, 'Isi "Ditujukan kepada"').max(160),
  institution: text(160).optional(),
  phone: text(30).optional(),
  city: text(80).optional(),
  package_id: z.union([z.uuid(), z.literal('')]).optional(),
  participants: z.union([z.coerce.number().int().min(1).max(100000), z.literal('')]).optional(),
  issue_date: optDate,
  visit_date: date,
  due_date: optDate,
  discount: money.default(0),
  notes: text(2000).optional(),
  items: z.array(lineSchema).min(1, 'Minimal satu rincian').max(50),
})

export const paymentSchema = z.object({
  request_id: z.uuid(), invoice_id: z.uuid(), amount: money.refine((v) => v > 0, 'Nominal harus lebih dari 0'), paid_at: date,
  method: z.enum(['tunai', 'transfer', 'qris', 'lainnya']), account_id: z.uuid(), proof_path: text(300).optional(), note: text(500).optional(),
})

export const cashSchema = z.object({
  request_id: z.uuid(), account_id: z.uuid(), tx_date: date, direction: z.enum(['in', 'out']),
  amount: money.refine((v) => v > 0, 'Nominal harus lebih dari 0'), category: z.string().trim().min(2).max(60), description: z.string().trim().min(2, 'Isi keterangan').max(300),
})

export const accountSchema = z.object({
  id: z.uuid().optional(), name: z.string().trim().min(2).max(80), kind: z.enum(['tunai', 'bank', 'lainnya']),
  opening_balance: z.coerce.number().int().min(-99_999_999_999).max(99_999_999_999), opening_date: date, is_active: z.boolean().optional(),
})

export const expenseSchema = z.object({
  request_id: z.uuid(), expense_date: date, account_id: z.uuid(), invoice_id: z.union([z.uuid(), z.literal('')]).optional(),
  category: z.string().trim().min(2).max(60), description: z.string().trim().min(2, 'Isi keterangan').max(300), proof_path: text(300).optional(),
  items: z.array(lineSchema.pick({ description: true, qty: true, unit_price: true })).min(1, 'Minimal satu rincian').max(50),
})

export const debtSchema = z.object({
  id: z.uuid().optional(), kind: z.enum(['hutang', 'piutang']), party: z.string().trim().min(2, 'Isi pihak terkait').max(160),
  description: text(1000).optional(), amount: money.refine((v) => v > 0, 'Nominal harus lebih dari 0'),
  issued_date: date, due_date: optDate, attachment_path: text(300).optional(),
})

export const debtPaymentSchema = z.object({
  request_id: z.uuid(), debt_id: z.uuid(), amount: money.refine((v) => v > 0, 'Nominal harus lebih dari 0'), paid_at: date, account_id: z.uuid(), note: text(500).optional(),
})

export const consumerSchema = z.object({
  id: z.uuid(), name: z.string().trim().min(2).max(160), institution: text(160).optional(), phone: text(30).optional(),
  city: text(80).optional(), email: z.union([z.email(), z.literal('')]).optional(), notes: text(2000).optional(),
})

export const agendaSchema = z.object({
  id: z.uuid().optional(), title: z.string().trim().min(2, 'Isi judul').max(200), kind: z.enum(['kunjungan', 'rapat', 'pelatihan', 'studi_banding', 'undangan', 'lainnya']),
  starts_at: z.string().min(10), ends_at: z.string().optional(), location: text(200).optional(), description: text(3000).optional(),
  participants: z.union([z.coerce.number().int().min(1).max(100000), z.literal('')]).optional(),
  status: z.enum(['terjadwal', 'selesai', 'dibatalkan']).default('terjadwal'),
  reminder_days: z.array(z.union([z.literal(30), z.literal(7), z.literal(1), z.literal(0)])).max(4).default([7, 1, 0]),
})
/** Pilihan pengingat agenda (Spesifikasi SMDW §8) */
export const REMINDER_OPTIONS = [{ days: 30, label: 'H-30' }, { days: 7, label: 'H-7' }, { days: 1, label: 'H-1' }, { days: 0, label: 'Hari-H' }] as const

export const reasonSchema = z.string().trim().min(3, 'Alasan minimal 3 karakter').max(300)

/** Sama dengan perhitungan di database: amount = round(qty × harga), total = max(subtotal − diskon, 0). */
export function lineAmount(l: { qty: number | string; unit_price: number | string }) {
  return Math.round((Number(l.qty) || 0) * (Number(l.unit_price) || 0))
}
export function invoiceTotals(items: { qty: number | string; unit_price: number | string }[], discount: number | string = 0) {
  const subtotal = items.reduce((s, l) => s + lineAmount(l), 0)
  return { subtotal, total: Math.max(subtotal - (Number(discount) || 0), 0) }
}
