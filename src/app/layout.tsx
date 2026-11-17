import type { Metadata, Viewport } from 'next'
import { DM_Serif_Display, Plus_Jakarta_Sans } from 'next/font/google'
import Script from 'next/script'
import { siteConfig } from '@/config/site'
import { getSettings } from '@/lib/data/public'
import { brandAssets } from '@/lib/brand'
import './globals.css'

const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta', display: 'swap' })
const dmSerif = DM_Serif_Display({ subsets: ['latin'], weight: '400', variable: '--font-dm-serif', display: 'swap' })

const baseMetadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: { default: `${siteConfig.name} — Wisata, Budaya, dan Produk Lokal`, template: `%s | ${siteConfig.name}` },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  openGraph: { type: 'website', locale: siteConfig.locale, siteName: siteConfig.name },
  twitter: { card: 'summary_large_image' },
}

/** Favicon & ikon aplikasi diambil dari Pengaturan Website → Logo & Favicon (cadangan: /public/brand). */
export async function generateMetadata(): Promise<Metadata> {
  const { icon, appleIcon } = brandAssets(await getSettings())
  return { ...baseMetadata, icons: { icon: [{ url: icon }], shortcut: [{ url: icon }], apple: [{ url: appleIcon }] } }
}
export const viewport: Viewport = { themeColor: '#174C3C', width: 'device-width', initialScale: 1 }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={siteConfig.defaultLocale} className={`${jakarta.variable} ${dmSerif.variable}`}>
      <body className="min-h-screen font-sans">
        {children}
        {/* Vercel Web Analytics (tanpa cookie). Aktifkan di Vercel → proyek → tab Analytics. Hanya dimuat di Vercel. */}
        {process.env.VERCEL === '1' && <Script src="/_vercel/insights/script.js" strategy="afterInteractive" />}
      </body>
    </html>
  )
}
