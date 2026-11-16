export type PermissionAction = 'read' | 'create' | 'update' | 'delete' | 'publish'
export const ACTIONS: PermissionAction[] = ['read', 'create', 'update', 'delete', 'publish']
export const permissionCode = (module: string, action: PermissionAction) => `${module}.${action}`
export const can = (perms: readonly string[], module: string, action: PermissionAction) => perms.includes(`${module}.${action}`)

export const MODULE_LABELS: Record<string, string> = {
  dashboard: 'Dashboard', village_profile: 'Profil Desa', destinations: 'Destinasi Wisata', experiences: 'Pengalaman Wisata',
  packages: 'Paket Wisata', umkm: 'UMKM', products: 'Produk Lokal', culinary: 'Kuliner', homestays: 'Homestay',
  facilities: 'Fasilitas Umum', articles: 'Berita & Artikel', taxonomy: 'Kategori & Tag', galleries: 'Galeri',
  media: 'Galeri Media', events: 'Agenda Kegiatan', testimonials: 'Testimoni', partners: 'Mitra & Kerja Sama', messages: 'Pesan Pengunjung',
  pages: 'Halaman Website', homepage: 'Homepage Builder', navigation: 'Menu Navigasi', settings: 'Pengaturan Website',
  users: 'Pengguna & Role', logs: 'Activity Logs',
}
