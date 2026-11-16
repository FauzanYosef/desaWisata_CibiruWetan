import { describe, expect, it } from 'vitest'
import { formatRupiah, normalizePhone, safeUrl, slugify, whatsappLink } from '@/lib/utils'
import { sanitizeRichText } from '@/lib/utils/sanitize'
import { contactSchema } from '@/lib/validations/cms'

describe('nomor WhatsApp', () => {
  it('menormalkan ke format 62', () => {
    expect(normalizePhone('0812-2072-9142')).toBe('6281220729142')
    expect(normalizePhone('+62 812 2072 9142')).toBe('6281220729142')
    expect(normalizePhone('')).toBeNull()
  })
  it('membuat tautan wa.me dengan pesan ter-encode', () => {
    expect(whatsappLink('0812', 'Halo & salam')).toBe('https://wa.me/62812?text=Halo%20%26%20salam')
    expect(whatsappLink(null)).toBeNull()
  })
})

describe('safeUrl', () => {
  it('hanya mengizinkan http(s) dan path internal', () => {
    expect(safeUrl('/berita')).toBe('/berita')
    expect(safeUrl('https://example.com/a')).toBe('https://example.com/a')
    expect(safeUrl('javascript:alert(1)')).toBeNull()
    expect(safeUrl('//evil.com')).toBeNull()
    expect(safeUrl('data:text/html,x')).toBeNull()
  })
})

describe('format', () => {
  it('slugify & rupiah', () => {
    expect(slugify('Ngaléuweung di Manglayang!')).toBe('ngaleuweung-di-manglayang')
    expect(formatRupiah(1050000)?.replace(/\s/g, ' ')).toBe('Rp 1.050.000')
    expect(formatRupiah(null)).toBeNull()
  })
})

describe('sanitizeRichText', () => {
  it('membuang script dan event handler', () => {
    const out = sanitizeRichText('<p onclick="x()">Hai<script>alert(1)</script></p><a href="javascript:alert(1)">t</a>')
    expect(out).not.toMatch(/script|onclick|javascript:/i)
    expect(out).toContain('Hai')
  })
})

describe('contactSchema', () => {
  it('menerima pesan valid dan menolak email salah', () => {
    expect(contactSchema.safeParse({ name: 'Rina', message: 'Halo pengelola', email: '' }).success).toBe(true)
    expect(contactSchema.safeParse({ name: 'Rina', message: 'Halo pengelola', email: 'bukan-email' }).success).toBe(false)
  })
  it('honeypot terisi ditolak skema', () => {
    expect(contactSchema.safeParse({ name: 'Bot', message: 'spam spam', website: 'http://x' }).success).toBe(false)
  })
})
