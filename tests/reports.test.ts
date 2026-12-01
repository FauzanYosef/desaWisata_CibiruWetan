import { describe, expect, it } from 'vitest'
import { buildXlsx, crc32, zipStore } from '@/lib/files/xlsx'
import { quickRanges, resolvePeriod, canSeeReport } from '@/features/reports/types'
import { fmtCell, reportToSheets } from '@/features/reports/format'

describe('xlsx tanpa dependensi', () => {
  it('CRC32 standar', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
  })
  it('ZIP diawali tanda tangan PK dan diakhiri end-of-central-directory', () => {
    const z = zipStore([{ name: 'a.txt', data: new TextEncoder().encode('halo') }])
    expect([z[0], z[1], z[2], z[3]]).toEqual([0x50, 0x4b, 0x03, 0x04])
    const end = z.length - 22
    expect(new DataView(z.buffer).getUint32(end, true)).toBe(0x06054b50)
  })
  it('workbook memuat sheet, teks di-escape, nama sheet aman', () => {
    const x = buildXlsx([{ name: 'Kas/Bank: [uji]', rows: [['A & <b>', 1500000]], moneyCols: [1] }, { name: 'Kas/Bank: [uji]', rows: [] }])
    const s = new TextDecoder().decode(x)
    expect(s).toContain('A &amp; &lt;b&gt;')
    expect(s).toContain('name="Kas Bank   uji"')
    expect(s).toContain('name="Kas Bank   uji (2)"')
    expect(s).toContain('<v>1500000</v>')
  })
})

describe('periode laporan', () => {
  it('bawaan: awal bulan s.d. hari ini; tanggal terbalik ditukar; batas 5 tahun', () => {
    expect(resolvePeriod('2026-12-01')).toEqual({ from: '2026-12-01', to: '2026-12-01' })
    expect(resolvePeriod('2026-12-01', '2026-11-30', '2026-11-01')).toEqual({ from: '2026-11-01', to: '2026-11-30' })
    expect(resolvePeriod('2026-12-01', 'x', '2026-11-30').from).toBe('2026-11-01')
    expect(resolvePeriod('2026-12-01', '2000-01-01', '2026-12-01').from > '2021-01-01').toBe(true)
  })
  it('pilihan cepat bulan lalu melewati pergantian tahun', () => {
    expect(quickRanges('2026-01-15')[1]).toEqual({ label: 'Bulan lalu', from: '2025-12-01', to: '2025-12-31' })
    expect(quickRanges('2028-03-10')[1].to).toBe('2028-02-29')
  })
  it('hak lihat laporan mengikuti izin modul', () => {
    expect(canSeeReport(['reports.read', 'cash.read'], 'keuangan')).toBe(true)
    expect(canSeeReport(['reports.read'], 'keuangan')).toBe(false)
    expect(canSeeReport(['cash.read'], 'keuangan')).toBe(false)
    expect(canSeeReport(['reports.read', 'guestbook.read'], 'kunjungan')).toBe(true)
  })
})

describe('format laporan', () => {
  it('rupiah, angka, kosong', () => {
    expect(fmtCell(2500000, 'money')).toMatch(/2\.500\.000/)
    expect(fmtCell(null)).toBe('—')
    expect(fmtCell(1234, 'number')).toBe('1.234')
  })
  it('satu sheet per bagian, header tebal, baris total', () => {
    const sheets = reportToSheets({ key: 'keuangan', title: 'Laporan Keuangan', from: '2026-11-01', to: '2026-11-30', generatedAt: '', sections: [
      { title: 'Ringkasan kas', columns: [{ key: 'akun', label: 'Akun' }, { key: 'akhir', label: 'Saldo', type: 'money' }], rows: [{ akun: 'Kas Tunai', akhir: 5000 }], totals: { akun: 'Total', akhir: 5000 } },
    ] }, 'Desa Wisata')
    expect(sheets).toHaveLength(1)
    const rows = sheets[0].rows
    expect(rows.at(-1)).toEqual(['Total', 5000])
    expect(sheets[0].moneyCols).toContain(1)
    expect(sheets[0].boldRows).toContain(rows.length - 1)
  })
})
