import { Toaster } from 'sonner'
import { Navbar } from '@/components/layout/navbar'
import { Footer } from '@/components/layout/footer'
import { FloatingWhatsApp } from '@/components/public/floating-whatsapp'
import { JsonLd } from '@/components/shared/json-ld'
import { getNav, getSettings } from '@/lib/data/public'
import { organizationLd } from '@/lib/seo'
import { siteConfig } from '@/config/site'
import { brandAssets } from '@/lib/brand'

export const revalidate = 60

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const [settings, header, footer] = await Promise.all([getSettings(), getNav('header'), getNav('footer')])
  const brand = brandAssets(settings)
  return (
    <>
      <Navbar items={header} siteName={String(settings.site_name || siteConfig.name)} logo={brand.logo} logoWhite={brand.logoWhite} />
      <main id="konten">{children}</main>
      <Footer settings={settings} nav={header} footerNav={footer} logoWhite={brand.logoWhite} />
      <FloatingWhatsApp phone={String(settings.contact_whatsapp || '')} />
      <JsonLd data={organizationLd(settings)} />
      <Toaster position="top-center" richColors />
    </>
  )
}
