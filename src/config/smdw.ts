import { Archive, BadgeDollarSign, BookUser, CalendarClock, FileInput, FileOutput, FileText, HandCoins, Landmark, NotebookPen, NotebookTabs, PiggyBank, Receipt, Send, ShoppingCart, Users, Wallet, type LucideIcon } from 'lucide-react'

export interface SmdwModule { key: string; label: string; description: string; icon: LucideIcon; phase: 2 | 3 | 4; href?: string }

/** Modul Sistem Manajemen Desa Wisata per tahap pembangunan (Spesifikasi SMDW §15). */
export const SMDW_WORKSPACE: SmdwModule[] = [
  { key: 'sales', label: 'Penjualan & Invoice', description: 'Invoice paket wisata, nomor otomatis, PDF invoice.', icon: Receipt, phase: 2, href: '/admin/sales' },
  { key: 'consumers', label: 'Konsumen', description: 'Data konsumen tanpa duplikat.', icon: BookUser, phase: 2, href: '/admin/consumers' },
  { key: 'payments', label: 'Pembayaran', description: 'Konfirmasi pembayaran sebagian atau lunas.', icon: HandCoins, phase: 2, href: '/admin/payments' },
  { key: 'cash', label: 'Kas', description: 'Buku kas masuk dan keluar, saldo otomatis.', icon: Wallet, phase: 2, href: '/admin/cash' },
  { key: 'expenses', label: 'Pengeluaran', description: 'Biaya per invoice dan keuntungan kegiatan.', icon: BadgeDollarSign, phase: 2, href: '/admin/expenses' },
  { key: 'debts', label: 'Hutang-Piutang', description: 'Jatuh tempo dan pelunasan bertahap.', icon: PiggyBank, phase: 2, href: '/admin/debts' },
  { key: 'agendas', label: 'Agenda Organisasi', description: 'Rapat, kunjungan, pelatihan; kunjungan otomatis dari invoice lunas.', icon: CalendarClock, phase: 2, href: '/admin/agendas' },
  { key: 'assets', label: 'Aset', description: 'Kode aset per kategori, kondisi, lokasi, foto.', icon: Landmark, phase: 3, href: '/admin/assets' },
  { key: 'purchases', label: 'Pengajuan Pembelian', description: 'Diajukan Anggota, disetujui Pimpinan, dibayar Bendahara.', icon: ShoppingCart, phase: 3, href: '/admin/purchases' },
  { key: 'incoming_letters', label: 'Surat Masuk', description: 'Nomor agenda otomatis dan scan surat.', icon: FileInput, phase: 3, href: '/admin/letters/incoming' },
  { key: 'dispositions', label: 'Disposisi', description: 'Instruksi Pimpinan dan tindak lanjut.', icon: Send, phase: 3, href: '/admin/dispositions' },
  { key: 'outgoing_letters', label: 'Surat Keluar', description: 'Draft → persetujuan → kirim → arsip.', icon: FileOutput, phase: 3, href: '/admin/letters/outgoing' },
  { key: 'archives', label: 'Arsip Digital', description: 'SK, AD/ART, MoU, SOP, dengan masa berlaku.', icon: Archive, phase: 3, href: '/admin/archives' },
  { key: 'meetings', label: 'Rapat & Notulen', description: 'Daftar hadir, keputusan, tindak lanjut.', icon: NotebookPen, phase: 3, href: '/admin/meetings' },
  { key: 'members', label: 'Data Pengurus', description: 'Jabatan, kontak, riwayat pergantian.', icon: Users, phase: 3, href: '/admin/members' },
  { key: 'guestbook', label: 'Buku Tamu', description: 'Catatan tamu & rombongan; sumber data kunjungan.', icon: NotebookTabs, phase: 3, href: '/admin/guestbook' },
  { key: 'reports', label: 'Laporan', description: 'Keuangan, penjualan, kunjungan, aset; ekspor PDF/Excel.', icon: FileText, phase: 4, href: '/admin/reports' },
]

export const SMDW_ROLES = ['anggota', 'bendahara', 'sekretaris', 'pimpinan'] as const

export const ROLE_INTRO: Record<string, string> = {
  anggota: 'Anda mencatat penjualan dan invoice, data konsumen, aset, serta mengajukan pembelian barang.',
  bendahara: 'Anda mengonfirmasi pembayaran, mengelola kas, pengeluaran, hutang-piutang, dan laporan keuangan.',
  sekretaris: 'Anda mengelola surat masuk dan keluar, arsip, agenda organisasi, notulen, dan data pengurus.',
  pimpinan: 'Anda memantau seluruh modul, menyetujui pembelian dan surat keluar, serta membuat disposisi.',
}

