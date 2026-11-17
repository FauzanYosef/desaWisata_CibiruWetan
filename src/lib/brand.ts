import { safeUrl } from '@/lib/utils'

/** Logo & ikon situs dari Pengaturan Website (grup "Logo & Favicon"), dengan cadangan berkas bawaan di /public/brand. */
export const BRAND_DEFAULTS = {
  logo: '/brand/logo-color.png',
  logoWhite: '/brand/logo-white.png',
  icon: '/brand/icon.png',
  appleIcon: '/brand/apple-icon.png',
} as const

export function brandAssets(settings: Record<string, unknown>) {
  const pick = (key: string) => {
    const v = settings[key]
    return typeof v === 'string' && v.trim() ? safeUrl(v.trim()) : null
  }
  const icon = pick('logo_url')
  return {
    logo: pick('brand_logo') ?? BRAND_DEFAULTS.logo,
    logoWhite: pick('brand_logo_white') ?? BRAND_DEFAULTS.logoWhite,
    icon: icon ?? BRAND_DEFAULTS.icon,
    appleIcon: icon ?? BRAND_DEFAULTS.appleIcon,
  }
}
