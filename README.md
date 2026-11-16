# Desa Wisata Cibiru Wetan — Website & CMS

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (PostgreSQL, Auth, Storage, RLS) · Tiptap · Leaflet.

- **Website publik** (`/`): beranda dinamis (section-based), profil desa, destinasi, pengalaman, paket wisata, UMKM, kuliner, homestay, berita, galeri, peta, agenda, kontak.
- **Dashboard admin** (`/admin`): CRUD semua modul, Homepage Builder, media, pesan, pengaturan, pengguna & permission, activity log.
- Semua konten publik berasal dari database dan dikelola dari dashboard.

## Setup lokal
```bash
npm install
cp .env.example .env.local   # isi kunci Supabase
npm run dev
```

## Setup database (Supabase)
Jalankan berurutan di SQL Editor (atau `psql`):
1. `supabase/migrations/0001_schema.sql` — tabel, indeks, trigger, view peta (portabel)
2. `supabase/migrations/0002_rbac_rls.sql` — role, permission, RLS, activity log (portabel)
3. `supabase/migrations/0003_supabase_integration.sql` — FK ke `auth.users`, bucket storage & policy (khusus Supabase)
4. `supabase/seed/001_base.sql` — kategori, section homepage, navigasi, pengaturan (aman untuk produksi)
5. `supabase/seed/002_demo_content.sql` — konten DEMO opsional (`is_demo = true`, tampil berlabel "Konten demo")

**Membuat Super Admin pertama:** Authentication → Users → *Add user* (email + sandi), lalu:
```sql
update public.profiles set role_id = (select id from public.roles where key = 'super_admin')
where email = 'email-anda@contoh.id';
```
Pengguna berikutnya dibuat dari Dashboard → Pengguna & Role (memakai `SUPABASE_SERVICE_ROLE_KEY` di server).

**Uji RLS** (database kosong, stub `auth` bila bukan Supabase): `psql "$DATABASE_URL" -f supabase/tests/rls_test.sql`.

## Impor konten dari situs WordPress lama
`scripts/import-wordpress.mjs` mengambil artikel, paket tour (+ ulasan → testimoni), event, halaman Tentang, dan kontak dari desawisata-cibiruwetan.com. Gambar diunggah ulang ke Supabase Storage (folder `impor-wp`). Aman dijalankan ulang (dicocokkan lewat slug).
```bash
node --env-file=.env.local scripts/import-wordpress.mjs --dry-run       # cek dulu, tanpa menulis
node --env-file=.env.local scripts/import-wordpress.mjs --replace-demo  # impor + hapus konten demo yang tergantikan
```

## Kalkulator estimasi biaya
Halaman `/estimasi-biaya` punya tiga kalkulator: Paket Wisata Edukasi, Live In Homestay, dan Live In Guesthouse. Tarifnya disalin dari situs lama. Pengunjung mengisi jumlah peserta, memilih paket dan tambahan, melihat estimasi per orang beserta totalnya, lalu mengirim rinciannya ke WhatsApp pengelola. Tidak ada pembayaran daring.
- Tarif diubah dari **Dashboard → Estimasi Biaya** (butuh izin `settings`). Datanya tersimpan sebagai jsonb di `website_settings.cost_calculators`.
- Selama nilainya masih `null`, situs memakai tarif bawaan dari `src/features/estimator/schema.ts`.
- Migrasi `0004_cost_calculators.sql` membuat baris pengaturan itu dan menambahkan tautan "Estimasi Biaya" di footer.
- Tab tertentu bisa dibuka langsung lewat tautan, misalnya `/estimasi-biaya#live-in-homestay`.

## Keamanan
- Otorisasi ditegakkan di **database (RLS + `has_permission()`)** dan di server (`requirePermission`/`assertPermission`); menu hanya kenyamanan UI.
- Contributor hanya bisa draft/review; publish & soft-delete butuh izin `.publish` / `.delete`. Eskalasi role diblokir trigger.
- `SUPABASE_SERVICE_ROLE_KEY` hanya dipakai di `src/lib/supabase/admin.ts` (`server-only`), tanpa awalan `NEXT_PUBLIC_`.
- HTML rich text disanitasi saat simpan dan saat render; unggahan divalidasi dari magic bytes, maks 4 MB.
- Form kontak: honeypot + RLS insert-only. Tambahkan rate limit (Vercel WAF/Upstash) untuk produksi.

## Deploy ke Vercel
1. Import repo, set env dari `.env.example` (Production): `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
2. Supabase → Auth → URL Configuration: isi Site URL.
3. Deploy. Perubahan konten memicu `revalidatePath`; halaman publik juga ISR 60 detik.

## Pindah ke VPS / PostgreSQL mandiri
Lihat [docs/MIGRASI-VPS.md](docs/MIGRASI-VPS.md).

## Konten demo & fakta
Tidak ada fakta desa yang dikarang. Teks bertanda `[ISI …]` / `[DEMO]` adalah placeholder; gambar di `public/demo/*.svg` adalah ilustrasi demo (`node scripts/generate-demo-images.mjs`). Koordinat peta bawaan adalah **perkiraan** — sesuaikan di Pengaturan Website.

## Struktur
`src/app/(public)` situs · `src/app/admin` dashboard · `src/features/cms` mesin CRUD berbasis konfigurasi (`modules.ts`) · `src/lib/{supabase,auth,permissions,validations,data,storage,seo}` · `supabase/` migrasi, seed, uji.
Menambah modul CMS baru = satu entri di `features/cms/modules.ts` + tabel/RLS.
