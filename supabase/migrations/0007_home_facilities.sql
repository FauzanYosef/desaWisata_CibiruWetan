-- Section "Fasilitas" di beranda (seperti di situs lama), tepat setelah section Paket Wisata.
-- Item disimpan di settings.items dan diedit dari Homepage Builder. Aman dijalankan ulang.
insert into public.page_sections (page_id, section_key, sort_order, is_visible, eyebrow, title, description, settings)
select p.id, 'facilities',
       coalesce((select s.sort_order + 5 from public.page_sections s where s.page_id = p.id and s.section_key = 'packages'), 55),
       true, 'Layanan', 'Fasilitas', null,
       jsonb_build_object('items', jsonb_build_array(
         jsonb_build_object('icon', 'bus', 'title', 'Transportasi',
           'description', 'Menyediakan transportasi OJERA (Ojek Rakyat) untuk mobilitas para wisatawan menuju lokasi Desa Wisata Cibiru Wetan, tersedia 24 jam.'),
         jsonb_build_object('icon', 'guide', 'title', 'Pemandu',
           'description', 'Wisatawan yang datang, baik lokal maupun mancanegara, didampingi pemandu Desa Wisata Cibiru Wetan yang berpengalaman.'),
         jsonb_build_object('icon', 'camera', 'title', 'Dokumentasi',
           'description', 'Setiap kegiatan wisatawan akan selalu kami dokumentasikan melalui fotografer profesional.'),
         jsonb_build_object('icon', 'basket', 'title', 'Kuliner',
           'description', 'Desa Wisata Cibiru Wetan menawarkan berbagai macam produk kuliner modern serta tradisional khas Cibiru Wetan.')
       ))
from public.pages p
where p.slug = 'beranda'
on conflict (page_id, section_key) do nothing;
