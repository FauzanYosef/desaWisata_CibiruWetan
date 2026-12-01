export type PermissionAction = 'read' | 'create' | 'update' | 'delete' | 'publish' | 'approve' | 'cancel' | 'export'
export const ACTIONS: PermissionAction[] = ['read', 'create', 'update', 'delete', 'publish', 'approve', 'cancel', 'export']
export const ACTION_LABELS: Record<PermissionAction, string> = {
  read: 'Lihat', create: 'Tambah', update: 'Ubah', delete: 'Hapus', publish: 'Terbitkan', approve: 'Setujui', cancel: 'Batalkan', export: 'Ekspor',
}
export const permissionCode = (module: string, action: PermissionAction) => `${module}.${action}`
export const can = (perms: readonly string[], module: string, action: PermissionAction) => perms.includes(`${module}.${action}`)

/** Modul Sistem Manajemen Desa Wisata (SMDW) — terpisah dari modul konten website. */
export const SMDW_MODULES = [
  'sales', 'consumers', 'payments', 'cash', 'expenses', 'debts', 'assets', 'purchases',
  'incoming_letters', 'dispositions', 'outgoing_letters', 'archives', 'agendas', 'meetings', 'members', 'guestbook', 'reports',
] as const

export const MODULE_LABELS: Record<string, string> = {
  dashboard: 'Dashboard', village_profile: 'Profil Desa', destinations: 'Destinasi Wisata', experiences: 'Pengalaman Wisata',
  packages: 'Paket Wisata', umkm: 'UMKM', products: 'Produk Lokal', culinary: 'Kuliner', homestays: 'Homestay',
  facilities: 'Fasilitas Umum', articles: 'Berita & Artikel', taxonomy: 'Kategori & Tag', galleries: 'Galeri',
  media: 'Galeri Media', events: 'Agenda Kegiatan', testimonials: 'Testimoni', partners: 'Mitra & Kerja Sama', messages: 'Pesan Pengunjung',
  pages: 'Halaman Website', homepage: 'Homepage Builder', navigation: 'Menu Navigasi', settings: 'Pengaturan Website',
  users: 'Pengguna & Role', logs: 'Audit Log', numbering: 'Penomoran Dokumen', backup: 'Cadangan Data',
  sales: 'Penjualan & Invoice', consumers: 'Konsumen', payments: 'Pembayaran', cash: 'Kas', expenses: 'Pengeluaran',
  debts: 'Hutang-Piutang', assets: 'Aset', purchases: 'Pengajuan Pembelian', incoming_letters: 'Surat Masuk',
  dispositions: 'Disposisi', outgoing_letters: 'Surat Keluar', archives: 'Arsip Digital', agendas: 'Agenda Organisasi',
  meetings: 'Rapat & Notulen', members: 'Data Pengurus', guestbook: 'Buku Tamu', reports: 'Laporan',
}

/** Pengelompokan modul untuk matriks hak akses. Modul yang tidak tercantum masuk "Lainnya". */
export const MODULE_GROUPS: { title: string; modules: string[] }[] = [
  { title: 'Penjualan & Keuangan', modules: ['sales', 'consumers', 'payments', 'cash', 'expenses', 'debts', 'reports'] },
  { title: 'Aset & Pembelian', modules: ['assets', 'purchases'] },
  { title: 'Kesekretariatan', modules: ['incoming_letters', 'dispositions', 'outgoing_letters', 'archives', 'agendas', 'meetings', 'members', 'guestbook'] },
  { title: 'Konten Website', modules: ['dashboard', 'village_profile', 'destinations', 'experiences', 'packages', 'umkm', 'products', 'culinary', 'homestays', 'facilities', 'events', 'testimonials', 'partners', 'articles', 'taxonomy', 'galleries', 'media', 'messages', 'pages', 'homepage', 'navigation', 'settings'] },
  { title: 'Sistem', modules: ['users', 'logs', 'numbering', 'backup'] },
]

export function groupModules(modules: readonly string[]) {
  const known = new Set(MODULE_GROUPS.flatMap((g) => g.modules))
  const groups = MODULE_GROUPS.map((g) => ({ title: g.title, modules: g.modules.filter((m) => modules.includes(m)) }))
  const rest = modules.filter((m) => !known.has(m))
  if (rest.length) groups.push({ title: 'Lainnya', modules: rest })
  return groups.filter((g) => g.modules.length)
}

export const ROLE_LABELS: Record<string, string> = {
  super_admin: 'Super Admin', administrator: 'Administrator', editor: 'Editor', contributor: 'Contributor',
  anggota: 'Anggota', bendahara: 'Bendahara', sekretaris: 'Sekretaris', pimpinan: 'Pimpinan',
}
