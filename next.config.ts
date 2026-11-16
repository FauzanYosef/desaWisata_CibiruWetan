import type { NextConfig } from 'next'

// Host Supabase Storage diambil dari env agar next/image dapat mengoptimalkan gambar unggahan.
const supabaseUrl = (() => {
  try {
    return process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : null
  } catch {
    return null
  }
})()
const supabaseHost = supabaseUrl?.hostname ?? null
const supabaseProtocol = supabaseUrl?.protocol === 'http:' ? 'http' : 'https'
// Supabase lokal (`npx supabase start`) berjalan di 127.0.0.1; Next 16 memblokir optimasi gambar dari IP lokal.
// Hanya diizinkan bila Supabase memang di mesin ini — di produksi (supabase.co) tetap nonaktif.
const isLocalSupabase = supabaseHost === '127.0.0.1' || supabaseHost === 'localhost'

// URL situs untuk canonical, Open Graph, sitemap. Bila NEXT_PUBLIC_SITE_URL kosong atau masih localhost
// saat build di Vercel, pakai domain produksi Vercel (atau URL deploy preview) agar metadata tidak menunjuk localhost.
const siteUrl = (() => {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim()
  const isLocal = !configured || /\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(configured)
  if (process.env.VERCEL && isLocal) {
    const host = process.env.VERCEL_ENV === 'production' ? process.env.VERCEL_PROJECT_PRODUCTION_URL : process.env.VERCEL_URL
    if (host) return `https://${host}`
  }
  return configured || 'http://localhost:3000'
})()

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
]

const nextConfig: NextConfig = {
  poweredByHeader: false,
  env: { NEXT_PUBLIC_SITE_URL: siteUrl },
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: supabaseHost
      ? [{ protocol: supabaseProtocol, hostname: supabaseHost, pathname: '/storage/v1/object/public/**' }]
      : [],
    dangerouslyAllowLocalIP: isLocalSupabase,
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }]
  },
  experimental: { serverActions: { bodySizeLimit: '4mb' } },
  turbopack: {
    rules: {
      '*.css': { loaders: ['@tailwindcss/turbopack'], as: '*.css' },
    },
  },
}

export default nextConfig
