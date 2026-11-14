#!/usr/bin/env node
/**
 * Impor konten dari situs WordPress lama (desawisata-cibiruwetan.com) ke database Supabase.
 *
 *   node --env-file=.env.local scripts/import-wordpress.mjs [--replace-demo] [--dry-run]
 *
 * Yang diimpor:
 *   - Artikel (wp/v2/posts)            → articles  (+ gambar sampul & gambar di dalam isi)
 *   - Paket tour (wp/v2/tour + HTML)   → tourism_packages (deskripsi, durasi, fasilitas, pengecualian)
 *   - Ulasan pada halaman tour          → testimonials
 *   - Event (tribe/events/v1)           → events
 *   - Halaman Tentang                   → village_profiles (profil_singkat, sejarah)
 *   - Kontak & Instagram                → website_settings
 *   - Foto sampul artikel               → galleries "Dokumentasi Kegiatan"
 *
 * Gambar diunduh lalu diunggah ke Supabase Storage (bucket media, folder "impor-wp") dan dicatat di
 * tabel media — sama seperti unggahan dari dashboard — sehingga situs baru tidak bergantung pada WordPress.
 *
 * Aman dijalankan ulang: baris dicocokkan lewat slug (diperbarui, bukan diduplikasi), gambar lewat hash URL.
 * --replace-demo  : hapus baris is_demo pada tabel yang terisi konten asli (articles, tourism_packages,
 *                   events, testimonials, galleries) dan tandai profil desa yang diimpor sebagai bukan demo.
 * --dry-run       : hanya mengambil & menampilkan ringkasan, tanpa menulis apa pun.
 *
 * Memakai SUPABASE_SERVICE_ROLE_KEY (melewati RLS) — jalankan hanya dari mesin tepercaya.
 */
import { createHash } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import sanitizeHtml from 'sanitize-html'
import { parseDocument } from 'htmlparser2'
import * as du from 'domutils'

const SOURCE = 'https://www.desawisata-cibiruwetan.com'
const WP = `${SOURCE}/wp-json/wp/v2`
const BUCKET = process.env.NEXT_PUBLIC_STORAGE_BUCKET || 'media'
const FOLDER = 'impor-wp'
const MAX_BYTES = 5 * 1024 * 1024 // batas bucket (migrasi 0003)
const TZ = '+07:00' // tanggal event WordPress disimpan dalam waktu lokal (WIB)

const args = new Set(process.argv.slice(2))
const DRY = args.has('--dry-run')
const REPLACE_DEMO = args.has('--replace-demo')

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!DRY && (!url || !key)) {
  console.error('NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi (jalankan dengan --env-file=.env.local).')
  process.exit(1)
}
const db = DRY ? null : createClient(url, key, { auth: { persistSession: false } })

// ---------------------------------------------------------------------------
// Utilitas
// ---------------------------------------------------------------------------

const log = (...a) => console.log(...a)
const text = (html) => du.textContent(parseDocument(html ?? '', { decodeEntities: true })).replace(/\s+/g, ' ').trim()
const clip = (s, n) => (s && s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s)
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

async function getJson(u) {
  const r = await fetch(u, { headers: { accept: 'application/json' } })
  if (!r.ok) throw new Error(`${r.status} ${u}`)
  return r.json()
}
async function getText(u) {
  const r = await fetch(u)
  if (!r.ok) throw new Error(`${r.status} ${u}`)
  return r.text()
}

function sniff(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' }
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { mime: 'image/png', ext: 'png' }
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return { mime: 'image/gif', ext: 'gif' }
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45) return { mime: 'image/webp', ext: 'webp' }
  return null
}

/** Versi lebih kecil dari URL unggahan WordPress: foo.jpg → foo-1024x683.jpg tidak bisa ditebak, jadi pakai API media bila ada. */
const imageCache = new Map()
let imagesUploaded = 0
let imagesReused = 0

/**
 * Unduh gambar dari WordPress, unggah ke Storage, catat di tabel media. Mengembalikan URL publik baru,
 * atau null bila gagal (gambar dilewati, konten tetap diimpor).
 */
async function mirrorImage(src, alt = null, fallbacks = []) {
  if (!src) return null
  const abs = new URL(src, SOURCE).href
  if (imageCache.has(abs)) return imageCache.get(abs)
  const task = (async () => {
    if (DRY) return abs
    const hash = createHash('sha1').update(abs).digest('hex').slice(0, 20)
    const { data: existing } = await db.from('media').select('url').eq('bucket', BUCKET).like('path', `${FOLDER}/${hash}.%`).maybeSingle()
    if (existing) { imagesReused++; return existing.url }
    for (const candidate of [abs, ...fallbacks]) {
      try {
        const r = await fetch(candidate)
        if (!r.ok) continue
        const buf = new Uint8Array(await r.arrayBuffer())
        if (buf.byteLength > MAX_BYTES) continue
        const type = sniff(buf)
        if (!type) continue
        const path = `${FOLDER}/${hash}.${type.ext}`
        const up = await db.storage.from(BUCKET).upload(path, buf, { contentType: type.mime, cacheControl: '31536000', upsert: true })
        if (up.error) throw new Error(up.error.message)
        const publicUrl = db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
        const filename = decodeURIComponent(new URL(abs).pathname.split('/').pop() || `${hash}.${type.ext}`)
        const ins = await db.from('media').insert({ bucket: BUCKET, path, url: publicUrl, filename, mime_type: type.mime, size_bytes: buf.byteLength, alt_text: alt ? clip(alt, 200) : null, folder: FOLDER })
        if (ins.error) throw new Error(ins.error.message)
        imagesUploaded++
        return publicUrl
      } catch (e) {
        log(`  ! gagal mengambil gambar ${candidate}: ${e.message}`)
      }
    }
    log(`  ! gambar dilewati (terlalu besar/tidak valid): ${abs}`)
    return null
  })()
  imageCache.set(abs, task)
  return task
}

/** URL gambar terbaik dari objek media WordPress: ukuran "large" (≤1024px) dulu, lalu ukuran penuh. */
function mediaCandidates(m) {
  if (!m?.source_url) return []
  const sizes = m.media_details?.sizes ?? {}
  return [sizes['1536x1536']?.source_url, sizes.large?.source_url, m.source_url].filter(Boolean)
}
async function mirrorMedia(m, alt) {
  const [first, ...rest] = mediaCandidates(m)
  return mirrorImage(first, alt || m?.alt_text || null, rest)
}

/** Bersihkan HTML WordPress → HTML yang sama dengan keluaran editor Tiptap; gambar dipindahkan ke Storage. */
async function cleanContent(html) {
  // H1 pembuka di isi WordPress mengulang judul (halaman sudah menampilkan judul) — buang.
  const body = (html ?? '').replace(/^\s*<h1[^>]*>[\s\S]*?<\/h1>/i, '')
  const sanitized = sanitizeHtml(body, {
    allowedTags: ['p', 'br', 'strong', 'em', 's', 'u', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'blockquote', 'a', 'img', 'hr'],
    allowedAttributes: { a: ['href', 'target'], img: ['src', 'alt'] },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    transformTags: { h1: 'h2', h5: 'h4', h6: 'h4', b: 'strong', i: 'em', figcaption: 'p' },
    exclusiveFilter: (f) => ['p', 'h2', 'h3', 'h4', 'li'].includes(f.tag) && !f.text.trim() && !f.mediaChildren?.length,
  })
  // Subjudul WordPress sering dibungkus <b> penuh; heading sudah tebal.
  const cleaned = sanitized.replace(/<(h[2-4])>\s*<strong>([\s\S]*?)<\/strong>\s*<\/\1>/g, '<$1>$2</$1>')
  // Gambar: ambil versi asli (tanpa akhiran -800x500) lalu unggah ulang.
  const imgs = [...cleaned.matchAll(/<img[^>]*src="([^"]+)"[^>]*>/g)]
  let out = cleaned
  for (const [tag, src] of imgs) {
    const alt = /alt="([^"]*)"/.exec(tag)?.[1] ?? null
    const full = src.replace(/-\d+x\d+(\.[a-z]+)$/i, '$1')
    const mirrored = await mirrorImage(src, alt, full !== src ? [full] : [])
    out = out.replace(tag, mirrored ? `<img src="${mirrored}" alt="${alt ?? ''}">` : '')
  }
  // Tautan internal ke situs lama → rute situs baru bila bisa dipetakan.
  out = out.replace(/href="https?:\/\/(?:www\.)?desawisata-cibiruwetan\.com\/([^"]*)"/g, (m, path) => {
    const p = path.replace(/\/$/, '')
    if (!p) return 'href="/"'
    if (p.startsWith('tour/')) return `href="/paket-wisata/${p.slice(5)}"`
    if (/^(tentang|kontak|galeri)$/.test(p)) return `href="/${p}"`
    if (p === 'gallery') return 'href="/galeri"'
    if (p === 'artikel') return 'href="/berita"'
    if (/^[a-z0-9-]+$/.test(p) && postSlugs.has(p)) return `href="/berita/${p}"`
    return m
  })
  return out.trim()
}
const postSlugs = new Set()

async function categoryId(type, slug) {
  if (DRY) return null
  const { data } = await db.from('categories').select('id').eq('type', type).eq('slug', slug).maybeSingle()
  return data?.id ?? null
}

/** Insert atau update berdasarkan slug (indeks unik slug bersifat parsial, jadi tidak bisa upsert langsung). */
async function saveBySlug(table, row) {
  if (DRY) return { id: null, created: true }
  const { data: found, error: e1 } = await db.from(table).select('id').eq('slug', row.slug).is('deleted_at', null).maybeSingle()
  if (e1) throw new Error(`${table}: ${e1.message}`)
  if (found) {
    const { error } = await db.from(table).update(row).eq('id', found.id)
    if (error) throw new Error(`${table}/${row.slug}: ${error.message}`)
    return { id: found.id, created: false }
  }
  const { data, error } = await db.from(table).insert(row).select('id').single()
  if (error) throw new Error(`${table}/${row.slug}: ${error.message}`)
  return { id: data.id, created: true }
}

const counts = {}
const tally = (k, created) => { counts[k] ??= { baru: 0, diperbarui: 0 }; counts[k][created ? 'baru' : 'diperbarui']++ }

// ---------------------------------------------------------------------------
// Artikel
// ---------------------------------------------------------------------------

// Kategori WordPress → kategori artikel situs baru.
const ARTICLE_CATEGORY = { Event: 'berita-desa', Blog: 'cerita-wisata', Informasi: 'berita-desa', Uncategorized: 'berita-desa' }

async function importArticles() {
  log('\n▸ Artikel')
  const posts = await getJson(`${WP}/posts?per_page=100&_embed=wp:featuredmedia,wp:term&status=publish`)
  posts.forEach((p) => postSlugs.add(p.slug))
  const catIds = {}
  for (const slug of new Set(Object.values(ARTICLE_CATEGORY))) catIds[slug] = await categoryId('article', slug)
  const gallery = []

  for (const p of posts) {
    const title = text(p.title.rendered)
    const wpCats = (p._embedded?.['wp:term']?.[0] ?? []).map((t) => t.name)
    const cat = ARTICLE_CATEGORY[wpCats.find((c) => c === 'Blog') ?? wpCats[0]] ?? 'berita-desa'
    const media = p._embedded?.['wp:featuredmedia']?.[0]
    const cover = media?.source_url ? await mirrorMedia(media, title) : null
    if (cover) gallery.push({ url: cover, caption: title })
    const seo = p.yoast_head_json ?? {}
    const content = await cleanContent(p.content.rendered)
    // Ringkasan otomatis WordPress ikut memuat H1 yang sudah dibuang; ambil dari paragraf pertama isi bersih.
    const firstParas = [...content.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => text(m[1])).filter((t) => t.length > 40)
    const excerpt = firstParas.length ? clip(firstParas.slice(0, 2).join(' '), 300) : clip(text(p.excerpt.rendered).replace(/\s*\[…\]$/, ''), 300)
    const row = {
      title,
      slug: p.slug,
      excerpt,
      content,
      cover_image_url: cover,
      cover_image_alt: cover ? (media.alt_text || title) : null,
      category_id: catIds[cat],
      author_name: 'Desa Wisata Edukasi Cibiru Wetan',
      seo_title: seo.title ? clip(text(seo.title).replace(/\s*-\s*Desa Wisata Edukasi Cibiru Wetan$/, ''), 70) : null,
      seo_description: seo.description ? clip(text(seo.description), 160) : null,
      og_image_url: cover,
      status: 'published',
      published_at: `${p.date_gmt}Z`,
      is_demo: false,
    }
    const r = await saveBySlug('articles', row)
    tally('articles', r.created)
    log(`  ${r.created ? '+' : '~'} ${title}`)
  }
  // Tandai 3 artikel terbaru sebagai unggulan.
  if (!DRY) {
    const latest = [...posts].sort((a, b) => b.date_gmt.localeCompare(a.date_gmt)).slice(0, 3).map((p) => p.slug)
    await db.from('articles').update({ is_featured: true }).in('slug', latest).eq('is_demo', false)
  }
  return gallery
}

// ---------------------------------------------------------------------------
// Paket tour + ulasan
// ---------------------------------------------------------------------------

/** Kelompokkan isi halaman tour berdasarkan judul bagian (h3/h6) antara "Tentang Trip" dan "Related Tours". */
function tourSections(doc) {
  const blocks = du.findAll((e) => /^(h3|h6|p|li)$/.test(e.name), doc.children)
  const sections = {}
  let current = null
  let started = false
  for (const b of blocks) {
    const t = du.textContent(b).replace(/\s+/g, ' ').trim()
    if (b.name === 'h3' || b.name === 'h6') {
      if (t === 'Tentang Trip') started = true
      if (t === 'Related Tours') break
      if (started) { current = t; sections[current] ??= { p: [], li: [] } }
      continue
    }
    if (started && current && t) sections[current][b.name].push(t)
  }
  return sections
}

function tourReviews(doc) {
  return du.findAll((e) => (e.attribs?.class ?? '').split(/\s+/).includes('tourmaster-single-review-content-item'), doc.children).map((item) => {
    const find = (cls) => du.findOne((e) => (e.attribs?.class ?? '').includes(cls), [item])
    const stars = du.findAll((e) => /\bfa-star\b/.test(e.attribs?.class ?? '') && !/fa-star-o|fa-star-half/.test(e.attribs?.class ?? ''), [find('tourmaster-single-review-detail-rating')].filter(Boolean)).length
    return {
      name: du.textContent(find('tourmaster-single-review-user-name') ?? item).trim(),
      origin: du.textContent(find('tourmaster-single-review-user-type') ?? { children: [] }).trim() || null,
      quote: du.textContent(find('tourmaster-single-review-detail-description') ?? { children: [] }).replace(/\s+/g, ' ').trim(),
      rating: stars >= 1 && stars <= 5 ? stars : null,
    }
  }).filter((r) => r.name && r.quote)
}

const listHtml = (items) => (items.length ? `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : '')
const parasHtml = (items) => items.map((i) => `<p>${esc(i)}</p>`).join('')

async function importPackages() {
  log('\n▸ Paket wisata')
  const tours = await getJson(`${WP}/tour?per_page=100&_embed=wp:featuredmedia`)
  // Urutan & label durasi mengikuti beranda situs lama.
  const order = ['culture-trip', 'ngumbara-di-desa', 'ulin-sampah', 'ngendong-di-lembur', 'kampung-industri', 'ngaleuweung-di-manglayang']
  const reviews = []
  for (const t of tours) {
    const name = text(t.title.rendered)
    const html = await getText(t.link)
    const doc = parseDocument(html)
    const sections = tourSections(doc)
    // Judul bagian di situs lama tidak konsisten (mis. "Fasiltas", "Yang perlu dibawa") — cocokkan longgar.
    const sec = (re) => sections[Object.keys(sections).find((k) => re.test(k))] ?? { p: [], li: [] }
    const about = sec(/^tentang trip$/i).p
    const expect = sec(/^apa yang diharapkan$/i)
    const itinerary = sec(/^itinerary$/i)
    const bring = sec(/^yang perlu di ?bawa$/i).li
    const depart = sec(/^keberangkatan/i).p[0]
    const duration = sec(/^lama kegiatan$/i).p[0]?.replace(/setelah tiba dilokasi/i, 'setelah tiba di lokasi') ?? null
    const media = t._embedded?.['wp:featuredmedia']?.[0]
    const cover = media?.source_url ? await mirrorMedia(media, name) : null
    const description = [
      parasHtml(about),
      expect.p.length || expect.li.length ? `<h2>Apa yang Diharapkan</h2>${parasHtml(expect.p)}${listHtml(expect.li)}` : '',
      itinerary.p.length || itinerary.li.length ? `<h2>Rencana Kegiatan</h2>${parasHtml(itinerary.p)}${listHtml(itinerary.li)}` : '',
    ].join('')
    const booking = [
      depart ? `Keberangkatan & kepulangan: ${depart}.` : null,
      bring.length ? `Yang perlu dibawa: ${bring.join('; ')}.` : null,
      'Harga menyesuaikan jumlah peserta — hubungi Markom/Pokdarwis untuk estimasi biaya.',
    ].filter(Boolean).join('\n')
    const short = text(t.excerpt?.rendered) || t.yoast_head_json?.description || about[0] || ''
    const idx = order.indexOf(t.slug)
    const row = {
      name,
      slug: t.slug,
      short_description: clip(short, 220),
      description: description || null,
      cover_image_url: cover,
      cover_image_alt: cover ? name : null,
      price: null,
      price_note: 'Hubungi pengelola untuk estimasi biaya',
      duration,
      facilities: sec(/^fasil?i?tas$/i).li,
      exclusions: sec(/^di ?luar fasil?i?tas$/i).li,
      booking_info: booking,
      whatsapp_number: '6281220729142',
      is_featured: idx > -1 && idx < 3,
      sort_order: idx > -1 ? idx + 1 : 99,
      seo_description: t.yoast_head_json?.description ? clip(text(t.yoast_head_json.description), 160) : null,
      og_image_url: cover,
      status: 'published',
      published_at: `${t.date_gmt}Z`,
      is_demo: false,
    }
    const r = await saveBySlug('tourism_packages', row)
    tally('tourism_packages', r.created)
    log(`  ${r.created ? '+' : '~'} ${name} — ${row.duration ?? 'durasi ?'}, ${row.facilities.length} fasilitas`)
    for (const rv of tourReviews(doc)) reviews.push({ ...rv, tour: name })
  }
  return reviews
}

async function importTestimonials(reviews) {
  log('\n▸ Testimoni (ulasan paket)')
  const seen = new Set()
  let order = 0
  for (const rv of reviews) {
    const k = `${rv.name}|${rv.quote}`.toLowerCase()
    if (seen.has(k)) continue
    seen.add(k)
    order++
    const row = { name: rv.name, origin: rv.origin ? `${rv.origin} · ${rv.tour}` : rv.tour, quote: rv.quote, rating: rv.rating, is_featured: order <= 3, sort_order: order, status: 'published', published_at: new Date().toISOString(), is_demo: false }
    if (DRY) { tally('testimonials', true); continue }
    const { data: found } = await db.from('testimonials').select('id').eq('name', rv.name).eq('quote', rv.quote).is('deleted_at', null).maybeSingle()
    const { error } = found ? await db.from('testimonials').update(row).eq('id', found.id) : await db.from('testimonials').insert(row)
    if (error) throw new Error(`testimonials: ${error.message}`)
    tally('testimonials', !found)
    log(`  ${found ? '~' : '+'} ${rv.name} (${rv.tour})`)
  }
}

// ---------------------------------------------------------------------------
// Event
// ---------------------------------------------------------------------------

async function importEvents() {
  log('\n▸ Agenda / event')
  const { events } = await getJson(`${SOURCE}/wp-json/tribe/events/v1/events?per_page=50&start_date=2015-01-01`)
  const cat = await categoryId('event', 'festival-budaya')
  for (const e of events) {
    const title = text(e.title)
    const image = e.image?.url ? await mirrorImage(e.image.sizes?.large?.url ?? e.image.url, title, [e.image.url]) : null
    const v = e.venue && !Array.isArray(e.venue) ? e.venue : null
    const location = v ? [text(v.venue), v.address, v.city].filter(Boolean).join(', ') : null
    const toIso = (d) => (d ? `${d.replace(' ', 'T')}${TZ}` : null)
    const starts = toIso(e.start_date)
    let ends = toIso(e.end_date)
    if (ends && new Date(ends) < new Date(starts)) ends = null
    const desc = await cleanContent(e.description)
    const row = { title, slug: e.slug, description: desc || null, image_url: image, category_id: cat, location, starts_at: starts, ends_at: ends, status: 'published', published_at: new Date(e.date_utc ? `${e.date_utc.replace(' ', 'T')}Z` : Date.now()).toISOString(), is_demo: false }
    const r = await saveBySlug('events', row)
    tally('events', r.created)
    log(`  ${r.created ? '+' : '~'} ${e.start_date.slice(0, 10)} ${title}`)
  }
}

// ---------------------------------------------------------------------------
// Profil desa, beranda, pengaturan, galeri
// ---------------------------------------------------------------------------

async function importProfile() {
  log('\n▸ Profil desa (halaman Tentang)')
  const doc = parseDocument(await getText(`${SOURCE}/tentang/`))
  // Isi halaman Tentang = paragraf panjang; teks header/footer/login semuanya pendek.
  const paras = [...new Set(du.findAll((e) => e.name === 'p', doc.children).map((p) => du.textContent(p).replace(/\s+/g, ' ').trim()))].filter((t) => t.length > 200)
  if (paras.length < 2) { log('  ! paragraf Tentang tidak ditemukan, dilewati'); return null }
  const logo = await mirrorImage(`${SOURCE}/wp-content/uploads/2024/09/icon-logo-dewi-warna-600x721.png`, 'Logo Desa Wisata Edukasi Cibiru Wetan')
  const sections = [
    { section_key: 'profil_singkat', title: 'Profil Singkat', content: parasHtml(paras.slice(0, 1)) },
    { section_key: 'sejarah', title: 'Sejarah & Perkembangan', content: parasHtml(paras.slice(1)) },
  ]
  for (const s of sections) {
    if (DRY) { tally('village_profiles', false); continue }
    const { error } = await db.from('village_profiles').update({ ...s, status: 'published', published_at: new Date().toISOString(), is_demo: false }).eq('section_key', s.section_key).is('deleted_at', null)
    if (error) throw new Error(`village_profiles: ${error.message}`)
    tally('village_profiles', false)
    log(`  ~ ${s.title}`)
  }
  return { intro: paras[0], logo }
}

async function updateSettings(profile, heroImage) {
  log('\n▸ Pengaturan situs & beranda')
  const settings = {
    contact_address: 'Jl. Cibangkonol No. 26, Desa Cibiru Wetan, Kecamatan Cileunyi, Kabupaten Bandung, Jawa Barat',
    contact_email: 'desawisatacibiruwetan@gmail.com',
    contact_whatsapp: '6281220729142',
    contact_office_hours: 'Senin – Sabtu, 09.00 – 21.00',
    social_instagram: 'https://www.instagram.com/desawisata_cibiruwetan/',
    site_tagline: 'Desa Wisata Edukasi berbasis masyarakat di Kabupaten Bandung',
    footer_text: 'Desa Wisata Edukasi Cibiru Wetan — dikelola Bumdesa Mawa Raharja bersama Pokdarwis dan warga Desa Cibiru Wetan.',
  }
  if (profile?.logo) settings.logo_url = profile.logo
  if (heroImage) settings.default_og_image = heroImage
  for (const [k, v] of Object.entries(settings)) {
    if (DRY) continue
    const { error } = await db.from('website_settings').update({ value: v }).eq('key', k)
    if (error) throw new Error(`website_settings/${k}: ${error.message}`)
  }
  log(`  ~ ${Object.keys(settings).length} pengaturan`)
  if (DRY || !profile) return
  const { data: home } = await db.from('pages').select('id').eq('slug', 'beranda').maybeSingle()
  if (!home) return
  const about = { title: 'Desa Wisata Edukasi Cibiru Wetan', description: profile.intro }
  await db.from('page_sections').update(about).eq('page_id', home.id).eq('section_key', 'about')
  await db.from('page_sections').update({ title: 'Paket Wisata Favorit', description: 'Paket pilihan para wisatawan yang telah berkunjung ke Desa Wisata Edukasi Cibiru Wetan.' }).eq('page_id', home.id).eq('section_key', 'packages')
  log('  ~ section beranda: about, packages')
}

async function importGallery(items) {
  log('\n▸ Galeri')
  if (!items.length) return
  const cat = await categoryId('gallery', 'budaya-kegiatan')
  const row = { title: 'Dokumentasi Kegiatan', slug: 'dokumentasi-kegiatan', description: 'Potret kegiatan Desa Wisata Edukasi Cibiru Wetan dari arsip artikel.', cover_image_url: items[0].url, category_id: cat, is_featured: true, sort_order: 1, status: 'published', published_at: new Date().toISOString(), is_demo: false }
  const r = await saveBySlug('galleries', row)
  tally('galleries', r.created)
  if (DRY) return
  await db.from('gallery_items').delete().eq('gallery_id', r.id)
  const { error } = await db.from('gallery_items').insert(items.map((it, i) => ({ gallery_id: r.id, kind: 'photo', media_url: it.url, thumbnail_url: it.url, caption: it.caption, alt_text: it.caption, sort_order: i + 1 })))
  if (error) throw new Error(`gallery_items: ${error.message}`)
  log(`  ${r.created ? '+' : '~'} ${row.title} (${items.length} foto)`)
}

async function removeDemo() {
  if (DRY || !REPLACE_DEMO) return
  log('\n▸ Menghapus konten demo yang tergantikan')
  for (const t of ['articles', 'tourism_packages', 'events', 'testimonials', 'galleries']) {
    const { error, count } = await db.from(t).delete({ count: 'exact' }).eq('is_demo', true)
    if (error) throw new Error(`${t}: ${error.message}`)
    log(`  - ${t}: ${count ?? 0} baris demo`)
  }
}

// ---------------------------------------------------------------------------

log(`Sumber: ${SOURCE}`)
log(`Tujuan: ${DRY ? '(dry run — tidak menulis)' : url}`)
await removeDemo()
const gallery = await importArticles()
const reviews = await importPackages()
await importTestimonials(reviews)
await importEvents()
const profile = await importProfile()
await updateSettings(profile, gallery[0]?.url)
await importGallery(gallery)

log('\nRingkasan:')
for (const [k, v] of Object.entries(counts)) log(`  ${k.padEnd(18)} baru ${v.baru}, diperbarui ${v.diperbarui}`)
log(`  gambar             diunggah ${imagesUploaded}, dipakai ulang ${imagesReused}`)
