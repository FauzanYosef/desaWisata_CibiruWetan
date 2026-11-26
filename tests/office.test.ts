import { describe, expect, it } from 'vitest'
import {
  archiveSchema, assetSchema, daysUntil, decisionSchema, dispositionSchema, meetingSchema, outgoingStepSchema, purchaseSchema, OFFICE_FOLDERS,
} from '@/features/office/schema'

const uuid = '11111111-1111-4111-8111-111111111111'

describe('aset & pengajuan', () => {
  it('contoh spesifikasi: A012 SmartTV 70 inch Rp9.000.000', () => {
    expect(assetSchema.safeParse({ category_id: uuid, name: 'SmartTV 70 inch', year: 2023, acquisition_cost: 9000000, condition: 'baik' }).success).toBe(true)
    expect(assetSchema.safeParse({ category_id: uuid, name: 'X', condition: 'baik' }).success).toBe(false)
    expect(assetSchema.safeParse({ category_id: uuid, name: 'TV', condition: 'rusak' }).success).toBe(false)
  })
  it('pengajuan wajib harga perkiraan > 0 dan alasan', () => {
    const base = { item_name: 'Sound Portable Simbada', est_price: 350000, method: 'online', reason: 'Untuk kegiatan' }
    expect(purchaseSchema.safeParse(base).success).toBe(true)
    expect(purchaseSchema.safeParse({ ...base, est_price: 0 }).success).toBe(false)
    expect(purchaseSchema.safeParse({ ...base, reason: '' }).success).toBe(false)
  })
  it('penolakan Pimpinan wajib beralasan; persetujuan tidak', () => {
    expect(decisionSchema.safeParse({ id: uuid, approve: true }).success).toBe(true)
    expect(decisionSchema.safeParse({ id: uuid, approve: false, note: '' }).success).toBe(false)
    expect(decisionSchema.safeParse({ id: uuid, approve: false, note: 'Belum prioritas' }).success).toBe(true)
  })
})

describe('kesekretariatan', () => {
  it('disposisi butuh penerima (akun atau nama)', () => {
    expect(dispositionSchema.safeParse({ letter_id: uuid, instruction: 'Hadiri' }).success).toBe(false)
    expect(dispositionSchema.safeParse({ letter_id: uuid, instruction: 'Hadiri', assignee_id: uuid }).success).toBe(true)
    expect(dispositionSchema.safeParse({ letter_id: uuid, instruction: 'Hadiri', assignee_name: 'Ketua RW' }).success).toBe(true)
  })
  it('langkah surat keluar dikenali; kirim wajib tanggal', () => {
    expect(outgoingStepSchema.safeParse({ step: 'submit' }).success).toBe(true)
    expect(outgoingStepSchema.safeParse({ step: 'send' }).success).toBe(false)
    expect(outgoingStepSchema.safeParse({ step: 'send', sent_at: '2026-11-26', sent_via: 'Email' }).success).toBe(true)
    expect(outgoingStepSchema.safeParse({ step: 'approve' }).success).toBe(false)
  })
  it('masa berlaku arsip tidak boleh sebelum tanggal terbit', () => {
    const base = { title: 'SK Pengurus', category: 'sk', access: 'internal' }
    expect(archiveSchema.safeParse({ ...base, issued_date: '2026-01-01', valid_until: '2025-12-31' }).success).toBe(false)
    expect(archiveSchema.safeParse({ ...base, issued_date: '2026-01-01', valid_until: '2029-01-01' }).success).toBe(true)
  })
  it('notulen: daftar hadir & tindak lanjut', () => {
    const r = meetingSchema.safeParse({ title: 'Rapat koordinasi', held_at: '2026-11-26T09:00', attendees: [{ name: 'Budi', present: true }], actions: [{ task: 'Siapkan proposal', pic: 'Sekretaris', due: '' }] })
    expect(r.success).toBe(true)
    expect(r.success && r.data.actions[0].done).toBe(false)
  })
  it('hitung H-minus masa berlaku', () => {
    expect(daysUntil('2026-12-26', '2026-11-26')).toBe(30)
    expect(daysUntil('2026-11-25', '2026-11-26')).toBe(-1)
  })
  it('folder unggah sama dengan pemetaan di database', () => {
    expect(Object.keys(OFFICE_FOLDERS).sort()).toEqual(['arsip', 'aset', 'notulen', 'pembelian', 'pengurus', 'surat-keluar', 'surat-masuk'])
  })
})
