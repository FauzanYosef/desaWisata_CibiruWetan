import { describe, expect, it } from 'vitest'
import { BRAND_DEFAULTS, brandAssets } from '@/lib/brand'

describe('logo & favicon dari pengaturan', () => {
  it('memakai logo bawaan bila pengaturan kosong', () => {
    expect(brandAssets({})).toEqual(BRAND_DEFAULTS)
    expect(brandAssets({ brand_logo: '  ', logo_url: '' }).logo).toBe(BRAND_DEFAULTS.logo)
  })
  it('memakai URL yang diunggah admin', () => {
    const a = brandAssets({ brand_logo: 'https://x.supabase.co/a.png', logo_url: 'https://x.supabase.co/i.png' })
    expect(a.logo).toBe('https://x.supabase.co/a.png')
    expect(a.icon).toBe('https://x.supabase.co/i.png')
    expect(a.appleIcon).toBe('https://x.supabase.co/i.png')
  })
  it('menolak URL berbahaya', () => {
    expect(brandAssets({ brand_logo: 'javascript:alert(1)' }).logo).toBe(BRAND_DEFAULTS.logo)
  })
})
