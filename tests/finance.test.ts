import { describe, expect, it } from 'vitest'
import { expenseSchema, invoiceSchema, invoiceTotals, lineAmount, paymentSchema, reasonSchema } from '@/features/finance/schema'

const uuid = '11111111-1111-4111-8111-111111111111'

describe('perhitungan invoice (sama dengan database)', () => {
  it('contoh spesifikasi: 35 peserta × Rp150.000 = Rp5.250.000', () => {
    expect(invoiceTotals([{ qty: 35, unit_price: 150000 }])).toEqual({ subtotal: 5250000, total: 5250000 })
  })
  it('diskon tidak membuat total negatif; qty desimal dibulatkan', () => {
    expect(invoiceTotals([{ qty: 1, unit_price: 100000 }], 150000).total).toBe(0)
    expect(lineAmount({ qty: 1.5, unit_price: 33333 })).toBe(50000)
    expect(invoiceTotals([{ qty: '2', unit_price: '25000' }, { qty: 1, unit_price: 10000 }], '5000')).toEqual({ subtotal: 60000, total: 55000 })
  })
  it('contoh pengeluaran spesifikasi = Rp2.750.000, keuntungan Rp2.500.000', () => {
    const biaya = invoiceTotals([{ qty: 1, unit_price: 500000 }, { qty: 35, unit_price: 50000 }, { qty: 1, unit_price: 300000 }, { qty: 1, unit_price: 200000 }]).total
    expect(biaya).toBe(2750000)
    expect(5250000 - biaya).toBe(2500000)
  })
})

describe('validasi', () => {
  const base = { addressed_to: 'Pemkab Uji', visit_date: '2026-12-10', items: [{ description: 'Paket', qty: 35, unit_price: 150000 }] }
  it('invoice valid & wajib tanggal kunjungan serta rincian', () => {
    expect(invoiceSchema.safeParse(base).success).toBe(true)
    expect(invoiceSchema.safeParse({ ...base, visit_date: '' }).success).toBe(false)
    expect(invoiceSchema.safeParse({ ...base, items: [] }).success).toBe(false)
    expect(invoiceSchema.safeParse({ ...base, items: [{ description: 'x', qty: 0, unit_price: 1 }] }).success).toBe(false)
    expect(invoiceSchema.safeParse({ ...base, items: [{ description: 'x', qty: 1, unit_price: -5 }] }).success).toBe(false)
  })
  it('pembayaran harus > 0 dan memakai request_id', () => {
    const p = { request_id: uuid, invoice_id: uuid, amount: 1000, paid_at: '2026-11-26', method: 'transfer', account_id: uuid }
    expect(paymentSchema.safeParse(p).success).toBe(true)
    expect(paymentSchema.safeParse({ ...p, amount: 0 }).success).toBe(false)
    expect(paymentSchema.safeParse({ ...p, request_id: 'x' }).success).toBe(false)
    expect(paymentSchema.safeParse({ ...p, method: 'cek' }).success).toBe(false)
  })
  it('pengeluaran minimal satu rincian; alasan pembatalan wajib', () => {
    expect(expenseSchema.safeParse({ request_id: uuid, expense_date: '2026-11-26', account_id: uuid, category: 'Operasional', description: 'Listrik', items: [] }).success).toBe(false)
    expect(reasonSchema.safeParse('ok').success).toBe(false)
    expect(reasonSchema.safeParse('salah input').success).toBe(true)
  })
})
