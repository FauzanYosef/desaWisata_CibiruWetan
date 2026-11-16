import { describe, expect, it } from 'vitest'
import { clientIp, rateLimitBucket } from '@/features/contact/rate-limit'

const h = (o: Record<string, string>) => new Headers(o)

describe('clientIp', () => {
  it('mengambil IP pertama dari x-forwarded-for', () => {
    expect(clientIp(h({ 'x-forwarded-for': '1.2.3.4, 10.0.0.1' }))).toBe('1.2.3.4')
    expect(clientIp(h({ 'x-real-ip': '5.6.7.8' }))).toBe('5.6.7.8')
    expect(clientIp(h({}))).toBe('unknown')
  })
})

describe('rateLimitBucket', () => {
  it('deterministik, berbeda per IP, dan tidak memuat IP mentah', async () => {
    const a1 = await rateLimitBucket('contact', '1.2.3.4', 'garam')
    const a2 = await rateLimitBucket('contact', '1.2.3.4', 'garam')
    const b = await rateLimitBucket('contact', '1.2.3.5', 'garam')
    expect(a1).toBe(a2)
    expect(a1).not.toBe(b)
    expect(a1).toMatch(/^contact:[0-9a-f]{32}$/)
    expect(a1).not.toContain('1.2.3.4')
    expect(a1.length).toBeLessThanOrEqual(200)
  })
  it('garam berbeda menghasilkan kunci berbeda', async () => {
    expect(await rateLimitBucket('contact', '1.2.3.4', 'a')).not.toBe(await rateLimitBucket('contact', '1.2.3.4', 'b'))
  })
})
