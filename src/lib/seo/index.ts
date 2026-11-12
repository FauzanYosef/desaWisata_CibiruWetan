import type { Metadata } from 'next'
import { siteConfig } from '@/config/site'
import { stripHtml, truncate } from '@/lib/utils'

export const absoluteUrl = (path = '/') => (path.startsWith('http') ? path : `${siteConfig.url}${path.startsWith('/') ? path : `/${path}`}`)

export function buildMetadata({ title, description, path = '/', image, type = 'website', noIndex }: {
  title?: string | null; description?: string | null; path?: string; image?: string | null; type?: 'website' | 'article'; noIndex?: boolean
}): Metadata {
  const desc = truncate(description || siteConfig.description, 160)
  const img = image ? absoluteUrl(image) : undefined
  return {
    title: title || undefined,
    description: desc,
    alternates: { canonical: absoluteUrl(path) },
    robots: noIndex ? { index: false, follow: false } : undefined,
    openGraph: { title: title || siteConfig.name, description: desc, url: absoluteUrl(path), siteName: siteConfig.name, locale: siteConfig.locale, type, images: img ? [{ url: img }] : undefined },
    twitter: { card: 'summary_large_image', title: title || siteConfig.name, description: desc, images: img ? [img] : undefined },
  }
}

export const breadcrumbLd = (items: { name: string; path: string }[]) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: absoluteUrl(it.path) })),
})

export const attractionLd = (d: Record<string, any>) => ({ // eslint-disable-line @typescript-eslint/no-explicit-any
  '@context': 'https://schema.org', '@type': 'TouristAttraction', name: d.name, description: stripHtml(d.short_description || d.description || ''),
  url: absoluteUrl(`/destinasi/${d.slug}`), image: d.cover_image_url ? absoluteUrl(d.cover_image_url) : undefined,
  address: d.address ? { '@type': 'PostalAddress', streetAddress: d.address, addressCountry: 'ID' } : undefined,
  geo: d.latitude != null && d.longitude != null ? { '@type': 'GeoCoordinates', latitude: Number(d.latitude), longitude: Number(d.longitude) } : undefined,
  openingHours: d.opening_hours || undefined,
  isAccessibleForFree: undefined,
})

export const articleLd = (a: Record<string, any>) => ({ // eslint-disable-line @typescript-eslint/no-explicit-any
  '@context': 'https://schema.org', '@type': 'Article', headline: a.title, description: truncate(a.excerpt || a.content, 160),
  image: a.cover_image_url ? [absoluteUrl(a.cover_image_url)] : undefined, datePublished: a.published_at, dateModified: a.updated_at,
  author: { '@type': 'Person', name: a.author_name || siteConfig.name },
  publisher: { '@type': 'Organization', name: siteConfig.name }, mainEntityOfPage: absoluteUrl(`/berita/${a.slug}`),
})

export const organizationLd = (s: Record<string, unknown>) => ({
  '@context': 'https://schema.org', '@type': 'TouristInformationCenter', name: String(s.site_name || siteConfig.name), url: siteConfig.url,
  description: String(s.site_description || siteConfig.description),
  address: s.contact_address ? { '@type': 'PostalAddress', streetAddress: String(s.contact_address), addressCountry: 'ID' } : undefined,
  email: s.contact_email || undefined,
})
