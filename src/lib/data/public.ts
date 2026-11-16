/* eslint-disable @typescript-eslint/no-explicit-any */
import { createPublicClient } from '@/lib/supabase/public'
import { parseEbooklet } from '@/features/ebooklet/schema'
import type { MapPoint, NavItem, SectionRow, Settings } from '@/types'
import { ESTIMATOR_SETTING_KEY, parseEstimators } from '@/features/estimator/schema'

export type R = Record<string, any>
const PER_PAGE = 9

/** Semua query publik memakai klien anonim → hanya konten terbit yang terlihat (RLS). Gagal = data kosong, bukan crash. */
async function run<T>(fn: (db: NonNullable<ReturnType<typeof createPublicClient>>) => PromiseLike<{ data: T | null; error: any; count?: number | null }>, fallback: T): Promise<{ data: T; count: number }> {
  const db = createPublicClient()
  if (!db) return { data: fallback, count: 0 }
  try {
    const { data, error, count } = await fn(db)
    if (error) {
      console.error('[data]', error.message)
      return { data: fallback, count: 0 }
    }
    return { data: data ?? fallback, count: count ?? 0 }
  } catch (e) {
    console.error('[data]', e)
    return { data: fallback, count: 0 }
  }
}

const escapeLike = (s: string) => s.replace(/[%_,()]/g, ' ').trim()

// ---------------- Situs ----------------
export async function getSettings(): Promise<Settings> {
  const { data } = await run<R[]>((db) => db.from('website_settings').select('key,value').eq('is_public', true), [])
  return Object.fromEntries(data.map((r) => [r.key, r.value])) as Settings
}

/** Kalkulator estimasi biaya (jsonb di website_settings); tarif bawaan bila belum disimpan. */
export async function getEstimators() {
  const { data } = await run<R | null>((db) => db.from('website_settings').select('value').eq('key', ESTIMATOR_SETTING_KEY).maybeSingle(), null)
  return parseEstimators(data?.value)
}

export async function getNav(menuKey: 'header' | 'footer'): Promise<NavItem[]> {
  const { data } = await run<R[]>(
    (db) => db.from('navigation_items').select('id,label,url,is_cta,open_in_new_tab,sort_order,parent_id,navigation_menus!inner(key)').eq('navigation_menus.key', menuKey).order('sort_order'),
    [],
  )
  return data as NavItem[]
}

export async function getHomeSections(): Promise<SectionRow[]> {
  const { data } = await run<R[]>(
    (db) => db.from('page_sections').select('*, pages!inner(slug,template)').eq('pages.template', 'home').order('sort_order'),
    [],
  )
  return data as unknown as SectionRow[]
}

export async function getHomePageMeta() {
  const { data } = await run<R | null>((db) => db.from('pages').select('title,seo_title,seo_description,og_image_url').eq('template', 'home').maybeSingle(), null)
  return data
}

// ---------------- Destinasi ----------------
const destCols = 'id,name,slug,short_description,cover_image_url,cover_image_alt,is_featured,is_demo,address,latitude,longitude,ticket_price,category_id,categories(name,slug)'

export async function listDestinations({ q, category, page = 1, perPage = PER_PAGE }: { q?: string; category?: string; page?: number; perPage?: number } = {}) {
  const { data, count } = await run<R[]>((db) => {
    let query = db.from('destinations').select(category ? destCols.replace('categories(', 'categories!inner(') : destCols, { count: 'exact' })
    if (category) query = query.eq('categories.slug', category)
    if (q) query = query.or(`name.ilike.%${escapeLike(q)}%,short_description.ilike.%${escapeLike(q)}%`)
    return query.order('is_featured', { ascending: false }).order('sort_order').order('name').range((page - 1) * perPage, page * perPage - 1)
  }, [])
  return { items: data, total: count, perPage }
}

export async function getDestination(slug: string) {
  const { data } = await run<R | null>(
    (db) => db.from('destinations').select('*, categories(name,slug), destination_images(id,image_url,alt_text,caption,sort_order)').eq('slug', slug).maybeSingle(),
    null,
  )
  if (data?.destination_images) data.destination_images.sort((a: R, b: R) => a.sort_order - b.sort_order)
  return data
}

export async function getFeaturedByIds(table: string, columns: string, ids: string[], limit: number, fallbackOrder = 'sort_order') {
  return run<R[]>(async (db) => {
    if (ids.length) {
      const res = await db.from(table).select(columns).in('id', ids)
      if (res.data) res.data.sort((a: R, b: R) => ids.indexOf(a.id) - ids.indexOf(b.id))
      return { ...res, data: (res.data as unknown as R[] | null)?.slice(0, limit) ?? null }
    }
    return db.from(table).select(columns).order('is_featured', { ascending: false }).order(fallbackOrder, { ascending: fallbackOrder !== 'published_at' }).limit(limit) as any
  }, []).then((r) => r.data)
}

export const getDestinationCategories = () => getCategories('destination')
export async function getCategories(type: string) {
  const { data } = await run<{ id: string; name: string; slug: string }[]>((db) => db.from('categories').select('id,name,slug').eq('type', type).order('sort_order'), [])
  return data
}

// ---------------- Pengalaman ----------------
const expCols = 'id,title,slug,short_description,cover_image_url,cover_image_alt,duration,is_demo,is_featured,categories(name,slug)'
export async function listExperiences({ category }: { category?: string } = {}) {
  const { data } = await run<R[]>((db) => {
    let query = db.from('tourism_experiences').select(category ? expCols.replace('categories(', 'categories!inner(') : expCols)
    if (category) query = query.eq('categories.slug', category)
    return query.order('is_featured', { ascending: false }).order('sort_order')
  }, [])
  return data
}
export async function getExperience(slug: string) {
  const { data } = await run<R | null>((db) => db.from('tourism_experiences').select('*, categories(name,slug), destinations(name,slug)').eq('slug', slug).maybeSingle(), null)
  return data
}

// ---------------- Paket ----------------
const pkgCols = 'id,name,slug,short_description,cover_image_url,cover_image_alt,price,price_note,duration,min_participants,max_participants,is_demo,is_featured'
export async function listPackages() {
  const { data } = await run<R[]>((db) => db.from('tourism_packages').select(pkgCols).order('is_featured', { ascending: false }).order('sort_order'), [])
  return data
}
export async function getPackage(slug: string) {
  const { data } = await run<R | null>((db) => db.from('tourism_packages').select('*, package_itineraries(id,day_number,start_time,title,description,sort_order)').eq('slug', slug).maybeSingle(), null)
  if (data?.package_itineraries) data.package_itineraries.sort((a: R, b: R) => a.day_number - b.day_number || a.sort_order - b.sort_order)
  return data
}

// ---------------- UMKM, kuliner, homestay ----------------
const umkmCols = 'id,name,slug,logo_url,cover_image_url,description,address,whatsapp,instagram,is_demo,is_featured,categories(name,slug)'
export async function listUmkm({ q, category }: { q?: string; category?: string } = {}) {
  const { data } = await run<R[]>((db) => {
    let query = db.from('umkm').select(category ? umkmCols.replace('categories(', 'categories!inner(') : umkmCols)
    if (category) query = query.eq('categories.slug', category)
    if (q) query = query.ilike('name', `%${escapeLike(q)}%`)
    return query.order('is_featured', { ascending: false }).order('sort_order').order('name')
  }, [])
  return data
}
export async function getUmkm(slug: string) {
  const { data } = await run<R | null>(
    (db) => db.from('umkm').select('*, categories(name,slug), umkm_products(id,name,slug,description,price,price_note,image_url,sort_order,status,deleted_at)').eq('slug', slug).maybeSingle(),
    null,
  )
  if (data?.umkm_products) data.umkm_products = data.umkm_products.filter((p: R) => !p.deleted_at).sort((a: R, b: R) => a.sort_order - b.sort_order)
  return data
}
export async function listCulinary({ kind }: { kind?: string } = {}) {
  const { data } = await run<R[]>((db) => {
    let query = db.from('culinary_places').select('*')
    if (kind) query = query.eq('kind', kind)
    return query.order('is_featured', { ascending: false }).order('sort_order').order('name')
  }, [])
  return data
}
export async function listHomestays() {
  const { data } = await run<R[]>((db) => db.from('homestays').select('*').order('is_featured', { ascending: false }).order('sort_order').order('name'), [])
  return data
}

// ---------------- Artikel ----------------
const artCols = 'id,title,slug,excerpt,cover_image_url,cover_image_alt,author_name,published_at,is_featured,is_demo,categories(name,slug)'
export async function listArticles({ q, category, page = 1, perPage = PER_PAGE }: { q?: string; category?: string; page?: number; perPage?: number } = {}) {
  const { data, count } = await run<R[]>((db) => {
    let query = db.from('articles').select(category ? artCols.replace('categories(', 'categories!inner(') : artCols, { count: 'exact' })
    if (category) query = query.eq('categories.slug', category)
    if (q) query = query.or(`title.ilike.%${escapeLike(q)}%,excerpt.ilike.%${escapeLike(q)}%`)
    return query.order('published_at', { ascending: false }).range((page - 1) * perPage, page * perPage - 1)
  }, [])
  return { items: data, total: count, perPage }
}
export async function getFeaturedArticle() {
  const { data } = await run<R | null>((db) => db.from('articles').select(artCols).eq('is_featured', true).order('published_at', { ascending: false }).limit(1).maybeSingle(), null)
  return data
}
export async function getArticle(slug: string) {
  const { data } = await run<R | null>((db) => db.from('articles').select('*, categories(id,name,slug), article_tags(tags(name,slug))').eq('slug', slug).maybeSingle(), null)
  return data
}
export async function getRelatedArticles(id: string, categoryId?: string | null) {
  const { data } = await run<R[]>((db) => {
    let query = db.from('articles').select(artCols).neq('id', id)
    if (categoryId) query = query.eq('category_id', categoryId)
    return query.order('published_at', { ascending: false }).limit(3)
  }, [])
  return data
}

// ---------------- Galeri, peta, profil, lain-lain ----------------
export async function listGalleryItems({ kind, category }: { kind?: 'photo' | 'video'; category?: string } = {}) {
  const { data } = await run<R[]>((db) => {
    let query = db.from('gallery_items').select(`id,kind,media_url,thumbnail_url,caption,alt_text,sort_order,galleries!inner(id,title,slug,is_demo,categories${category ? '!inner' : ''}(name,slug))`)
    if (kind) query = query.eq('kind', kind)
    if (category) query = query.eq('galleries.categories.slug', category)
    return query.order('sort_order')
  }, [])
  return data
}

export async function getMapPoints() {
  const { data } = await run<MapPoint[]>((db) => db.from('map_points').select('*'), [])
  return data.map((p) => ({ ...p, latitude: Number(p.latitude), longitude: Number(p.longitude) }))
}

export async function getVillageProfile() {
  const [profile, org] = await Promise.all([
    run<R[]>((db) => db.from('village_profiles').select('id,section_key,title,content,image_url,sort_order,is_demo').order('sort_order'), []),
    run<R[]>((db) => db.from('organizational_structures').select('id,name,position,photo_url,bio,parent_id,sort_order,is_demo').order('sort_order'), []),
  ])
  return { sections: profile.data, organization: org.data }
}

export async function getTestimonials(limit = 6) {
  const { data } = await run<R[]>((db) => db.from('testimonials').select('id,name,origin,quote,rating,avatar_url,is_demo').order('is_featured', { ascending: false }).order('sort_order').limit(limit), [])
  return data
}
export async function listTestimonials() {
  const { data } = await run<R[]>((db) => db.from('testimonials').select('id,name,origin,quote,rating,avatar_url,is_demo').order('is_featured', { ascending: false }).order('sort_order').order('published_at', { ascending: false }).limit(200), [])
  return data
}
/** Jumlah peserta terdaftar per agenda (hanya agenda yang membuka pendaftaran). */
export async function getRegistrationCounts(): Promise<Record<string, number>> {
  const { data } = await run<{ event_id: string; registered: number }[]>((db) => db.rpc('event_registration_counts'), [])
  return Object.fromEntries((data ?? []).map((r) => [r.event_id, Number(r.registered)]))
}
export async function getEbooklet() {
  const { data } = await run<{ value: unknown } | null>((db) => db.from('website_settings').select('value').eq('key', 'ebooklet').maybeSingle(), null)
  return parseEbooklet(data?.value)
}
export async function getPartners() {
  const { data } = await run<R[]>((db) => db.from('partners').select('id,name,logo_url,url').order('sort_order').order('name').limit(60), [])
  return data
}
export async function listEvents() {
  const { data } = await run<R[]>((db) => db.from('events').select('id,title,slug,description,image_url,location,starts_at,ends_at,is_demo,registration_enabled,registration_quota').order('starts_at', { ascending: true }), [])
  return data
}
export async function getPage(slug: string) {
  const { data } = await run<R | null>((db) => db.from('pages').select('*').eq('slug', slug).neq('template', 'home').maybeSingle(), null)
  return data
}

export async function getSlugs(table: string) {
  const { data } = await run<R[]>((db) => db.from(table).select('slug,updated_at'), [])
  return data
}
