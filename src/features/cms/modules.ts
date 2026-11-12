import type { Field, ModuleConfig } from './types'

const f = {
  title: (name = 'title', label = 'Judul'): Field => ({ name, label, type: 'text', required: true, max: 200 }),
  slug: (): Field => ({ name: 'slug', label: 'Slug (URL)', type: 'slug', help: 'Kosongkan untuk dibuat otomatis dari judul.', area: 'side' }),
  short: (name = 'short_description', label = 'Ringkasan'): Field => ({ name, label, type: 'textarea', max: 400 }),
  rich: (name = 'description', label = 'Deskripsi'): Field => ({ name, label, type: 'richtext' }),
  cover: (name = 'cover_image_url', label = 'Foto utama'): Field => ({ name, label, type: 'image', area: 'side' }),
  alt: (name = 'cover_image_alt'): Field => ({ name, label: 'Teks alternatif foto (alt)', type: 'text', max: 200, area: 'side' }),
  cat: (type: string): Field => ({ name: 'category_id', label: 'Kategori', type: 'relation', area: 'side', relation: { table: 'categories', labelColumn: 'name', where: { type } } }),
  featured: (): Field => ({ name: 'is_featured', label: 'Konten unggulan', type: 'boolean', area: 'side' }),
  order: (): Field => ({ name: 'sort_order', label: 'Urutan', type: 'number', area: 'side', min: 0 }),
  lat: (): Field => ({ name: 'latitude', label: 'Latitude', type: 'number', placeholder: '-6.93…', half: true }),
  lng: (): Field => ({ name: 'longitude', label: 'Longitude', type: 'number', placeholder: '107.73…', half: true }),
  publishedAt: (): Field => ({ name: 'published_at', label: 'Tanggal terbit / jadwal', type: 'datetime', area: 'side', help: 'Isi tanggal di masa depan untuk menjadwalkan penerbitan.' }),
}
const seo: Field[] = [
  { name: 'seo_title', label: 'SEO title', type: 'text', max: 70, area: 'seo', help: 'Ideal ≤ 60 karakter.' },
  { name: 'seo_description', label: 'SEO description', type: 'textarea', max: 170, area: 'seo', help: 'Ideal 120–160 karakter.' },
  { name: 'og_image_url', label: 'Gambar Open Graph', type: 'image', area: 'seo' },
]

export const modules: ModuleConfig[] = [
  {
    key: 'destinations', permission: 'destinations', table: 'destinations', label: 'Destinasi Wisata', singular: 'Destinasi', icon: 'MapPinned',
    titleField: 'name', searchColumns: ['name', 'address'], publicPath: '/destinasi/{slug}',
    columns: [{ key: 'cover_image_url', label: '', kind: 'image' }, { key: 'name', label: 'Nama' }, { key: 'category_id', label: 'Kategori', kind: 'relation' }],
    fields: [
      f.title('name', 'Nama destinasi'), f.slug(), f.short(), f.rich(),
      f.cover(), f.alt(), f.cat('destination'), f.featured(), f.order(), f.publishedAt(),
      { name: 'address', label: 'Alamat / lokasi', type: 'text' }, f.lat(), f.lng(),
      { name: 'google_maps_url', label: 'Tautan Google Maps', type: 'url' },
      { name: 'opening_hours', label: 'Jam operasional', type: 'text', placeholder: 'mis. Setiap hari 08.00–17.00' },
      { name: 'ticket_price', label: 'Harga tiket', type: 'text', placeholder: 'mis. Rp10.000 / orang' },
      { name: 'facilities', label: 'Fasilitas', type: 'stringlist' }, { name: 'activities', label: 'Aktivitas', type: 'stringlist' },
      { name: 'contact_name', label: 'Nama pengelola', type: 'text', half: true }, { name: 'contact_phone', label: 'Kontak pengelola (WhatsApp)', type: 'phone', half: true },
      { name: 'accessibility', label: 'Informasi aksesibilitas', type: 'textarea' },
      ...seo,
    ],
    children: [{ name: 'images', label: 'Galeri foto', table: 'destination_images', fk: 'destination_id', kind: 'rows', addLabel: 'Tambah foto',
      fields: [{ name: 'image_url', label: 'Foto', type: 'image', required: true }, { name: 'alt_text', label: 'Alt', type: 'text' }, { name: 'caption', label: 'Keterangan', type: 'text' }] }],
  },
  {
    key: 'experiences', permission: 'experiences', table: 'tourism_experiences', label: 'Pengalaman Wisata', singular: 'Pengalaman', icon: 'Compass',
    titleField: 'title', searchColumns: ['title'], publicPath: '/pengalaman/{slug}',
    columns: [{ key: 'cover_image_url', label: '', kind: 'image' }, { key: 'title', label: 'Judul' }, { key: 'category_id', label: 'Kategori', kind: 'relation' }],
    fields: [
      f.title(), f.slug(), f.short(), f.rich(), f.cover(), f.alt(), f.cat('experience'), f.featured(), f.order(), f.publishedAt(),
      { name: 'destination_id', label: 'Destinasi terkait', type: 'relation', area: 'side', relation: { table: 'destinations', labelColumn: 'name' } },
      { name: 'duration', label: 'Durasi', type: 'text', half: true }, { name: 'price_info', label: 'Informasi harga', type: 'text', half: true },
      { name: 'location_name', label: 'Lokasi', type: 'text' }, ...seo,
    ],
  },
  {
    key: 'packages', permission: 'packages', table: 'tourism_packages', label: 'Paket Wisata', singular: 'Paket', icon: 'Package',
    titleField: 'name', searchColumns: ['name'], publicPath: '/paket-wisata/{slug}',
    columns: [{ key: 'cover_image_url', label: '', kind: 'image' }, { key: 'name', label: 'Nama paket' }, { key: 'price', label: 'Harga', kind: 'money' }, { key: 'duration', label: 'Durasi' }],
    fields: [
      f.title('name', 'Nama paket'), f.slug(), f.short(), f.rich(), f.cover(), f.alt(), f.featured(), f.order(), f.publishedAt(),
      { name: 'price', label: 'Harga (Rp)', type: 'money', half: true, min: 0 }, { name: 'price_note', label: 'Catatan harga', type: 'text', half: true, placeholder: 'mis. per orang, min. 10 peserta' },
      { name: 'duration', label: 'Durasi', type: 'text', half: true }, 
      { name: 'min_participants', label: 'Peserta minimum', type: 'number', half: true, min: 1 }, { name: 'max_participants', label: 'Peserta maksimum', type: 'number', half: true, min: 1 },
      { name: 'facilities', label: 'Fasilitas (termasuk)', type: 'stringlist' }, { name: 'exclusions', label: 'Tidak termasuk', type: 'stringlist' },
      { name: 'booking_info', label: 'Informasi pemesanan', type: 'textarea' },
      { name: 'whatsapp_number', label: 'WhatsApp pemesanan (kosong = nomor utama situs)', type: 'phone' }, ...seo,
    ],
    children: [{ name: 'itineraries', label: 'Itinerary', table: 'package_itineraries', fk: 'package_id', kind: 'rows', addLabel: 'Tambah kegiatan',
      fields: [{ name: 'day_number', label: 'Hari ke-', type: 'number', min: 1, required: true }, { name: 'start_time', label: 'Jam', type: 'text', placeholder: '08.00' },
        { name: 'title', label: 'Kegiatan', type: 'text', required: true }, { name: 'description', label: 'Uraian', type: 'text' }] }],
  },
  {
    key: 'umkm', permission: 'umkm', table: 'umkm', label: 'UMKM', singular: 'UMKM', icon: 'Store',
    titleField: 'name', searchColumns: ['name', 'owner_name'], publicPath: '/umkm/{slug}',
    columns: [{ key: 'logo_url', label: '', kind: 'image' }, { key: 'name', label: 'Nama UMKM' }, { key: 'category_id', label: 'Kategori', kind: 'relation' }],
    fields: [
      f.title('name', 'Nama UMKM'), f.slug(), f.rich(), { name: 'logo_url', label: 'Logo / foto', type: 'image', area: 'side' }, { name: 'cover_image_url', label: 'Foto sampul', type: 'image', area: 'side' },
      f.cat('umkm'), f.featured(), f.order(), f.publishedAt(),
      { name: 'owner_name', label: 'Nama pemilik', type: 'text' }, { name: 'address', label: 'Alamat', type: 'text' }, f.lat(), f.lng(),
      { name: 'whatsapp', label: 'WhatsApp', type: 'phone', half: true }, { name: 'website', label: 'Website', type: 'url', half: true },
      { name: 'instagram', label: 'Instagram (URL)', type: 'url', half: true }, { name: 'facebook', label: 'Facebook (URL)', type: 'url', half: true }, { name: 'tiktok', label: 'TikTok (URL)', type: 'url', half: true },
      ...seo,
    ],
  },
  {
    key: 'products', permission: 'products', table: 'umkm_products', label: 'Produk Lokal', singular: 'Produk', icon: 'ShoppingBag',
    titleField: 'name', searchColumns: ['name'],
    columns: [{ key: 'image_url', label: '', kind: 'image' }, { key: 'name', label: 'Produk' }, { key: 'umkm_id', label: 'UMKM', kind: 'relation' }, { key: 'price', label: 'Harga', kind: 'money' }],
    fields: [
      f.title('name', 'Nama produk'), f.slug(),
      { name: 'umkm_id', label: 'UMKM pemilik', type: 'relation', required: true, area: 'side', relation: { table: 'umkm', labelColumn: 'name' } },
      f.rich(), { name: 'image_url', label: 'Foto produk', type: 'image', area: 'side' },
      { name: 'price', label: 'Harga (Rp)', type: 'money', half: true, min: 0 }, { name: 'price_note', label: 'Catatan harga', type: 'text', half: true },
      f.featured(), f.order(), f.publishedAt(),
    ],
  },
  {
    key: 'culinary', permission: 'culinary', table: 'culinary_places', label: 'Kuliner', singular: 'Kuliner', icon: 'UtensilsCrossed',
    titleField: 'name', searchColumns: ['name'],
    columns: [{ key: 'image_url', label: '', kind: 'image' }, { key: 'name', label: 'Nama' }, { key: 'kind', label: 'Jenis' }],
    fields: [
      f.title('name', 'Nama'), f.slug(),
      { name: 'kind', label: 'Jenis', type: 'select', required: true, options: [{ value: 'makanan_khas', label: 'Makanan khas' }, { value: 'minuman_khas', label: 'Minuman khas' }, { value: 'tempat_kuliner', label: 'Tempat kuliner' }] },
      f.rich(), { name: 'image_url', label: 'Foto', type: 'image', area: 'side' }, f.featured(), f.order(), f.publishedAt(),
      { name: 'address', label: 'Alamat / lokasi', type: 'text' }, f.lat(), f.lng(),
      { name: 'price_range', label: 'Kisaran harga', type: 'text', half: true }, { name: 'opening_hours', label: 'Jam buka', type: 'text', half: true },
      { name: 'contact_phone', label: 'Kontak (WhatsApp)', type: 'phone' },
    ],
  },
  {
    key: 'homestays', permission: 'homestays', table: 'homestays', label: 'Homestay', singular: 'Homestay', icon: 'BedDouble',
    titleField: 'name', searchColumns: ['name', 'owner_name'],
    columns: [{ key: 'cover_image_url', label: '', kind: 'image' }, { key: 'name', label: 'Nama' }, { key: 'capacity', label: 'Kapasitas' }, { key: 'price_per_night', label: 'Harga/malam', kind: 'money' }],
    fields: [
      f.title('name', 'Nama penginapan'), f.slug(), f.rich(), f.cover(), f.alt(), f.featured(), f.order(), f.publishedAt(),
      { name: 'facilities', label: 'Fasilitas', type: 'stringlist' },
      { name: 'capacity', label: 'Kapasitas (orang)', type: 'number', half: true, min: 1 }, { name: 'price_per_night', label: 'Harga per malam (Rp)', type: 'money', half: true, min: 0 },
      { name: 'price_note', label: 'Catatan harga', type: 'text' },
      { name: 'address', label: 'Alamat / lokasi', type: 'text' }, f.lat(), f.lng(),
      { name: 'owner_name', label: 'Nama pemilik', type: 'text', half: true }, { name: 'owner_phone', label: 'Kontak pemilik (WhatsApp)', type: 'phone', half: true },
    ],
  },
  {
    key: 'facilities', permission: 'facilities', table: 'public_facilities', label: 'Fasilitas Umum', singular: 'Fasilitas', icon: 'Landmark',
    titleField: 'name', searchColumns: ['name'],
    columns: [{ key: 'name', label: 'Nama' }, { key: 'kind', label: 'Jenis' }],
    fields: [
      f.title('name', 'Nama fasilitas'), f.slug(),
      { name: 'kind', label: 'Jenis', type: 'select', required: true, options: ['masjid', 'toilet', 'parkir', 'puskesmas', 'balai_desa', 'pusat_informasi', 'lainnya'].map((v) => ({ value: v, label: v.replace('_', ' ') })) },
      { name: 'description', label: 'Deskripsi', type: 'textarea' }, { name: 'address', label: 'Alamat', type: 'text' },
      { ...f.lat(), required: true }, { ...f.lng(), required: true }, f.order(), f.publishedAt(),
    ],
  },
  {
    key: 'articles', permission: 'articles', table: 'articles', label: 'Berita & Artikel', singular: 'Artikel', icon: 'Newspaper',
    titleField: 'title', searchColumns: ['title', 'author_name'], publicPath: '/berita/{slug}', orderBy: { column: 'published_at', ascending: false },
    columns: [{ key: 'cover_image_url', label: '', kind: 'image' }, { key: 'title', label: 'Judul' }, { key: 'category_id', label: 'Kategori', kind: 'relation' }, { key: 'published_at', label: 'Terbit', kind: 'date' }],
    fields: [
      f.title(), f.slug(), { name: 'excerpt', label: 'Ringkasan', type: 'textarea', max: 400 }, f.rich('content', 'Isi artikel'),
      f.cover(), f.alt(), f.cat('article'), { name: 'tag_ids', label: 'Tag', type: 'multirelation', area: 'side', relation: { table: 'tags', labelColumn: 'name' } },
      { name: 'author_name', label: 'Penulis', type: 'text', area: 'side' }, f.featured(), f.publishedAt(), ...seo,
    ],
    children: [{ name: 'tag_ids', label: 'Tag', table: 'article_tags', fk: 'article_id', kind: 'ids', refColumn: 'tag_id' }],
  },
  {
    key: 'galleries', permission: 'galleries', table: 'galleries', label: 'Galeri Foto & Video', singular: 'Album', icon: 'Images',
    titleField: 'title', searchColumns: ['title'],
    columns: [{ key: 'cover_image_url', label: '', kind: 'image' }, { key: 'title', label: 'Album' }, { key: 'category_id', label: 'Kategori', kind: 'relation' }],
    fields: [f.title('title', 'Judul album'), f.slug(), { name: 'description', label: 'Deskripsi', type: 'textarea' }, f.cover(), f.cat('gallery'), f.featured(), f.order(), f.publishedAt()],
    children: [{ name: 'items', label: 'Foto & video', table: 'gallery_items', fk: 'gallery_id', kind: 'rows', addLabel: 'Tambah item',
      fields: [{ name: 'kind', label: 'Jenis', type: 'select', required: true, options: [{ value: 'photo', label: 'Foto' }, { value: 'video', label: 'Video (URL YouTube)' }] },
        { name: 'media_url', label: 'Foto / URL video', type: 'image', required: true }, { name: 'caption', label: 'Keterangan', type: 'text' }, { name: 'alt_text', label: 'Alt', type: 'text' }] }],
  },
  {
    key: 'events', permission: 'events', table: 'events', label: 'Agenda Kegiatan', singular: 'Agenda', icon: 'CalendarDays',
    titleField: 'title', searchColumns: ['title'], publicPath: '/agenda', orderBy: { column: 'starts_at', ascending: false },
    columns: [{ key: 'title', label: 'Kegiatan' }, { key: 'starts_at', label: 'Mulai', kind: 'date' }, { key: 'location', label: 'Lokasi' }],
    fields: [f.title(), f.slug(), f.rich(), { name: 'image_url', label: 'Gambar', type: 'image', area: 'side' }, f.cat('event'), f.featured(), f.publishedAt(),
      { name: 'starts_at', label: 'Mulai', type: 'datetime', required: true, half: true }, { name: 'ends_at', label: 'Selesai', type: 'datetime', half: true }, { name: 'location', label: 'Lokasi', type: 'text' }],
  },
  {
    key: 'testimonials', permission: 'testimonials', table: 'testimonials', label: 'Testimoni', singular: 'Testimoni', icon: 'Quote',
    titleField: 'name', searchColumns: ['name', 'quote'],
    columns: [{ key: 'name', label: 'Nama' }, { key: 'origin', label: 'Asal' }, { key: 'rating', label: 'Rating' }],
    fields: [f.title('name', 'Nama pengunjung'), { name: 'origin', label: 'Asal', type: 'text' }, { name: 'quote', label: 'Testimoni', type: 'textarea', required: true, max: 600 },
      { name: 'rating', label: 'Rating (1–5)', type: 'number', min: 1, max: 5 }, { name: 'avatar_url', label: 'Foto', type: 'image', area: 'side' }, f.featured(), f.order(), f.publishedAt()],
  },
  {
    key: 'village-profile', permission: 'village_profile', table: 'village_profiles', label: 'Profil Desa', singular: 'Bagian profil', icon: 'Landmark',
    titleField: 'title', searchColumns: ['title'], publicPath: '/tentang', orderBy: { column: 'sort_order', ascending: true },
    columns: [{ key: 'title', label: 'Judul' }, { key: 'section_key', label: 'Bagian' }],
    fields: [
      f.title(),
      { name: 'section_key', label: 'Bagian', type: 'select', required: true, area: 'side', options: [
        { value: 'sejarah', label: 'Sejarah Desa' }, { value: 'profil_singkat', label: 'Profil Singkat' }, { value: 'visi_misi', label: 'Visi dan Misi' },
        { value: 'geografis', label: 'Kondisi Geografis' }, { value: 'demografi', label: 'Demografi' }, { value: 'potensi', label: 'Potensi Desa' }] },
      f.rich('content', 'Isi'), { name: 'image_url', label: 'Gambar', type: 'image', area: 'side' }, f.order(), f.publishedAt(),
    ],
  },
  {
    key: 'organization', permission: 'village_profile', table: 'organizational_structures', label: 'Struktur Pengelola', singular: 'Pengurus', icon: 'Users',
    titleField: 'name', searchColumns: ['name', 'position'], publicPath: '/tentang', orderBy: { column: 'sort_order', ascending: true },
    columns: [{ key: 'photo_url', label: '', kind: 'image' }, { key: 'name', label: 'Nama' }, { key: 'position', label: 'Jabatan' }],
    fields: [f.title('name', 'Nama'), { name: 'position', label: 'Jabatan', type: 'text', required: true }, { name: 'bio', label: 'Profil singkat', type: 'textarea' },
      { name: 'photo_url', label: 'Foto', type: 'image', area: 'side' },
      { name: 'parent_id', label: 'Atasan langsung', type: 'relation', area: 'side', relation: { table: 'organizational_structures', labelColumn: 'name' } }, f.order(), f.publishedAt()],
  },
  {
    key: 'pages', permission: 'pages', table: 'pages', label: 'Halaman Website', singular: 'Halaman', icon: 'FileText',
    titleField: 'title', searchColumns: ['title'], publicPath: '/halaman/{slug}',
    columns: [{ key: 'title', label: 'Judul' }, { key: 'slug', label: 'Slug' }, { key: 'template', label: 'Templat' }],
    fields: [f.title(), f.slug(),
      { name: 'template', label: 'Templat', type: 'select', required: true, area: 'side', options: [{ value: 'default', label: 'Halaman biasa' }] },
      f.rich('content', 'Isi halaman'), f.publishedAt(), ...seo],
  },
  {
    key: 'categories', permission: 'taxonomy', table: 'categories', label: 'Kategori', singular: 'Kategori', icon: 'FolderTree',
    titleField: 'name', searchColumns: ['name'], hasStatus: false, softDelete: false,
    columns: [{ key: 'name', label: 'Nama' }, { key: 'type', label: 'Jenis' }, { key: 'is_active', label: 'Aktif', kind: 'bool' }],
    fields: [f.title('name', 'Nama'), f.slug(),
      { name: 'type', label: 'Jenis konten', type: 'select', required: true, options: ['destination', 'experience', 'article', 'umkm', 'culinary', 'gallery', 'homestay', 'event'].map((v) => ({ value: v, label: v })) },
      { name: 'description', label: 'Deskripsi', type: 'textarea' }, { name: 'is_active', label: 'Aktif', type: 'boolean', area: 'side' }, f.order()],
  },
  {
    key: 'tags', permission: 'taxonomy', table: 'tags', label: 'Tag', singular: 'Tag', icon: 'Tags',
    titleField: 'name', searchColumns: ['name'], hasStatus: false, softDelete: false,
    columns: [{ key: 'name', label: 'Nama' }, { key: 'slug', label: 'Slug' }],
    fields: [f.title('name', 'Nama tag'), f.slug()],
  },
  {
    key: 'navigation', permission: 'navigation', table: 'navigation_items', label: 'Menu Navigasi', singular: 'Menu', icon: 'Menu',
    titleField: 'label', searchColumns: ['label', 'url'], hasStatus: false, softDelete: false, orderBy: { column: 'sort_order', ascending: true },
    columns: [{ key: 'label', label: 'Label' }, { key: 'url', label: 'Tautan' }, { key: 'menu_id', label: 'Menu', kind: 'relation' }, { key: 'sort_order', label: 'Urutan' }, { key: 'is_visible', label: 'Tampil', kind: 'bool' }],
    fields: [
      { name: 'menu_id', label: 'Letak menu', type: 'relation', required: true, relation: { table: 'navigation_menus', labelColumn: 'name' } },
      f.title('label', 'Label'), { name: 'url', label: 'Tautan', type: 'text', required: true, help: 'Path internal (/destinasi) atau URL lengkap (https://…).' },
      f.order(), { name: 'is_visible', label: 'Tampilkan', type: 'boolean' }, { name: 'is_cta', label: 'Tombol CTA', type: 'boolean' }, { name: 'open_in_new_tab', label: 'Buka di tab baru', type: 'boolean' },
    ],
  },
]

export const getModule = (key: string) => modules.find((m) => m.key === key)
export const hasStatus = (m: ModuleConfig) => m.hasStatus !== false
export const hasSoftDelete = (m: ModuleConfig) => m.softDelete !== false
export const columnsOf = (m: ModuleConfig) => m.fields
