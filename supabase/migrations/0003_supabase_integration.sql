-- =============================================================================
-- 0003_supabase_integration.sql — KHUSUS SUPABASE
-- Bagian yang bergantung pada skema auth & storage Supabase. Saat pindah ke
-- PostgreSQL mandiri, lewati berkas ini dan sediakan padanannya (lihat docs/MIGRASI-VPS.md).
-- =============================================================================

alter table public.profiles
  add constraint profiles_id_fkey foreign key (id) references auth.users(id) on delete cascade;

-- Profil otomatis untuk setiap pengguna baru; role bawaan = contributor.
-- Akun pertama dijadikan Super Admin secara manual (lihat README).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, role_id)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
          (select id from public.roles where key = coalesce(new.raw_user_meta_data->>'role', 'contributor') limit 1))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Storage: bucket publik "media". Baca publik; tulis mengikuti permission media.*
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880, array['image/jpeg','image/png','image/webp','image/avif','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/avif','image/gif'];

create policy "media_objects_public_read" on storage.objects for select using (bucket_id = 'media');
create policy "media_objects_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.has_permission('media.create'));
create policy "media_objects_update" on storage.objects for update to authenticated
  using (bucket_id = 'media' and public.has_permission('media.update'));
create policy "media_objects_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.has_permission('media.delete'));
