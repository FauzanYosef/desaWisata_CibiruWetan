-- =============================================================================
-- 0002_rbac_rls.sql — Role, permission per modul, RLS, dan activity log
-- Otorisasi ditegakkan di database; UI hanya menyembunyikan menu sebagai kenyamanan.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Seed role & permission
-- ---------------------------------------------------------------------------

insert into public.roles (key, name, description, is_system) values
  ('super_admin',   'Super Admin',   'Akses penuh ke seluruh sistem.', true),
  ('administrator', 'Administrator', 'Mengelola seluruh konten, media, dan data wisata.', true),
  ('editor',        'Editor',        'Membuat, mengedit, dan menerbitkan konten. Tidak dapat mengelola pengguna.', true),
  ('contributor',   'Contributor',   'Membuat draft dan mengirimkannya untuk direview.', true);

-- Modul → aksi yang berlaku
insert into public.permissions (code, module, action, description)
select m.module || '.' || a.action, m.module, a.action, m.label || ' — ' || a.action
from (values
  ('dashboard',       'Dashboard'),
  ('village_profile', 'Profil Desa'),
  ('destinations',    'Destinasi Wisata'),
  ('experiences',     'Pengalaman Wisata'),
  ('packages',        'Paket Wisata'),
  ('umkm',            'UMKM'),
  ('products',        'Produk Lokal'),
  ('culinary',        'Kuliner'),
  ('homestays',       'Homestay'),
  ('facilities',      'Fasilitas Umum'),
  ('articles',        'Berita & Artikel'),
  ('taxonomy',        'Kategori & Tag'),
  ('galleries',       'Galeri'),
  ('media',           'Galeri Media'),
  ('events',          'Agenda Kegiatan'),
  ('testimonials',    'Testimoni'),
  ('messages',        'Pesan Pengunjung'),
  ('pages',           'Halaman Website'),
  ('homepage',        'Homepage Builder'),
  ('navigation',      'Menu Navigasi'),
  ('settings',        'Pengaturan Website'),
  ('users',           'Pengguna & Role'),
  ('logs',            'Activity Logs')
) as m(module, label)
cross join (values ('read'),('create'),('update'),('delete'),('publish')) as a(action);

-- Administrator: semua kecuali manajemen pengguna & pengaturan tulis
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r, public.permissions p
where r.key = 'administrator' and p.module not in ('users')
  and not (p.module = 'settings' and p.action = 'delete')
  and not (p.module = 'logs' and p.action <> 'read');

-- Editor: baca/buat/ubah/terbitkan konten (tanpa hapus, tanpa pengguna/pengaturan)
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r, public.permissions p
where r.key = 'editor'
  and p.module in ('village_profile','destinations','experiences','packages','umkm','products','culinary',
                   'homestays','facilities','articles','galleries','events','testimonials','media','taxonomy','pages')
  and p.action in ('read','create','update','publish')
union all
select r.id, p.id from public.roles r, public.permissions p
where r.key = 'editor' and p.code in ('dashboard.read','messages.read','messages.update','settings.read');

-- Contributor: baca + buat draft
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r, public.permissions p
where r.key = 'contributor'
  and p.module in ('village_profile','destinations','experiences','packages','umkm','products','culinary',
                   'homestays','facilities','articles','galleries','events','testimonials','media','taxonomy')
  and p.action in ('read','create')
union all
select r.id, p.id from public.roles r, public.permissions p
where r.key = 'contributor' and p.code = 'dashboard.read';

-- ---------------------------------------------------------------------------
-- Fungsi otorisasi
-- ---------------------------------------------------------------------------

create or replace function public.has_permission(p_code text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.profiles pr
    join public.roles r on r.id = pr.role_id
    where pr.id = public.current_user_id()
      and pr.is_active
      and (
        r.key = 'super_admin'
        or exists (
          select 1 from public.role_permissions rp
          join public.permissions pe on pe.id = rp.permission_id
          where rp.role_id = r.id and pe.code = p_code
        )
      )
  )
$$;

create or replace function public.current_role_key() returns text
language sql stable security definer set search_path = public as $$
  select r.key from public.profiles pr join public.roles r on r.id = pr.role_id
  where pr.id = public.current_user_id() and pr.is_active
$$;

-- Daftar kode permission milik pengguna saat ini (untuk UI & route guard)
create or replace function public.my_permissions() returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct pe.code), '{}')
  from public.profiles pr
  join public.roles r on r.id = pr.role_id
  join public.permissions pe on (r.key = 'super_admin' or exists (
      select 1 from public.role_permissions rp where rp.role_id = r.id and rp.permission_id = pe.id))
  where pr.id = public.current_user_id() and pr.is_active
$$;

-- ---------------------------------------------------------------------------
-- Activity log (trigger generik, SECURITY DEFINER)
-- ---------------------------------------------------------------------------

create or replace function public.tg_activity_log() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  rec jsonb;
  old_rec jsonb;
  act text;
  label text;
  uemail text;
begin
  if tg_op = 'DELETE' then rec := to_jsonb(old); else rec := to_jsonb(new); end if;
  if tg_op = 'UPDATE' then old_rec := to_jsonb(old); end if;
  act := lower(tg_op);
  if tg_op = 'UPDATE' and rec ? 'deleted_at' then
    if old_rec->>'deleted_at' is null and rec->>'deleted_at' is not null then act := 'soft_delete';
    elsif old_rec->>'deleted_at' is not null and rec->>'deleted_at' is null then act := 'restore';
    end if;
  end if;
  label := coalesce(rec->>'title', rec->>'name', rec->>'label', rec->>'section_key', rec->>'key', rec->>'filename', rec->>'id');
  select email into uemail from public.profiles where id = public.current_user_id();
  insert into public.activity_logs (user_id, user_email, action, table_name, record_id, summary)
  values (public.current_user_id(), uemail, act, tg_table_name, (rec->>'id')::uuid, left(label, 200));
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['articles','destinations','tourism_experiences','tourism_packages','umkm','umkm_products',
    'culinary_places','homestays','public_facilities','galleries','events','testimonials','village_profiles',
    'organizational_structures','pages','page_sections','navigation_items','website_settings','media','profiles',
    'categories','tags'] loop
    execute format('create trigger tg_log after insert or update or delete on public.%I for each row execute function public.tg_activity_log()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- RLS: tabel konten ber-status (generik)
-- ---------------------------------------------------------------------------

do $$
declare
  r record;
  t text; m text;
begin
  for r in select * from (values
    ('articles','articles'), ('destinations','destinations'), ('tourism_experiences','experiences'),
    ('tourism_packages','packages'), ('umkm','umkm'), ('umkm_products','products'),
    ('culinary_places','culinary'), ('homestays','homestays'), ('public_facilities','facilities'),
    ('galleries','galleries'), ('events','events'), ('testimonials','testimonials'),
    ('village_profiles','village_profile'), ('organizational_structures','village_profile'), ('pages','pages')
  ) as v(tbl, module) loop
    t := r.tbl; m := r.module;
    execute format('alter table public.%I enable row level security', t);

    execute format($p$create policy %I on public.%I for select using (
        status = 'published' and deleted_at is null and (published_at is null or published_at <= now()))$p$,
      t || '_public_read', t);

    execute format($p$create policy %I on public.%I for select using (public.has_permission(%L))$p$,
      t || '_staff_read', t, m || '.read');

    execute format($p$create policy %I on public.%I for insert with check (
        public.has_permission(%L)
        and (status in ('draft','review') or public.has_permission(%L))
        and deleted_at is null)$p$,
      t || '_insert', t, m || '.create', m || '.publish');

    -- Pembuat boleh mengubah draft/review miliknya sendiri; peran dengan .update boleh mengubah semua.
    -- Status 'published'/'archived' dan soft delete memerlukan izin .publish / .delete.
    execute format($p$create policy %I on public.%I for update using (
        public.has_permission(%L)
        or (created_by = public.current_user_id() and status in ('draft','review') and public.has_permission(%L))
      ) with check (
        (public.has_permission(%L) or (created_by = public.current_user_id() and public.has_permission(%L)))
        and (status in ('draft','review') or public.has_permission(%L))
        and (deleted_at is null or public.has_permission(%L))
      )$p$,
      t || '_update', t, m || '.update', m || '.create', m || '.update', m || '.create', m || '.publish', m || '.delete');

    execute format($p$create policy %I on public.%I for delete using (public.has_permission(%L))$p$,
      t || '_delete', t, m || '.delete');
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- RLS: tabel anak (mengikuti status induk)
-- ---------------------------------------------------------------------------

do $$
declare r record;
begin
  for r in select * from (values
    ('destination_images','destinations','destination_id','destinations'),
    ('package_itineraries','tourism_packages','package_id','packages'),
    ('gallery_items','galleries','gallery_id','galleries'),
    ('article_tags','articles','article_id','articles')
  ) as v(child, parent, fk, module) loop
    execute format('alter table public.%I enable row level security', r.child);

    execute format($p$create policy %I on public.%I for select using (
        exists (select 1 from public.%I p where p.id = %I.%I and p.status = 'published'
                and p.deleted_at is null and (p.published_at is null or p.published_at <= now())))$p$,
      r.child || '_public_read', r.child, r.parent, r.child, r.fk);

    execute format($p$create policy %I on public.%I for select using (public.has_permission(%L))$p$,
      r.child || '_staff_read', r.child, r.module || '.read');

    -- tulis: pemegang .update, atau pembuat induk selama induk masih draft/review
    execute format($p$create policy %I on public.%I for all using (
        public.has_permission(%L)
        or (public.has_permission(%L) and exists (select 1 from public.%I p where p.id = %I.%I
              and p.created_by = public.current_user_id() and p.status in ('draft','review')))
      ) with check (
        public.has_permission(%L)
        or (public.has_permission(%L) and exists (select 1 from public.%I p where p.id = %I.%I
              and p.created_by = public.current_user_id() and p.status in ('draft','review')))
      )$p$,
      r.child || '_write', r.child,
      r.module || '.update', r.module || '.create', r.parent, r.child, r.fk,
      r.module || '.update', r.module || '.create', r.parent, r.child, r.fk);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- RLS: kategori & tag
-- ---------------------------------------------------------------------------

alter table public.categories enable row level security;
create policy categories_public_read on public.categories for select using (is_active);
create policy categories_staff_read  on public.categories for select using (public.has_permission('taxonomy.read'));
create policy categories_insert on public.categories for insert with check (public.has_permission('taxonomy.create'));
create policy categories_update on public.categories for update using (public.has_permission('taxonomy.update')) with check (public.has_permission('taxonomy.update'));
create policy categories_delete on public.categories for delete using (public.has_permission('taxonomy.delete'));

alter table public.tags enable row level security;
create policy tags_public_read on public.tags for select using (true);
create policy tags_insert on public.tags for insert with check (public.has_permission('taxonomy.create'));
create policy tags_update on public.tags for update using (public.has_permission('taxonomy.update')) with check (public.has_permission('taxonomy.update'));
create policy tags_delete on public.tags for delete using (public.has_permission('taxonomy.delete'));

-- ---------------------------------------------------------------------------
-- RLS: media
-- ---------------------------------------------------------------------------

alter table public.media enable row level security;
create policy media_public_read on public.media for select using (deleted_at is null);
create policy media_staff_read  on public.media for select using (public.has_permission('media.read'));
create policy media_insert on public.media for insert with check (public.has_permission('media.create'));
create policy media_update on public.media for update using (public.has_permission('media.update'))
  with check (public.has_permission('media.update') and (deleted_at is null or public.has_permission('media.delete')));
create policy media_delete on public.media for delete using (public.has_permission('media.delete'));

-- ---------------------------------------------------------------------------
-- RLS: homepage / halaman / navigasi
-- ---------------------------------------------------------------------------

alter table public.page_sections enable row level security;
create policy page_sections_public_read on public.page_sections for select using (
  is_visible and exists (select 1 from public.pages p where p.id = page_id and p.status = 'published' and p.deleted_at is null));
create policy page_sections_staff_read on public.page_sections for select using (public.has_permission('homepage.read'));
create policy page_sections_write on public.page_sections for all
  using (public.has_permission('homepage.update')) with check (public.has_permission('homepage.update'));

alter table public.navigation_menus enable row level security;
create policy nav_menus_public_read on public.navigation_menus for select using (true);
create policy nav_menus_write on public.navigation_menus for all
  using (public.has_permission('navigation.update')) with check (public.has_permission('navigation.update'));

alter table public.navigation_items enable row level security;
create policy nav_items_public_read on public.navigation_items for select using (is_visible);
create policy nav_items_staff_read on public.navigation_items for select using (public.has_permission('navigation.read'));
create policy nav_items_insert on public.navigation_items for insert with check (public.has_permission('navigation.create'));
create policy nav_items_update on public.navigation_items for update using (public.has_permission('navigation.update')) with check (public.has_permission('navigation.update'));
create policy nav_items_delete on public.navigation_items for delete using (public.has_permission('navigation.delete'));

-- ---------------------------------------------------------------------------
-- RLS: pesan pengunjung (publik hanya boleh MENGIRIM)
-- ---------------------------------------------------------------------------

alter table public.contact_messages enable row level security;
create policy messages_public_insert on public.contact_messages for insert
  with check (status = 'new' and deleted_at is null);
create policy messages_staff_read on public.contact_messages for select using (public.has_permission('messages.read'));
create policy messages_update on public.contact_messages for update using (public.has_permission('messages.update')) with check (public.has_permission('messages.update'));
create policy messages_delete on public.contact_messages for delete using (public.has_permission('messages.delete'));

-- ---------------------------------------------------------------------------
-- RLS: pengaturan website
-- ---------------------------------------------------------------------------

alter table public.website_settings enable row level security;
create policy settings_public_read on public.website_settings for select using (is_public);
create policy settings_staff_read  on public.website_settings for select using (public.has_permission('settings.read'));
create policy settings_insert on public.website_settings for insert with check (public.has_permission('settings.create'));
create policy settings_update on public.website_settings for update using (public.has_permission('settings.update')) with check (public.has_permission('settings.update'));
create policy settings_delete on public.website_settings for delete using (public.has_permission('settings.delete'));

-- ---------------------------------------------------------------------------
-- RLS: pengguna, role, permission, log
-- ---------------------------------------------------------------------------

alter table public.roles enable row level security;
create policy roles_read on public.roles for select using (public.has_permission('users.read') or public.has_permission('dashboard.read'));
create policy roles_write on public.roles for all using (public.has_permission('users.update')) with check (public.has_permission('users.update'));

alter table public.permissions enable row level security;
create policy permissions_read on public.permissions for select using (public.has_permission('users.read'));
create policy permissions_write on public.permissions for all using (public.has_permission('users.update')) with check (public.has_permission('users.update'));

alter table public.role_permissions enable row level security;
create policy role_permissions_read on public.role_permissions for select using (public.has_permission('users.read'));
create policy role_permissions_write on public.role_permissions for all using (public.has_permission('users.update')) with check (public.has_permission('users.update'));

alter table public.profiles enable row level security;
create policy profiles_self_read on public.profiles for select using (id = public.current_user_id());
create policy profiles_staff_read on public.profiles for select using (public.has_permission('users.read'));
create policy profiles_self_update on public.profiles for update using (id = public.current_user_id()) with check (id = public.current_user_id());
create policy profiles_admin_update on public.profiles for update using (public.has_permission('users.update')) with check (public.has_permission('users.update'));
create policy profiles_admin_delete on public.profiles for delete using (public.has_permission('users.delete'));

-- Pengguna biasa tidak boleh mengubah role / status aktif dirinya sendiri.
create or replace function public.tg_profiles_guard() returns trigger
language plpgsql as $$
begin
  if (new.role_id is distinct from old.role_id or new.is_active is distinct from old.is_active)
     and not public.has_permission('users.update') then
    -- izinkan pembaruan oleh service role / koneksi tanpa JWT (migrasi, SQL editor)
    if public.current_user_id() is not null then
      raise exception 'Tidak diizinkan mengubah role atau status akun' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger tg_profiles_guard before update on public.profiles for each row execute function public.tg_profiles_guard();

alter table public.activity_logs enable row level security;
create policy logs_read on public.activity_logs for select using (public.has_permission('logs.read'));
-- tidak ada policy insert/update/delete: hanya trigger SECURITY DEFINER yang menulis.

-- Hak akses dasar tabel untuk role aplikasi (Supabase membuat anon/authenticated otomatis)
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    grant usage on schema public to anon, authenticated;
    grant select on all tables in schema public to anon;
    grant insert on public.contact_messages to anon;
    grant select, insert, update, delete on all tables in schema public to authenticated;
    revoke all on public.activity_logs from anon, authenticated;
    grant select on public.activity_logs to authenticated;
    grant execute on all functions in schema public to anon, authenticated;
  end if;
end $$;
