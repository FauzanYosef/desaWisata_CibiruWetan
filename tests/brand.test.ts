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

import { editUserSchema, generatePassword } from '@/features/users/schema'
describe('edit pengguna', () => {
  it('kata sandi kosong berarti tidak diubah; kurang dari 10 ditolak', () => {
    expect(editUserSchema.parse({ full_name: 'Ani', email: 'Ani@Contoh.id' })).toMatchObject({ password: '', email: 'ani@contoh.id' })
    expect(editUserSchema.safeParse({ full_name: 'Ani', email: 'a@b.id', password: 'pendek' }).success).toBe(false)
  })
  it('kata sandi acak memenuhi aturan dan bervariasi', () => {
    const a = generatePassword(); const b = generatePassword()
    expect(a).toHaveLength(14)
    expect(a).toMatch(/[A-Z]/); expect(a).toMatch(/[a-z]/); expect(a).toMatch(/[2-9]/); expect(a).toMatch(/[!@#$%&*?]/)
    expect(a).not.toMatch(/[0O1lI]/)
    expect(a).not.toBe(b)
    expect(editUserSchema.safeParse({ full_name: 'Ani', email: 'a@b.id', password: a }).success).toBe(true)
  })
})
