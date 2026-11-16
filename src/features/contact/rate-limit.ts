/** IP pengunjung dari header proxy (Vercel mengisi x-forwarded-for / x-real-ip). */
export function clientIp(h: Pick<Headers, 'get'>): string {
  const forwarded = h.get('x-forwarded-for')?.split(',')[0]?.trim()
  return forwarded || h.get('x-real-ip')?.trim() || 'unknown'
}

/**
 * Kunci rate limit: hash SHA-256 dari IP + garam rahasia, sehingga IP mentah tidak tersimpan
 * dan kunci orang lain tidak bisa ditebak untuk dihabiskan kuotanya.
 */
export async function rateLimitBucket(scope: string, ip: string, salt = process.env.RATE_LIMIT_SALT || process.env.SUPABASE_SERVICE_ROLE_KEY || 'cibiru-wetan') {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${ip}`))
  const hex = Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')
  return `${scope}:${hex.slice(0, 32)}`
}
