import { describe, expect, it } from 'vitest'
import { formatError, numberScope, renderNumber, sequenceSchema } from '@/features/numbering/format'
import { ACTIONS, can, groupModules } from '@/lib/permissions'

// Nilai yang diharapkan sama dengan keluaran public.render_document_number() di PostgreSQL (diuji manual).
describe('renderNumber', () => {
  it('format default', () => {
    expect(renderNumber('INV-{TAHUN}-{NO}', 1, 3, '2026-11-26')).toBe('INV-2026-001')
    expect(renderNumber('{NO}/DW-CW/{ROMAWI}/{TAHUN}', 1, 3, '2026-11-26')).toBe('001/DW-CW/XI/2026')
    expect(renderNumber('{KODE}{NO}', 12, 3, '2026-11-26', 'a')).toBe('A012')
    expect(renderNumber('PB/{ROMAWI}/{TAHUN}/{NO}', 42, 4, '2026-03-05')).toBe('PB/III/2026/0042')
  })
  it('token lain dan nomor melebihi padding', () => {
    expect(renderNumber('{TGL}{BULAN}{TH}-{NO}', 1234, 3, '2026-01-09')).toBe('090126-1234')
  })
})

describe('formatError', () => {
  it('menerima format valid', () => {
    for (const f of ['INV-{TAHUN}-{NO}', '{NO}/DW-CW/{ROMAWI}/{TAHUN}', '{KODE}{NO}', 'SM {TAHUN}.{NO}']) expect(formatError(f)).toBeNull()
  })
  it('menolak format tanpa {NO}, karakter berbahaya, atau token salah ketik', () => {
    expect(formatError('INV-{TAHUN}')).toMatch(/\{NO\}/)
    expect(formatError('{NO}<script>')).not.toBeNull()
    expect(formatError('{NO}-{TAHN}')).not.toBeNull()
    expect(formatError('{N')).not.toBeNull()
    expect(sequenceSchema.safeParse({ key: 'invoice', label: 'Invoice', format: '{NO}"', padding: 3, reset_period: 'yearly' }).success).toBe(false)
  })
})

describe('numberScope', () => {
  it('sama dengan public.number_scope()', () => {
    expect(numberScope('yearly', '2026-11-26')).toBe('2026|')
    expect(numberScope('monthly', '2026-11-26')).toBe('2026-11|')
    expect(numberScope('never', '2026-11-26', ' a ')).toBe('-|A')
  })
})

describe('permissions', () => {
  it('aksi baru tersedia', () => {
    expect(ACTIONS).toEqual(expect.arrayContaining(['approve', 'cancel', 'export']))
    expect(can(['purchases.approve'], 'purchases', 'approve')).toBe(true)
    expect(can(['purchases.read'], 'purchases', 'approve')).toBe(false)
  })
  it('mengelompokkan modul, modul tak dikenal masuk "Lainnya"', () => {
    const g = groupModules(['sales', 'cash', 'articles', 'users', 'aneh'])
    expect(g.map((x) => x.title)).toEqual(['Penjualan & Keuangan', 'Konten Website', 'Sistem', 'Lainnya'])
    expect(g[0].modules).toEqual(['sales', 'cash'])
  })
})
