-- Hapus section "Budaya & Warisan Lokal" dari beranda (permintaan pengelola).
-- Konten pengalaman wisata dan agenda tidak terhapus; hanya section berandanya.
delete from public.page_sections where section_key = 'culture';
