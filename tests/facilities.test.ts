import { describe, expect, it } from 'vitest'
import { facilityItemsSchema, parseFacilityItems } from '@/features/homepage/facilities'

describe('fasilitas beranda', () => {
  it('membaca item yang valid dari settings', () => {
    const items = parseFacilityItems({ items: [{ icon: 'bus', title: 'Transportasi', description: 'OJERA' }] })
    expect(items).toEqual([{ icon: 'bus', title: 'Transportasi', description: 'OJERA' }])
  })
  it('mengabaikan settings kosong atau rusak', () => {
    expect(parseFacilityItems({})).toEqual([])
    expect(parseFacilityItems(null)).toEqual([])
    expect(parseFacilityItems({ items: [{ icon: 'roket', title: 'X' }] })).toEqual([])
  })
  it('menolak judul kosong dan lebih dari 12 item', () => {
    expect(facilityItemsSchema.safeParse([{ icon: 'bus', title: ' ' }]).success).toBe(false)
    expect(facilityItemsSchema.safeParse(Array.from({ length: 13 }, () => ({ icon: 'bus', title: 'A' }))).success).toBe(false)
  })
})
