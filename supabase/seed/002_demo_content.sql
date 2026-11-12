-- =============================================================================
-- 002_demo_content.sql — KONTEN DEMO (is_demo = true). Hanya contoh tampilan,
-- BUKAN fakta tentang Desa Wisata Cibiru Wetan. Hapus dengan:
--   delete from <tabel> where is_demo;   (atau hapus lewat dashboard)
-- =============================================================================

insert into public.destinations (name, slug, short_description, description, cover_image_url, cover_image_alt, category_id, address, latitude, longitude, opening_hours, ticket_price, facilities, activities, contact_name, accessibility, is_featured, status, published_at, is_demo, sort_order)
select v.name, v.slug, v.sd, '<p>[DEMO] Deskripsi lengkap destinasi. Ganti dengan informasi asli dari dashboard.</p>', v.img, 'Gambar demo', c.id,
       '[DEMO] Alamat destinasi', v.lat, v.lng, '[DEMO] Jam operasional', '[DEMO] Harga tiket',
       array['Area parkir','Toilet','Mushola'], array['Berfoto','Berjalan santai'], '[DEMO] Pengelola', '[DEMO] Informasi aksesibilitas', v.feat, 'published', now() - interval '1 day', true, v.ord
from (values
 ('Destinasi Demo — Lanskap Sawah','destinasi-demo-lanskap-sawah','Contoh destinasi alam bertema persawahan dan perbukitan.','/demo/hero-sawah.svg',-6.9310,107.7300,true,1,'wisata-alam'),
 ('Destinasi Demo — Kebun Edukasi','destinasi-demo-kebun-edukasi','Contoh destinasi edukasi pertanian untuk keluarga dan sekolah.','/demo/kebun.svg',-6.9365,107.7360,true,2,'wisata-edukasi'),
 ('Destinasi Demo — Tepi Sungai','destinasi-demo-tepi-sungai','Contoh destinasi santai di tepi aliran sungai.','/demo/sungai.svg',-6.9330,107.7395,true,3,'wisata-alam'),
 ('Destinasi Demo — Sanggar Budaya','destinasi-demo-sanggar-budaya','Contoh destinasi budaya dan pertunjukan.','/demo/budaya.svg',-6.9390,107.7320,false,4,'wisata-budaya')
) as v(name, slug, sd, img, lat, lng, feat, ord, cat)
join public.categories c on c.type = 'destination' and c.slug = v.cat;

insert into public.destination_images (destination_id, image_url, alt_text, sort_order)
select d.id, i.url, 'Gambar demo', i.ord from public.destinations d
cross join (values ('/demo/bukit-pagi.svg',1),('/demo/sungai.svg',2),('/demo/kebun.svg',3)) as i(url, ord) where d.is_demo;

insert into public.tourism_experiences (title, slug, short_description, description, cover_image_url, cover_image_alt, category_id, duration, price_info, location_name, is_featured, status, published_at, is_demo, sort_order)
select v.t, v.s, v.sd, '<p>[DEMO] Deskripsi pengalaman wisata. Ganti dengan konten asli.</p>', v.img, 'Gambar demo', c.id, '[DEMO] ± 2 jam', '[DEMO] Harga', '[DEMO] Lokasi', true, 'published', now() - interval '1 day', true, v.ord
from (values
 ('Pengalaman Demo — Belajar Bertani','pengalaman-demo-belajar-bertani','Contoh kegiatan edukasi bertani bersama warga.','/demo/edukasi.svg','wisata-pertanian',1),
 ('Pengalaman Demo — Pentas Budaya','pengalaman-demo-pentas-budaya','Contoh kegiatan menikmati pertunjukan budaya lokal.','/demo/budaya.svg','wisata-budaya',2),
 ('Pengalaman Demo — Jelajah Alam','pengalaman-demo-jelajah-alam','Contoh aktivitas berjalan menyusuri alam desa.','/demo/bukit-pagi.svg','wisata-alam',3),
 ('Pengalaman Demo — Kelas Memasak','pengalaman-demo-kelas-memasak','Contoh kelas memasak makanan lokal bersama warga.','/demo/kuliner.svg','wisata-kuliner',4)
) as v(t, s, sd, img, cat, ord) join public.categories c on c.type = 'experience' and c.slug = v.cat;

insert into public.tourism_packages (name, slug, short_description, description, cover_image_url, cover_image_alt, price, price_note, duration, min_participants, max_participants, facilities, exclusions, booking_info, is_featured, status, published_at, is_demo, sort_order) values
 ('Paket Demo — Sehari di Desa','paket-demo-sehari-di-desa','Contoh paket wisata satu hari.','<p>[DEMO] Deskripsi paket.</p>','/demo/hero-sawah.svg','Gambar demo',0,'[DEMO] Harga per orang — isi dari dashboard','[DEMO] 1 hari',10,40,array['Pemandu lokal','Makan siang','Air mineral'],array['Transportasi menuju desa'],'[DEMO] Pemesanan minimal H-7 melalui WhatsApp.',true,'published',now() - interval '1 day',true,1),
 ('Paket Demo — Edukasi Sekolah','paket-demo-edukasi-sekolah','Contoh paket kunjungan edukasi untuk rombongan sekolah.','<p>[DEMO] Deskripsi paket.</p>','/demo/edukasi.svg','Gambar demo',0,'[DEMO] Harga per siswa — isi dari dashboard','[DEMO] ½ hari',20,100,array['Pemandu','Modul kegiatan'],array['Konsumsi'],'[DEMO] Hubungi pengelola.',true,'published',now() - interval '1 day',true,2),
 ('Paket Demo — Menginap 2 Hari 1 Malam','paket-demo-menginap-2h1m','Contoh paket menginap di homestay warga.','<p>[DEMO] Deskripsi paket.</p>','/demo/homestay.svg','Gambar demo',0,'[DEMO] Harga per orang — isi dari dashboard','[DEMO] 2 hari 1 malam',4,16,array['Homestay','Makan 3x','Pemandu'],array[]::text[],'[DEMO] Hubungi pengelola.',true,'published',now() - interval '1 day',true,3);

insert into public.package_itineraries (package_id, day_number, start_time, title, description, sort_order)
select p.id, i.d, i.t, i.title, '[DEMO] Uraian kegiatan.', i.o from public.tourism_packages p
cross join (values (1,'08.00','Penyambutan & orientasi',1),(1,'09.30','Kegiatan utama',2),(1,'12.00','Makan siang',3),(1,'14.00','Kegiatan penutup',4)) as i(d,t,title,o) where p.is_demo;

insert into public.umkm (name, slug, logo_url, cover_image_url, category_id, description, address, latitude, longitude, whatsapp, is_featured, status, published_at, is_demo, sort_order)
select v.n, v.s, v.img, v.img, c.id, '[DEMO] Deskripsi UMKM. Ganti dengan data asli.', '[DEMO] Alamat UMKM', v.lat, v.lng, null, true, 'published', now() - interval '1 day', true, v.o
from (values
 ('UMKM Demo — Olahan Pangan','umkm-demo-olahan-pangan','/demo/umkm.svg',-6.9345,107.7345,'makanan-minuman',1),
 ('UMKM Demo — Kerajinan Tangan','umkm-demo-kerajinan-tangan','/demo/budaya.svg',-6.9375,107.7310,'kerajinan',2),
 ('UMKM Demo — Hasil Kebun','umkm-demo-hasil-kebun','/demo/kebun.svg',-6.9320,107.7350,'pertanian-olahan',3)
) as v(n,s,img,lat,lng,cat,o) join public.categories c on c.type='umkm' and c.slug=v.cat;

insert into public.umkm_products (umkm_id, name, slug, description, price, price_note, image_url, status, published_at, is_demo, sort_order)
select u.id, 'Produk Demo ' || g, 'produk-demo-' || g, '[DEMO] Deskripsi produk.', null, '[DEMO] Harga', '/demo/umkm.svg', 'published', now(), true, g
from public.umkm u cross join generate_series(1,2) g where u.is_demo;

insert into public.culinary_places (name, slug, kind, description, image_url, address, latitude, longitude, price_range, opening_hours, status, published_at, is_demo, sort_order) values
 ('Kuliner Demo — Makanan Khas','kuliner-demo-makanan-khas','makanan_khas','[DEMO] Contoh deskripsi makanan khas. Ganti dengan data asli.','/demo/kuliner.svg','[DEMO] Alamat',-6.9350,107.7380,'[DEMO] Kisaran harga','[DEMO] Jam buka','published',now(),true,1),
 ('Kuliner Demo — Warung Desa','kuliner-demo-warung-desa','tempat_kuliner','[DEMO] Contoh deskripsi tempat kuliner.','/demo/kuliner.svg','[DEMO] Alamat',-6.9300,107.7340,'[DEMO] Kisaran harga','[DEMO] Jam buka','published',now(),true,2),
 ('Kuliner Demo — Minuman Khas','kuliner-demo-minuman-khas','minuman_khas','[DEMO] Contoh deskripsi minuman khas.','/demo/kebun.svg','[DEMO] Alamat',null,null,'[DEMO] Kisaran harga',null,'published',now(),true,3);

insert into public.homestays (name, slug, description, cover_image_url, cover_image_alt, facilities, capacity, price_per_night, price_note, address, latitude, longitude, owner_name, status, published_at, is_demo, sort_order) values
 ('Homestay Demo — Rumah Warga A','homestay-demo-rumah-warga-a','[DEMO] Deskripsi homestay.','/demo/homestay.svg','Gambar demo',array['Kamar mandi dalam','Sarapan','Wi-Fi'],4,null,'[DEMO] Harga per malam','[DEMO] Alamat',-6.9335,107.7365,'[DEMO] Pemilik','published',now(),true,1),
 ('Homestay Demo — Rumah Warga B','homestay-demo-rumah-warga-b','[DEMO] Deskripsi homestay.','/demo/homestay.svg','Gambar demo',array['Kamar mandi luar','Sarapan'],6,null,'[DEMO] Harga per malam','[DEMO] Alamat',-6.9385,107.7335,'[DEMO] Pemilik','published',now(),true,2);

insert into public.public_facilities (name, slug, kind, description, latitude, longitude, status, published_at, is_demo) values
 ('Fasilitas Demo — Pusat Informasi','fasilitas-demo-pusat-informasi','pusat_informasi','[DEMO] Titik contoh.',-6.9340,107.7330,'published',now(),true),
 ('Fasilitas Demo — Area Parkir','fasilitas-demo-area-parkir','parkir','[DEMO] Titik contoh.',-6.9325,107.7320,'published',now(),true);

insert into public.articles (title, slug, excerpt, content, cover_image_url, cover_image_alt, category_id, author_name, is_featured, status, published_at, is_demo)
select v.t, v.s, v.ex, '<p>[DEMO] Isi artikel contoh. Ganti dengan berita asli dari dashboard.</p><h2>Subjudul contoh</h2><p>Paragraf lanjutan.</p>', v.img, 'Gambar demo', c.id, 'Tim Pengelola (demo)', v.f, 'published', now() - (v.d || ' days')::interval, true
from (values
 ('Berita Demo — Kegiatan Desa Wisata','berita-demo-kegiatan-desa-wisata','Contoh ringkasan berita kegiatan desa wisata.','/demo/berita.svg','berita-desa',true,1),
 ('Berita Demo — Cerita dari Pengunjung','berita-demo-cerita-pengunjung','Contoh cerita pengalaman wisata.','/demo/sungai.svg','cerita-wisata',false,3),
 ('Berita Demo — Pengumuman Pengelola','berita-demo-pengumuman-pengelola','Contoh pengumuman dari pengelola.','/demo/bukit-pagi.svg','pengumuman',false,5)
) as v(t,s,ex,img,cat,f,d) join public.categories c on c.type='article' and c.slug=v.cat;

insert into public.article_tags (article_id, tag_id)
select a.id, t.id from public.articles a, public.tags t where a.is_demo and t.slug in ('wisata','budaya');

insert into public.galleries (title, slug, description, cover_image_url, category_id, is_featured, status, published_at, is_demo)
select 'Galeri Demo — Suasana Desa', 'galeri-demo-suasana-desa', '[DEMO] Contoh album foto.', '/demo/hero-sawah.svg', c.id, true, 'published', now(), true
from public.categories c where c.type='gallery' and c.slug='alam-lanskap';

insert into public.gallery_items (gallery_id, kind, media_url, thumbnail_url, caption, alt_text, sort_order)
select g.id, 'photo', i.url, i.url, 'Gambar demo', 'Gambar demo', i.o from public.galleries g
cross join (values ('/demo/hero-sawah.svg',1),('/demo/bukit-pagi.svg',2),('/demo/sungai.svg',3),('/demo/kebun.svg',4),('/demo/budaya.svg',5),('/demo/kuliner.svg',6),('/demo/homestay.svg',7),('/demo/edukasi.svg',8)) as i(url,o)
where g.is_demo;

insert into public.testimonials (name, origin, quote, rating, status, published_at, is_demo, sort_order) values
 ('Pengunjung Demo 1','[DEMO] Asal kota','[DEMO] Contoh kutipan testimoni. Ganti dengan testimoni asli pengunjung.',5,'published',now(),true,1),
 ('Pengunjung Demo 2','[DEMO] Asal kota','[DEMO] Contoh kutipan testimoni. Ganti dengan testimoni asli pengunjung.',5,'published',now(),true,2),
 ('Pengunjung Demo 3','[DEMO] Asal kota','[DEMO] Contoh kutipan testimoni. Ganti dengan testimoni asli pengunjung.',4,'published',now(),true,3);

insert into public.events (title, slug, description, image_url, location, starts_at, status, published_at, is_demo)
values ('Agenda Demo — Kegiatan Contoh', 'agenda-demo-kegiatan-contoh', '[DEMO] Contoh agenda kegiatan.', '/demo/budaya.svg', '[DEMO] Lokasi', now() + interval '30 days', 'published', now(), true);

insert into public.organizational_structures (name, position, bio, sort_order, status, published_at, is_demo) values
 ('[Nama Ketua]','Ketua Pengelola','[ISI DARI DASHBOARD]',1,'published',now(),true),
 ('[Nama Sekretaris]','Sekretaris','[ISI DARI DASHBOARD]',2,'published',now(),true),
 ('[Nama Bendahara]','Bendahara','[ISI DARI DASHBOARD]',3,'published',now(),true);
