-- =============================================================================
-- 001_base.sql — Data dasar yang dibutuhkan aplikasi (aman untuk produksi).
-- Berisi struktur & teks bawaan yang netral. Tidak memuat klaim fakta desa;
-- nilai bertanda [ISI ...] adalah placeholder untuk dilengkapi dari dashboard.
-- =============================================================================

insert into public.categories (type, name, slug, sort_order) values
  ('destination','Wisata Alam','wisata-alam',1), ('destination','Wisata Edukasi','wisata-edukasi',2),
  ('destination','Wisata Budaya','wisata-budaya',3), ('destination','Wisata Pertanian','wisata-pertanian',4),
  ('experience','Wisata Alam','wisata-alam',1), ('experience','Wisata Edukasi','wisata-edukasi',2),
  ('experience','Wisata Budaya','wisata-budaya',3), ('experience','Wisata Pertanian','wisata-pertanian',4),
  ('experience','Aktivitas Masyarakat','aktivitas-masyarakat',5), ('experience','Wisata Kuliner','wisata-kuliner',6),
  ('article','Berita Desa','berita-desa',1), ('article','Cerita Wisata','cerita-wisata',2), ('article','Pengumuman','pengumuman',3),
  ('umkm','Makanan & Minuman','makanan-minuman',1), ('umkm','Kerajinan','kerajinan',2), ('umkm','Pertanian & Olahan','pertanian-olahan',3),
  ('gallery','Alam & Lanskap','alam-lanskap',1), ('gallery','Budaya & Kegiatan','budaya-kegiatan',2), ('gallery','Kuliner','kuliner',3),
  ('event','Festival & Budaya','festival-budaya',1), ('event','Kegiatan Warga','kegiatan-warga',2);

insert into public.tags (name, slug) values ('Wisata','wisata'),('Budaya','budaya'),('UMKM','umkm'),('Edukasi','edukasi'),('Kuliner','kuliner');

-- Halaman beranda + section (homepage builder)
insert into public.pages (title, slug, template, status, published_at, seo_title, seo_description)
values ('Beranda', 'beranda', 'home', 'published', now(),
  'Desa Wisata Cibiru Wetan — Wisata, Budaya, dan Produk Lokal',
  'Jelajahi destinasi, pengalaman wisata, paket wisata, UMKM, dan kuliner lokal Desa Wisata Cibiru Wetan.');

insert into public.page_sections (page_id, section_key, sort_order, is_visible, eyebrow, title, subtitle, description, image_url, image_alt, cta_label, cta_url, secondary_cta_label, secondary_cta_url, item_limit)
select p.id, s.* from public.pages p, (values
 ('hero',          10, true,  'Desa Wisata', 'Discover the Beauty of Cibiru Wetan', null,
   'Temukan potensi wisata alam, budaya, dan keramahan masyarakat Cibiru Wetan.',
   '/demo/hero-sawah.svg', 'Ilustrasi lanskap persawahan dan perbukitan (gambar demo)', 'Jelajahi Destinasi', '/destinasi', 'Tentang Desa', '/tentang', null::int),
 ('about',         20, true,  'Tentang Desa', 'Mengenal Cibiru Wetan', null,
   '[ISI DARI DASHBOARD] Tuliskan pengantar singkat tentang Desa Wisata Cibiru Wetan: karakter desa, semangat pengelolaan wisata, dan ajakan berkunjung.',
   '/demo/bukit-pagi.svg', 'Ilustrasi perbukitan pagi hari (gambar demo)', 'Selengkapnya', '/tentang', null, null, null),
 ('destinations',  30, true,  'Destinasi', 'Destinasi Unggulan', null, 'Tempat-tempat yang layak dikunjungi di Cibiru Wetan.', null, null, 'Lihat Semua Destinasi', '/destinasi', null, null, 3),
 ('experiences',   40, true,  'Pengalaman', 'Temukan Pengalaman Lokal', null, 'Belajar, bertani, berbudaya, dan menikmati keseharian warga bersama masyarakat setempat.', null, null, 'Semua Pengalaman', '/pengalaman', null, null, 4),
 ('packages',      50, true,  'Paket Wisata', 'Paket Wisata', null, 'Pilih paket yang sesuai dengan rombongan dan waktu Anda.', null, null, 'Lihat Semua Paket', '/paket-wisata', null, null, 3),
 ('umkm',          70, true,  'UMKM & Kuliner', 'Produk Lokal & Kuliner', null, 'Dukung usaha warga: oleh-oleh, kerajinan, dan sajian khas.', null, null, 'Jelajahi UMKM', '/umkm', 'Kuliner Lokal', '/kuliner', 4),
 ('homestay',      80, true,  'Menginap', 'Homestay & Penginapan', null, 'Menginap bersama warga untuk merasakan keseharian desa.', null, null, 'Lihat Penginapan', '/homestay', null, null, 3),
 ('news',          90, true,  'Kabar', 'Berita & Cerita Terbaru', null, 'Kabar terbaru dari kegiatan desa wisata.', null, null, 'Semua Berita', '/berita', null, null, 3),
 ('gallery',      100, true,  'Galeri', 'Galeri Foto', null, 'Potret suasana Cibiru Wetan.', null, null, 'Buka Galeri', '/galeri', null, null, 6),
 ('map',          110, true,  'Peta', 'Peta Wisata Interaktif', null, 'Temukan destinasi, UMKM, kuliner, homestay, dan fasilitas umum di peta.', null, null, 'Buka Peta Penuh', '/peta', null, null, null),
 ('testimonials', 120, true,  'Testimoni', 'Kata Pengunjung', null, 'Pengalaman mereka yang pernah berkunjung.', null, null, null, null, null, null, 3),
 ('cta',          130, true,  'Kunjungi Kami', 'Siap Berkunjung ke Cibiru Wetan?', null, 'Hubungi pengelola untuk merencanakan kunjungan atau memesan paket wisata.', '/demo/sungai.svg', 'Ilustrasi sungai dan perbukitan (gambar demo)', 'Hubungi Pengelola', '/kontak', 'Lihat Paket Wisata', '/paket-wisata', null)
) as s(section_key, sort_order, is_visible, eyebrow, title, subtitle, description, image_url, image_alt, cta_label, cta_url, secondary_cta_label, secondary_cta_url, item_limit)
where p.slug = 'beranda';

-- Section Mitra (sama dengan migrasi 0008; tabel partners dibuat oleh migrasi itu)
insert into public.page_sections (page_id, section_key, sort_order, is_visible, eyebrow, title, description)
select p.id, 'partners', 125, true, 'Mitra', 'Mitra & Kerja Sama', null
from public.pages p where p.slug = 'beranda'
on conflict (page_id, section_key) do nothing;

-- Section Fasilitas (sama dengan migrasi 0007)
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

-- Navigasi
insert into public.navigation_menus (key, name) values ('header','Menu Utama'), ('footer','Menu Footer');
insert into public.navigation_items (menu_id, label, url, sort_order, is_cta)
select m.id, i.label, i.url, i.ord, i.cta from public.navigation_menus m
join (values
 ('header','Beranda','/',10,false), ('header','Tentang Desa','/tentang',20,false), ('header','Paket Wisata','/paket-wisata',24,false), ('header','Estimasi Biaya','/estimasi-biaya',26,false), ('header','Destinasi','/destinasi',30,false),
 ('header','Pengalaman Wisata','/pengalaman',40,false), ('header','UMKM','/umkm',50,false), ('header','Berita','/berita',60,false),
 ('header','Galeri','/galeri',70,false), ('header','Kontak','/kontak',80,false), ('header','Jelajahi Wisata','/destinasi',90,true),
 ('footer','Kuliner','/kuliner',20,false), ('footer','Homestay','/homestay',30,false),
 ('footer','Peta Wisata','/peta',40,false), ('footer','Agenda','/agenda',50,false)
) as i(menu, label, url, ord, cta) on i.menu = m.key;

-- Menu dropdown Wisata (sama dengan migrasi 0010)
insert into public.navigation_items (menu_id, label, url, sort_order, is_cta)
select m.id, 'Wisata', '/paket-wisata', 24, false
from public.navigation_menus m
where m.key = 'header'
  and not exists (
    select 1 from public.navigation_items n
    where n.menu_id = m.id and n.label = 'Wisata' and n.parent_id is null and not n.is_cta
  );

update public.navigation_items c
set parent_id = p.id,
    sort_order = case c.url when '/paket-wisata' then 25 when '/estimasi-biaya' then 26 when '/destinasi' then 27 else 28 end
from public.navigation_items p
join public.navigation_menus m on m.id = p.menu_id and m.key = 'header'
where p.label = 'Wisata' and p.parent_id is null and not p.is_cta
  and c.menu_id = p.menu_id and c.id <> p.id and not c.is_cta
  and c.url in ('/paket-wisata', '/estimasi-biaya', '/destinasi', '/pengalaman');

-- Menu dropdown Momen (sama dengan migrasi 0011)
insert into public.navigation_items (menu_id, label, url, sort_order, is_cta)
select m.id, 'Momen', '/galeri', 70, false
from public.navigation_menus m
where m.key = 'header'
  and not exists (select 1 from public.navigation_items n where n.menu_id = m.id and n.label = 'Momen' and n.parent_id is null);

insert into public.navigation_items (menu_id, parent_id, label, url, sort_order, is_cta)
select p.menu_id, p.id, 'Testimoni', '/testimoni', 72, false
from public.navigation_items p
join public.navigation_menus m on m.id = p.menu_id and m.key = 'header'
where p.label = 'Momen' and p.parent_id is null
  and not exists (select 1 from public.navigation_items n where n.menu_id = p.menu_id and n.url = '/testimoni');

update public.navigation_items c
set parent_id = p.id, sort_order = 71
from public.navigation_items p
join public.navigation_menus m on m.id = p.menu_id and m.key = 'header'
where p.label = 'Momen' and p.parent_id is null
  and c.menu_id = p.menu_id and c.id <> p.id and c.url = '/galeri' and c.label = 'Galeri';

update public.page_sections
set cta_label = coalesce(cta_label, 'Semua Testimoni'), cta_url = coalesce(cta_url, '/testimoni')
where section_key = 'testimonials';

-- Pengaturan situs
insert into public.website_settings (key, group_name, label, value, is_public) values
 ('site_name','umum','Nama situs','"Desa Wisata Cibiru Wetan"',true),
 ('site_tagline','umum','Tagline','"Wisata, budaya, dan keramahan warga"',true),
 ('site_description','seo','Deskripsi situs (SEO)','"Website resmi Desa Wisata Cibiru Wetan: destinasi, pengalaman wisata, paket wisata, UMKM, kuliner, dan homestay."',true),
 ('logo_url','umum','Logo (URL)','""',true),
 ('default_og_image','seo','Gambar Open Graph bawaan','"/demo/hero-sawah.svg"',true),
 ('contact_address','kontak','Alamat kantor pengelola','"Desa Cibiru Wetan, Kec. Cileunyi, Kab. Bandung, Jawa Barat — [LENGKAPI ALAMAT KANTOR PENGELOLA]"',true),
 ('contact_email','kontak','Email','""',true),
 ('contact_whatsapp','kontak','Nomor WhatsApp (format 628xxxxxxxxxx)','""',true),
 ('contact_office_hours','kontak','Jam layanan','"[ISI JAM LAYANAN]"',true),
 ('social_instagram','sosial','Instagram (URL)','""',true),
 ('social_facebook','sosial','Facebook (URL)','""',true),
 ('social_youtube','sosial','YouTube (URL)','""',true),
 ('social_tiktok','sosial','TikTok (URL)','""',true),
 ('contact_maps_embed','kontak','URL embed Google Maps (src iframe)','""',true),
 ('map_center_lat','peta','Pusat peta — latitude (perkiraan, sesuaikan)','-6.9340',true),
 ('map_center_lng','peta','Pusat peta — longitude (perkiraan, sesuaikan)','107.7330',true),
 ('map_zoom','peta','Zoom awal peta','14',true),
 ('whatsapp_template','kontak','Templat pesan WhatsApp inquiry','"Halo, saya ingin bertanya tentang {item}."',true),
 ('footer_text','umum','Teks footer','"[ISI TEKS FOOTER DARI DASHBOARD]"',true);

-- Kerangka profil desa (isi dari dashboard)
insert into public.village_profiles (section_key, title, content, sort_order, status, published_at, is_demo) values
 ('sejarah','Sejarah Desa','<p>[ISI DARI DASHBOARD] Tuliskan sejarah Desa Cibiru Wetan berdasarkan sumber resmi/narasumber desa.</p>',10,'published',now(),true),
 ('profil_singkat','Profil Singkat','<p>[ISI DARI DASHBOARD] Ringkasan profil desa dan desa wisata.</p>',20,'published',now(),true),
 ('visi_misi','Visi dan Misi','<p><strong>Visi:</strong> [ISI DARI DASHBOARD]</p><p><strong>Misi:</strong></p><ul><li>[ISI DARI DASHBOARD]</li></ul>',30,'published',now(),true),
 ('geografis','Kondisi Geografis','<p>[ISI DARI DASHBOARD] Letak, batas wilayah, luas, topografi, dan iklim — gunakan data resmi.</p>',40,'published',now(),true),
 ('demografi','Demografi','<p>[ISI DARI DASHBOARD] Jumlah penduduk, mata pencaharian, dan data demografi lain dari sumber resmi.</p>',50,'published',now(),true),
 ('potensi','Potensi Desa','<p>[ISI DARI DASHBOARD] Potensi alam, budaya, pertanian, dan ekonomi kreatif desa.</p>',60,'published',now(),true);

-- Agenda di beranda, menu Agenda/E-Booklet, pengaturan E-Booklet (sama dengan migrasi 0012)
-- ---------------------------------------------------------------------------
-- 2. Section "Agenda Terdekat" di beranda, setelah Berita
-- ---------------------------------------------------------------------------
insert into public.page_sections (page_id, section_key, sort_order, is_visible, eyebrow, title, description, cta_label, cta_url, item_limit)
select p.id, 'events',
       coalesce((select s.sort_order + 5 from public.page_sections s where s.page_id = p.id and s.section_key = 'news'), 95),
       true, 'Agenda', 'Agenda Terdekat', 'Kegiatan dan acara yang akan berlangsung di Cibiru Wetan.', 'Lihat Kalender Agenda', '/agenda', 3
from public.pages p where p.slug = 'beranda'
on conflict (page_id, section_key) do nothing;

-- ---------------------------------------------------------------------------
-- 3. Menu: Agenda pindah dari footer ke dropdown Momen; E-Booklet di dropdown Wisata
-- ---------------------------------------------------------------------------
update public.navigation_items a
set menu_id = p.menu_id, parent_id = p.id, sort_order = 73
from public.navigation_items p
join public.navigation_menus m on m.id = p.menu_id and m.key = 'header'
where p.label = 'Momen' and p.parent_id is null and a.url = '/agenda' and a.id <> p.id;

insert into public.navigation_items (menu_id, parent_id, label, url, sort_order, is_cta)
select p.menu_id, p.id, 'E-Booklet', '/e-booklet', 29, false
from public.navigation_items p
join public.navigation_menus m on m.id = p.menu_id and m.key = 'header'
where p.label = 'Wisata' and p.parent_id is null
  and not exists (select 1 from public.navigation_items n where n.url = '/e-booklet');

-- ---------------------------------------------------------------------------
-- 4. Pengaturan E-Booklet (halaman berupa gambar; diedit dari Dashboard → E-Booklet)
-- ---------------------------------------------------------------------------
insert into public.website_settings (key, group_name, label, value, is_public)
values ('ebooklet', 'ebooklet', 'E-Booklet', 'null'::jsonb, true)
on conflict (key) do nothing;

-- Logo & favicon (sama dengan migrasi 0013)
insert into public.website_settings (key, group_name, label, value, is_public) values
  ('brand_logo',       'branding', 'Logo lengkap berwarna (header, login) — kosongkan untuk logo bawaan', '""'::jsonb, true),
  ('brand_logo_white', 'branding', 'Logo lengkap putih (header di atas foto, footer, sidebar admin) — kosongkan untuk logo bawaan', '""'::jsonb, true)
on conflict (key) do nothing;

-- logo_url (sebelumnya tidak dipakai di tampilan) menjadi ikon/favicon; dikosongkan agar memakai ikon bawaan yang persegi.
update public.website_settings
set group_name = 'branding',
    label = 'Ikon / favicon (gambar persegi, mis. PNG 512×512) — kosongkan untuk ikon bawaan',
    value = case when group_name = 'branding' then value else '""'::jsonb end
where key = 'logo_url';
