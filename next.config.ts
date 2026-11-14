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

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
]

const nextConfig: NextConfig = {
  poweredByHeader: false,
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
