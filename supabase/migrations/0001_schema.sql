-- =============================================================================
-- 0001_schema.sql — Skema inti Desa Wisata Cibiru Wetan
-- Portabel: berjalan di PostgreSQL 14+ biasa maupun Supabase.
-- Tidak ada referensi ke skema "auth" di berkas ini (lihat 0003 untuk Supabase).
-- =============================================================================

do $$ begin
  create extension if not exists pg_trgm;
exception when others then
  raise notice 'pg_trgm tidak tersedia, indeks pencarian trigram dilewati';
end $$;

-- ---------------------------------------------------------------------------
-- Fungsi bantu
-- ---------------------------------------------------------------------------

-- ID pengguna saat ini. Membaca klaim JWT yang di-set PostgREST/Supabase.
-- Pada PostgreSQL mandiri, aplikasi cukup menjalankan:
--   select set_config('request.jwt.claim.sub', '<uuid>', true);
create or replace function public.current_user_id() returns uuid
language sql stable as $$
  select nullif(
    coalesce(
      nullif(current_setting('request.jwt.claim.sub', true), ''),
      nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
    ), '')::uuid
$$;

create or replace function public.slugify(input text) returns text
language sql immutable as $$
  select trim(both '-' from regexp_replace(lower(coalesce(input, '')), '[^a-z0-9]+', '-', 'g'))
$$;

-- ---------------------------------------------------------------------------
-- Pengguna, role, permission
-- ---------------------------------------------------------------------------

create table public.roles (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[a-z_]+$'),
  name text not null,
  description text,
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.permissions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,                 -- contoh: destinations.update
  module text not null,
  action text not null check (action in ('read','create','update','delete','publish')),
  description text,
  created_at timestamptz not null default now(),
  unique (module, action)
);

create table public.role_permissions (
  id uuid primary key default gen_random_uuid(),
  role_id uuid not null references public.roles(id) on delete cascade,
  permission_id uuid not null references public.permissions(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (role_id, permission_id)
);
create index on public.role_permissions (permission_id);

-- profiles.id = id pengguna di sistem autentikasi (auth.users pada Supabase).
-- Foreign key ke auth.users ditambahkan di 0003_supabase_integration.sql.
create table public.profiles (
  id uuid primary key,
  email text,
  full_name text,
  avatar_url text,
  role_id uuid references public.roles(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.profiles (role_id);

-- ---------------------------------------------------------------------------
-- Taksonomi
-- ---------------------------------------------------------------------------

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('destination','experience','article','umkm','culinary','gallery','homestay','event')),
  name text not null,
  slug text not null,
  description text,
  icon text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  unique (type, slug)
);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null
);

-- ---------------------------------------------------------------------------
-- Media
-- ---------------------------------------------------------------------------

create table public.media (
  id uuid primary key default gen_random_uuid(),
  bucket text not null default 'media',
  path text not null,
  url text not null,
  filename text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes >= 0),
  width int,
  height int,
  alt_text text,
  folder text not null default 'umum',
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  unique (bucket, path)
);
create index on public.media (created_at desc);

-- ---------------------------------------------------------------------------
-- Konten utama. Semua tabel konten memakai kolom standar:
--   status, published_at (untuk penjadwalan), is_demo, deleted_at (soft delete),
--   created_by/updated_by.
-- ---------------------------------------------------------------------------

create table public.articles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null,
  excerpt text,
  content text,
  cover_image_url text,
  cover_image_alt text,
  category_id uuid references public.categories(id) on delete set null,
  author_id uuid references public.profiles(id) on delete set null,
  author_name text,
  is_featured boolean not null default false,
  seo_title text,
  seo_description text,
  og_image_url text,
  status text not null default 'draft' check (status in ('draft','review','published','archived')),
  published_at timestamptz,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null
);

create table public.article_tags (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references public.articles(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  unique (article_id, tag_id)
);
create index on public.article_tags (tag_id);

create table public.destinations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null,
  short_description text,
  description text,
  cover_image_url text,
  cover_image_alt text,
  category_id uuid references public.categories(id) on delete set null,
  address text,
  latitude numeric(9,6) check (latitude between -90 and 90),
  longitude numeric(9,6) check (longitude between -180 and 180),
  google_maps_url text,
  opening_hours text,
  ticket_price text,
  facilities text[] not null default '{}',
  activities text[] not null default '{}',
  contact_name text,
  contact_phone text,
  accessibility text,
  is_featured boolean not null default false,
  sort_order int not null default 0,
  seo_title text,
  seo_description text,
  og_image_url text,
  status text not null default 'draft' check (status in ('draft','review','published','archived')),
  published_at timestamptz,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null
);

create table public.destination_images (
  id uuid primary key default gen_random_uuid(),
  destination_id uuid not null references public.destinations(id) on delete cascade,
  image_url text not null,
  alt_text text,
  caption text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.destination_images (destination_id, sort_order);

create table public.tourism_experiences (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null,
  short_description text,
  description text,
  cover_image_url text,
  cover_image_alt text,
  category_id uuid references public.categories(id) on delete set null,
  destination_id uuid references public.destinations(id) on delete set null,
  duration text,
  price_info text,
  location_name text,
  is_featured boolean not null default false,
  sort_order int not null default 0,
  seo_title text,
  seo_description text,
  og_image_url text,
  status text not null default 'draft' check (status in ('draft','review','published','archived')),
  published_at timestamptz,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null
);

create table public.tourism_packages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null,
  short_description text,
  description text,
  cover_image_url text,
  cover_image_alt text,
  price numeric(12,0) check (price >= 0),
  price_note text,
  duration text,
  min_participants int check (min_participants > 0),
  max_participants int check (max_participants is null or max_participants >= coalesce(min_participants, 1)),
  facilities text[] not null default '{}',
  exclusions text[] not null default '{}',
  booking_info text,
  whatsapp_number text,
  is_featured boolean not null default false,
  sort_order int not null default 0,
  seo_title text,
  seo_description text,
  og_image_url text,
  status text not null default 'draft' check (status in ('draft','review','published','archived')),
  published_at timestamptz,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null
);

create table public.package_itineraries (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.tourism_packages(id) on delete cascade,
  day_number int not null default 1 check (day_number > 0),
  start_time text,
  title text not null,
  description text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.package_itineraries (package_id, day_number, sort_order);

create table public.umkm (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null,
  logo_url text,
  cover_image_url text,
  category_id uuid references public.categories(id) on delete set null,
  description text,
  owner_name text,
  address text,
  latitude numeric(9,6) check (latitude between -90 and 90),
  longitude numeric(9,6) check (longitude between -180 and 180),
  whatsapp text,
  instagram text,
  facebook text,
  tiktok text,
  website text,
  is_featured boolean not null default false,
  sort_order int not null default 0,
  seo_title text,
  seo_description text,
  og_image_url text,
  status text not null default 'draft' check (status in ('draft','review','published','archived')),
  published_at timestamptz,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null
);

create table public.umkm_products (
  id uuid primary key default gen_random_uuid(),
  umkm_id uuid not null references public.umkm(id) on delete cascade,
  name text not null,
  slug text not null,
  description text,
  price numeric(12,0) check (price >= 0),
  price_note text,
  image_url text,
  is_featured boolean not null default false,
  sort_order int not null default 0,
  status text not null default 'draft' check (status in ('draft','review','published','archived')),
  published_at timestamptz,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null
);
create index on public.umkm_products (umkm_id);

create table public.culinary_places (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null,
  kind text not null default 'tempat_kuliner' check (kind in ('makanan_khas','minuman_khas','tempat_kuliner')),
  description text,
  image_url text,
  category_id uuid references public.categories(id) on delete set null,
  address text,
  latitude numeric(9,6) check (latitude between -90 and 90),
  longitude numeric(9,6) check (longitude between -180 and 180),
  price_range text,
  opening_hours text,
  contact_phone text,
  is_featured boolean not null default false,
  sort_order int not null default 0,
  status text not null default 'draft' check (status in ('draft','review','published','archived')),
  published_at timestamptz,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null
);

create table public.homestays (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null,
  description text,
  cover_image_url text,
  cover_image_alt text,
  facilities text[] not null default '{}',
  capacity int check (capacity > 0),
  price_per_night numeric(12,0) check (price_per_night >= 0),
  price_note text,
  address text,
  latitude numeric(9,6) check (latitude between -90 and 90),
  longitude numeric(9,6) check (longitude between -180 and 180),
  owner_name text,
  owner_phone text,
  is_featured boolean not null default false,
  sort_order int not null default 0,
  status text not null default 'draft' check (status in ('draft','review','published','archived')),
  published_at timestamptz,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null
);

create table public.public_facilities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null,
  kind text not null default 'lainnya' check (kind in ('masjid','toilet','parkir','puskesmas','balai_desa','pusat_informasi','lainnya')),
  description text,
  address text,
  latitude numeric(9,6) not null check (latitude between -90 and 90),
  longitude numeric(9,6) not null check (longitude between -180 and 180),
  sort_order int not null default 0,
  status text not null default 'draft' check (status in ('draft','review','published','archived')),
  published_at timestamptz,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null
);

create table public.galleries (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null,
  description text,
  cover_image_url text,
  category_id uuid references public.categories(id) on delete set null,
  is_featured boolean not null default false,
  sort_order int not null default 0,
  status text not null default 'draft' check (status in ('draft','review','published','archived')),
  published_at timestamptz,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null
);

create table public.gallery_items (
  id uuid primary key default gen_random_uuid(),
  gallery_id uuid not null references public.galleries(id) on delete cascade,
  kind text not null default 'photo' check (kind in ('photo','video')),
  media_url text not null,            -- foto: URL gambar; video: URL YouTube/Vimeo/berkas
  thumbnail_url text,
  caption text,
  alt_text text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.gallery_items (gallery_id, sort_order);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null,
  description text,
  image_url text,
  category_id uuid references public.categories(id) on delete set null,
  location text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  is_featured boolean not null default false,
  status text not null default 'draft' check (status in ('draft','review','published','archived')),
  published_at timestamptz,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  check (ends_at is null or ends_at >= starts_at)
);

create table public.testimonials (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  origin text,
  quote text not null,
  rating int check (rating between 1 and 5),
  avatar_url text,
  is_featured boolean not null default false,
  sort_order int not null default 0,
  status text not null default 'draft' check (status in ('draft','review','published','archived')),
  published_at timestamptz,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null
);

-- ---------------------------------------------------------------------------
-- Profil desa
-- ---------------------------------------------------------------------------

create table public.village_profiles (
  id uuid primary key default gen_random_uuid(),
  section_key text not null check (section_key in ('sejarah','profil_singkat','visi_misi','geografis','demografi','potensi')),
  title text not null,
  content text,
  image_url text,
  sort_order int not null default 0,
  status text not null default 'draft' check (status in ('draft','review','published','archived')),
  published_at timestamptz,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null
);
create unique index village_profiles_key_uq on public.village_profiles (section_key) where deleted_at is null;

create table public.organizational_structures (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  position text not null,
  photo_url text,
  bio text,
  parent_id uuid references public.organizational_structures(id) on delete set null,
  sort_order int not null default 0,
  status text not null default 'draft' check (status in ('draft','review','published','archived')),
  published_at timestamptz,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  check (parent_id is null or parent_id <> id)
);

-- ---------------------------------------------------------------------------
-- Halaman, homepage builder, navigasi
-- ---------------------------------------------------------------------------

create table public.pages (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null,
  template text not null default 'default' check (template in ('default','home')),
  content text,
  seo_title text,
  seo_description text,
  og_image_url text,
  status text not null default 'draft' check (status in ('draft','review','published','archived')),
  published_at timestamptz,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null
);

-- Section-based CMS: satu baris per section pada sebuah halaman.
create table public.page_sections (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.pages(id) on delete cascade,
  section_key text not null check (section_key ~ '^[a-z_]+$'),
  sort_order int not null default 0,
  is_visible boolean not null default true,
  eyebrow text,
  title text,
  subtitle text,
  description text,
  image_url text,
  image_alt text,
  cta_label text,
  cta_url text,
  secondary_cta_label text,
  secondary_cta_url text,
  item_limit int check (item_limit between 1 and 24),
  featured_ids uuid[] not null default '{}',
  settings jsonb not null default '{}'::jsonb,   -- hanya untuk opsi kecil spesifik section
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  unique (page_id, section_key)
);
create index on public.page_sections (page_id, sort_order);

create table public.navigation_menus (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[a-z_]+$'),
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.navigation_items (
  id uuid primary key default gen_random_uuid(),
  menu_id uuid not null references public.navigation_menus(id) on delete cascade,
  parent_id uuid references public.navigation_items(id) on delete cascade,
  label text not null,
  url text not null,
  sort_order int not null default 0,
  is_visible boolean not null default true,
  is_cta boolean not null default false,
  open_in_new_tab boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  check (parent_id is null or parent_id <> id)
);
create index on public.navigation_items (menu_id, sort_order);

-- ---------------------------------------------------------------------------
-- Pesan, pengaturan, log
-- ---------------------------------------------------------------------------

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  email text check (email is null or char_length(email) <= 200),
  phone text check (phone is null or char_length(phone) <= 40),
  subject text check (subject is null or char_length(subject) <= 200),
  message text not null check (char_length(message) between 5 and 4000),
  kind text not null default 'kontak' check (kind in ('kontak','inquiry_paket')),
  reference_label text,                          -- mis. nama paket yang ditanyakan
  status text not null default 'new' check (status in ('new','read','archived')),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);
create index on public.contact_messages (status, created_at desc);

create table public.website_settings (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  group_name text not null default 'umum',
  label text,
  value jsonb not null default 'null'::jsonb,
  is_public boolean not null default true,       -- hanya is_public yang boleh dibaca pengunjung
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  user_email text,
  action text not null,                          -- insert | update | delete | soft_delete | restore
  table_name text not null,
  record_id uuid,
  summary text,
  created_at timestamptz not null default now()
);
create index on public.activity_logs (created_at desc);
create index on public.activity_logs (table_name, record_id);

-- ---------------------------------------------------------------------------
-- Slug unik (hanya untuk baris yang belum dihapus) + slug otomatis
-- ---------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['articles','destinations','tourism_experiences','tourism_packages',
    'umkm','umkm_products','culinary_places','homestays','public_facilities','galleries','events','pages']
  loop
    execute format('create unique index %I on public.%I (slug) where deleted_at is null', t || '_slug_uq', t);
    execute format('create index %I on public.%I (status, published_at desc) where deleted_at is null', t || '_pub_idx', t);
  end loop;
end $$;

-- umkm_products: slug cukup unik per UMKM
drop index public.umkm_products_slug_uq;
create unique index umkm_products_slug_uq on public.umkm_products (umkm_id, slug) where deleted_at is null;

-- Indeks pelengkap
create index on public.articles (category_id);
create index on public.articles (is_featured) where is_featured;
create index on public.destinations (category_id);
create index on public.destinations (is_featured) where is_featured;
create index on public.tourism_experiences (category_id);
create index on public.umkm (category_id);
create index on public.events (starts_at);

do $$ begin
  create index articles_title_trgm on public.articles using gin (title gin_trgm_ops);
  create index destinations_name_trgm on public.destinations using gin (name gin_trgm_ops);
exception when others then
  raise notice 'indeks trigram dilewati';
end $$;

create or replace function public.tg_auto_slug() returns trigger
language plpgsql as $$
declare base text;
begin
  if tg_table_name in ('articles','events','galleries','pages','tourism_experiences') then
    base := new.title;
  else
    base := new.name;
  end if;
  if new.slug is null or new.slug = '' then
    new.slug := public.slugify(base);
  else
    new.slug := public.slugify(new.slug);
  end if;
  if new.slug = '' then new.slug := 'item-' || substr(new.id::text, 1, 8); end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Trigger: slug, kolom audit, updated_at
-- ---------------------------------------------------------------------------

create or replace function public.tg_audit_columns() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(new.created_by, public.current_user_id());
    new.updated_by := coalesce(public.current_user_id(), new.created_by);
    new.created_at := coalesce(new.created_at, now());
  else
    new.created_by := old.created_by;      -- tidak boleh diubah
    new.created_at := old.created_at;
    new.updated_by := coalesce(public.current_user_id(), new.updated_by);
  end if;
  new.updated_at := now();
  return new;
end $$;

create or replace function public.tg_touch_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

do $$
declare t text;
begin
  foreach t in array array['articles','destinations','tourism_experiences','tourism_packages','umkm',
    'culinary_places','homestays','public_facilities','galleries','events','pages'] loop
    execute format('create trigger tg_slug before insert or update on public.%I for each row execute function public.tg_auto_slug()', t);
  end loop;
  -- tabel yang kolom namanya "name"/"title" sesuai tg_auto_slug; umkm_products memakai name
  create trigger tg_slug before insert or update on public.umkm_products
    for each row execute function public.tg_auto_slug();

  -- kolom audit untuk semua tabel yang memiliki created_by + updated_by
  for t in
    select c1.table_name from information_schema.columns c1
    join information_schema.columns c2 on c2.table_schema = c1.table_schema and c2.table_name = c1.table_name and c2.column_name = 'updated_by'
    where c1.table_schema = 'public' and c1.column_name = 'created_by'
  loop
    execute format('create trigger tg_audit before insert or update on public.%I for each row execute function public.tg_audit_columns()', t);
  end loop;

  -- updated_at untuk tabel lain
  foreach t in array array['roles','profiles','contact_messages','website_settings','navigation_menus'] loop
    if to_regclass('public.' || t) is not null then
      execute format('create trigger tg_touch before update on public.%I for each row execute function public.tg_touch_updated_at()', t);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- View peta: gabungan seluruh titik lokasi yang sudah terbit
-- security_invoker => RLS tabel dasar tetap berlaku untuk pemanggil.
-- ---------------------------------------------------------------------------

create or replace view public.map_points with (security_invoker = true) as
  select id, 'destinasi'::text as kind, name, slug, short_description as description, cover_image_url as image_url, address, latitude, longitude
    from public.destinations where status = 'published' and deleted_at is null and latitude is not null and longitude is not null
      and (published_at is null or published_at <= now())
  union all
  select id, 'umkm', name, slug, description, coalesce(cover_image_url, logo_url), address, latitude, longitude
    from public.umkm where status = 'published' and deleted_at is null and latitude is not null and longitude is not null
      and (published_at is null or published_at <= now())
  union all
  select id, 'kuliner', name, slug, description, image_url, address, latitude, longitude
    from public.culinary_places where status = 'published' and deleted_at is null and latitude is not null and longitude is not null
      and (published_at is null or published_at <= now())
  union all
  select id, 'homestay', name, slug, description, cover_image_url, address, latitude, longitude
    from public.homestays where status = 'published' and deleted_at is null and latitude is not null and longitude is not null
      and (published_at is null or published_at <= now())
  union all
  select id, 'fasilitas', name, slug, description, null, address, latitude, longitude
    from public.public_facilities where status = 'published' and deleted_at is null
      and (published_at is null or published_at <= now());
