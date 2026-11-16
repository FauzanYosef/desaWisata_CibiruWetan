import { describe, expect, it } from 'vitest'
import { eventDays, jakartaDay } from '@/lib/utils'
import { registrationSchema, seatsLeft } from '@/features/events/registration'

describe('tanggal agenda (Asia/Jakarta)', () => {
  it('memakai tanggal WIB, bukan UTC', () => {
    expect(jakartaDay('2026-12-05T18:30:00Z')).toBe('2026-12-06') // 01.30 WIB
  })
  it('mencakup semua hari acara multi-hari', () => {
    expect(eventDays('2026-12-06T01:00:00Z', '2026-12-08T10:00:00Z')).toEqual(['2026-12-06', '2026-12-07', '2026-12-08'])
    expect(eventDays('2026-12-06T01:00:00Z', null)).toEqual(['2026-12-06'])
  })
})

describe('pendaftaran agenda', () => {
  const base = { event_id: '7c9e6679-7425-40de-944b-e07fc1f90ae7', name: 'Budi', phone: '0812 3456 789', participants: '3' }
  it('menerima isian valid dan mengubah jumlah peserta menjadi angka', () => {
    const r = registrationSchema.safeParse(base)
    expect(r.success).toBe(true)
    expect(r.success && r.data.participants).toBe(3)
  })
  it('menolak nomor berisi huruf dan peserta 0', () => {
    expect(registrationSchema.safeParse({ ...base, phone: 'abc12345' }).success).toBe(false)
    expect(registrationSchema.safeParse({ ...base, participants: '0' }).success).toBe(false)
  })
  it('menghitung sisa kuota', () => {
    expect(seatsLeft(50, 12)).toBe(38)
    expect(seatsLeft(10, 15)).toBe(0)
    expect(seatsLeft(null, 5)).toBeNull()
  })
})

import { parseEbooklet, spreads } from '@/features/ebooklet/schema'
describe('e-booklet', () => {
  it('menyusun halaman: sampul sendiri, lalu berpasangan', () => {
    expect(spreads(10)).toEqual([[null, 0], [1, 2], [3, 4], [5, 6], [7, 8], [9, null]])
    expect(spreads(3)).toEqual([[null, 0], [1, 2]])
    expect(spreads(0)).toEqual([])
  })
  it('menolak data rusak dan URL berbahaya', () => {
    expect(parseEbooklet(null)).toBeNull()
    expect(parseEbooklet({ title: 'A', pages: ['javascript:alert(1)'] })).toBeNull()
    expect(parseEbooklet({ title: 'A', pages: ['https://x.supabase.co/a.webp'] })?.pages).toHaveLength(1)
  })
})
