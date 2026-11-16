export type ContentStatus = 'draft' | 'review' | 'published' | 'archived'
export type Row = Record<string, unknown> & { id: string }

export interface SectionRow {
  id: string
  section_key: string
  sort_order: number
  is_visible: boolean
  eyebrow: string | null
  title: string | null
  subtitle: string | null
  description: string | null
  image_url: string | null
  image_alt: string | null
  cta_label: string | null
  cta_url: string | null
  secondary_cta_label: string | null
  secondary_cta_url: string | null
  item_limit: number | null
  featured_ids: string[]
  settings?: Record<string, unknown> | null
}

export interface NavItem { id: string; label: string; url: string; is_cta: boolean; open_in_new_tab: boolean; sort_order: number; parent_id: string | null }
export type Settings = Record<string, string | number | null>

export interface Card {
  id: string
  slug: string
  title: string
  description?: string | null
  image?: string | null
  imageAlt?: string | null
  category?: string | null
  isDemo?: boolean
  meta?: string[]
}

export interface MapPoint {
  id: string; kind: 'destinasi' | 'umkm' | 'kuliner' | 'homestay' | 'fasilitas'; name: string; slug: string
  description: string | null; image_url: string | null; address: string | null; latitude: number; longitude: number
}
