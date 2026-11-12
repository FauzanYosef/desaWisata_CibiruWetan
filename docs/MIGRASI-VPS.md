# Migrasi ke VPS / PostgreSQL mandiri

Yang bergantung pada Supabase hanya tiga hal; masing-masing sudah diisolasi:

| Fungsi | Saat ini | Penggantinya di VPS |
|---|---|---|
| Database | Supabase Postgres | PostgreSQL 14+; jalankan migrasi 0001, 0002 + seed (portabel; `current_user_id()` membaca `request.jwt.claim.sub`) |
| Auth | Supabase Auth (`src/lib/supabase/*`, `src/lib/auth/session.ts`, `features/auth`, `features/users`) | Auth.js/Lucia/GoTrue self-hosted. Buat tabel `auth.users` setara atau hapus FK `profiles.id`; set `request.jwt.claim.sub` per transaksi agar RLS tetap bekerja |
| Storage | Supabase Storage (`src/lib/storage/index.ts`, antarmuka `StorageProvider`) | Implementasi S3/MinIO/disk + Nginx; ganti `supabaseStorage` |

Alternatif paling mudah: self-host stack Supabase (Docker) — aplikasi tidak perlu diubah, cukup ganti env.
Langkah: `pg_dump` dari Supabase → restore; salin objek storage; ubah env; `next build && next start` di belakang Nginx/Caddy (atau Docker, `output: 'standalone'`).
Akses data publik memakai PostgREST (via supabase-js); bila diganti, ubah `src/lib/data/public.ts` dan `src/features/cms/*` (satu-satunya tempat query).
