import { Archive, BarChart3, DatabaseBackup, BadgeDollarSign, BookUser, CalendarClock, FileInput, FileOutput, HandCoins, Boxes, NotebookPen, NotebookTabs, PiggyBank, Receipt, Send, ShoppingCart, UsersRound, Wallet, BookOpen, ClipboardList, Handshake, BedDouble, Compass, FileText, FolderTree, Home, Images, LayoutDashboard, Landmark, Menu, MessageSquare, MapPinned, Newspaper, Package, Quote, ScrollText, Settings, ShieldCheck, ShoppingBag, Store, UtensilsCrossed, Users, Hash, CalendarDays, ImageIcon, Calculator, type LucideIcon } from 'lucide-react'

export interface AdminNavItem { label: string; href: string; icon: LucideIcon; permission: string }
export interface AdminNavGroup { title: string; items: AdminNavItem[] }

export const adminNav: AdminNavGroup[] = [
  { title: 'Utama', items: [
    { label: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard, permission: 'dashboard' },
    { label: 'Laporan', href: '/admin/reports', icon: BarChart3, permission: 'reports' },
  ] },
  { title: 'Penjualan & Keuangan', items: [
    { label: 'Penjualan & Invoice', href: '/admin/sales', icon: Receipt, permission: 'sales' },
    { label: 'Pembayaran', href: '/admin/payments', icon: HandCoins, permission: 'payments' },
    { label: 'Kas', href: '/admin/cash', icon: Wallet, permission: 'cash' },
    { label: 'Pengeluaran', href: '/admin/expenses', icon: BadgeDollarSign, permission: 'expenses' },
    { label: 'Hutang-Piutang', href: '/admin/debts', icon: PiggyBank, permission: 'debts' },
    { label: 'Konsumen', href: '/admin/consumers', icon: BookUser, permission: 'consumers' },
  ] },
  { title: 'Aset & Pembelian', items: [
    { label: 'Aset', href: '/admin/assets', icon: Boxes, permission: 'assets' },
    { label: 'Pengajuan Pembelian', href: '/admin/purchases', icon: ShoppingCart, permission: 'purchases' },
  ] },
  { title: 'Kesekretariatan', items: [
    { label: 'Surat Masuk', href: '/admin/letters/incoming', icon: FileInput, permission: 'incoming_letters' },
    { label: 'Disposisi', href: '/admin/dispositions', icon: Send, permission: 'dispositions' },
    { label: 'Surat Keluar', href: '/admin/letters/outgoing', icon: FileOutput, permission: 'outgoing_letters' },
    { label: 'Arsip Digital', href: '/admin/archives', icon: Archive, permission: 'archives' },
    { label: 'Agenda Organisasi', href: '/admin/agendas', icon: CalendarClock, permission: 'agendas' },
    { label: 'Rapat & Notulen', href: '/admin/meetings', icon: NotebookPen, permission: 'meetings' },
    { label: 'Data Pengurus', href: '/admin/members', icon: UsersRound, permission: 'members' },
    { label: 'Buku Tamu', href: '/admin/guestbook', icon: NotebookTabs, permission: 'guestbook' },
  ] },
  { title: 'Konten Wisata', items: [
    { label: 'Profil Desa', href: '/admin/village-profile', icon: Landmark, permission: 'village_profile' },
    { label: 'Destinasi Wisata', href: '/admin/destinations', icon: MapPinned, permission: 'destinations' },
    { label: 'Pengalaman Wisata', href: '/admin/experiences', icon: Compass, permission: 'experiences' },
    { label: 'Paket Wisata', href: '/admin/packages', icon: Package, permission: 'packages' },
    { label: 'UMKM', href: '/admin/umkm', icon: Store, permission: 'umkm' },
    { label: 'Produk Lokal', href: '/admin/products', icon: ShoppingBag, permission: 'products' },
    { label: 'Kuliner', href: '/admin/culinary', icon: UtensilsCrossed, permission: 'culinary' },
    { label: 'Homestay', href: '/admin/homestays', icon: BedDouble, permission: 'homestays' },
    { label: 'Fasilitas Umum', href: '/admin/facilities', icon: MapPinned, permission: 'facilities' },
    { label: 'Agenda Kegiatan', href: '/admin/events', icon: CalendarDays, permission: 'events' },
    { label: 'Pendaftar Agenda', href: '/admin/event-registrations', icon: ClipboardList, permission: 'events' },
    { label: 'Testimoni', href: '/admin/testimonials', icon: Quote, permission: 'testimonials' },
    { label: 'Mitra & Kerja Sama', href: '/admin/partners', icon: Handshake, permission: 'partners' },
  ] },
  { title: 'Editorial & Media', items: [
    { label: 'Berita & Artikel', href: '/admin/articles', icon: Newspaper, permission: 'articles' },
    { label: 'Kategori & Tag', href: '/admin/categories', icon: FolderTree, permission: 'taxonomy' },
    { label: 'Galeri Foto & Video', href: '/admin/galleries', icon: Images, permission: 'galleries' },
    { label: 'Galeri Media', href: '/admin/media', icon: ImageIcon, permission: 'media' },
  ] },
  { title: 'Situs', items: [
    { label: 'Pesan Pengunjung', href: '/admin/messages', icon: MessageSquare, permission: 'messages' },
    { label: 'Halaman Website', href: '/admin/pages', icon: FileText, permission: 'pages' },
    { label: 'Homepage Builder', href: '/admin/homepage', icon: Home, permission: 'homepage' },
    { label: 'Menu Navigasi', href: '/admin/navigation', icon: Menu, permission: 'navigation' },
    { label: 'Estimasi Biaya', href: '/admin/estimator', icon: Calculator, permission: 'settings' },
    { label: 'E-Booklet', href: '/admin/ebooklet', icon: BookOpen, permission: 'settings' },
    { label: 'Pengaturan Website', href: '/admin/settings', icon: Settings, permission: 'settings' },
  ] },
  { title: 'Sistem', items: [
    { label: 'Pengguna & Role', href: '/admin/users', icon: Users, permission: 'users' },
    { label: 'Penomoran Dokumen', href: '/admin/numbering', icon: Hash, permission: 'numbering' },
    { label: 'Audit Log', href: '/admin/logs', icon: ScrollText, permission: 'logs' },
    { label: 'Cadangan Data', href: '/admin/backup', icon: DatabaseBackup, permission: 'backup' },
  ] },
]
export { ShieldCheck }
