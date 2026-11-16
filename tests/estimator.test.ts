import { describe, expect, it } from 'vitest'
import { DEFAULT_ESTIMATORS, estimatorsSchema, findTier, parseEstimators, type Estimator } from '@/features/estimator/schema'

const edukasi = DEFAULT_ESTIMATORS.find((c) => c.slug === 'wisata-edukasi')!

describe('tarif bawaan', () => {
  it('lolos validasi skema', () => {
    expect(estimatorsSchema.safeParse(DEFAULT_ESTIMATORS).success).toBe(true)
  })
  it('rentang peserta tidak tumpang tindih', () => {
    for (const c of DEFAULT_ESTIMATORS) {
      const t = [...c.tiers].sort((a, b) => a.min - b.min)
      for (let i = 1; i < t.length; i++) expect(t[i].min).toBeGreaterThan(t[i - 1].max)
    }
  })
  it('setiap kalkulator punya daftar fasilitas dari situs lama', () => {
    for (const c of DEFAULT_ESTIMATORS) {
      expect(c.includes.length).toBeGreaterThan(0)
      expect(c.bonuses.length).toBeGreaterThan(0)
    }
  })
  it('data lama tanpa field fasilitas tetap valid (default kosong)', () => {
    const { includes, bonuses, includesLabel, ...old } = edukasi
    void includes; void bonuses; void includesLabel
    const parsed = parseEstimators([old])
    expect(parsed[0].slug).toBe('wisata-edukasi')
    expect(parsed[0].includes).toEqual([])
  })
})

describe('findTier', () => {
  it('memilih tarif sesuai jumlah peserta, termasuk batasnya', () => {
    expect(findTier(edukasi, 10).tier?.price).toBe(1115000)
    expect(findTier(edukasi, 14).tier?.price).toBe(1115000)
    expect(findTier(edukasi, 15).tier?.price).toBe(755000)
    expect(findTier(edukasi, 300).tier?.price).toBe(310000)
  })
  it('memberi alasan bila di luar rentang', () => {
    expect(findTier(edukasi, 9)).toMatchObject({ tier: null, reason: 'below', min: 10 })
    expect(findTier(edukasi, 301)).toMatchObject({ tier: null, reason: 'above', max: 300 })
    expect(findTier(edukasi, 0).reason).toBe('empty')
    expect(findTier(edukasi, Number.NaN).reason).toBe('empty')
  })
  it('mendeteksi celah di antara rentang', () => {
    const c: Estimator = { ...edukasi, tiers: [{ min: 1, max: 5, price: 1 }, { min: 10, max: 20, price: 2 }] }
    expect(findTier(c, 7).reason).toBe('gap')
  })
})

describe('parseEstimators', () => {
  it('memakai tarif bawaan bila belum ada atau rusak', () => {
    expect(parseEstimators(null)).toBe(DEFAULT_ESTIMATORS)
    expect(parseEstimators(undefined)).toBe(DEFAULT_ESTIMATORS)
    expect(parseEstimators([{ slug: 'X Y' }])).toBe(DEFAULT_ESTIMATORS)
  })
  it('menerima daftar kosong dari admin', () => {
    expect(parseEstimators([])).toEqual([])
  })
})

describe('validasi skema', () => {
  it('menolak batas bawah > batas atas', () => {
    const bad = [{ ...edukasi, tiers: [{ min: 20, max: 10, price: 1 }] }]
    expect(estimatorsSchema.safeParse(bad).success).toBe(false)
  })
  it('menolak slug ganda dan harga negatif', () => {
    expect(estimatorsSchema.safeParse([edukasi, edukasi]).success).toBe(false)
    expect(estimatorsSchema.safeParse([{ ...edukasi, addons: [{ label: 'A', price: -1 }] }]).success).toBe(false)
  })
})
