-- Mitra & kerja sama: logo instansi/lembaga yang tampil sebagai slider di beranda
-- (seperti di situs lama). Dikelola dari Dashboard → Mitra & Kerja Sama.
-- Aman dijalankan ulang.

create table if not exists public.partners (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  logo_url text not null,
  url text,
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
create index if not exists partners_public_idx on public.partners (status, sort_order) where deleted_at is null;

-- kolom audit + activity log
drop trigger if exists tg_audit on public.partners;
create trigger tg_audit before insert or update on public.partners for each row execute function public.tg_audit_columns();
drop trigger if exists tg_log on public.partners;
create trigger tg_log after insert or update or delete on public.partners for each row execute function public.tg_activity_log();

-- izin modul
insert into public.permissions (code, module, action, description)
select 'partners.' || a.action, 'partners', a.action, 'Mitra & Kerja Sama — ' || a.action
from (values ('read'),('create'),('update'),('delete'),('publish')) as a(action)
on conflict (code) do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r join public.permissions p on p.module = 'partners'
where (r.key = 'administrator')
   or (r.key = 'editor' and p.action in ('read','create','update','publish'))
   or (r.key = 'contributor' and p.action in ('read','create'))
on conflict do nothing;

-- RLS: sama dengan tabel konten ber-status lain (0002)
alter table public.partners enable row level security;
drop policy if exists partners_public_read on public.partners;
create policy partners_public_read on public.partners for select using (
  status = 'published' and deleted_at is null and (published_at is null or published_at <= now()));
drop policy if exists partners_staff_read on public.partners;
create policy partners_staff_read on public.partners for select using (public.has_permission('partners.read'));
drop policy if exists partners_insert on public.partners;
create policy partners_insert on public.partners for insert with check (
  public.has_permission('partners.create')
  and (status in ('draft','review') or public.has_permission('partners.publish'))
  and deleted_at is null);
drop policy if exists partners_update on public.partners;
create policy partners_update on public.partners for update using (
  public.has_permission('partners.update')
  or (created_by = public.current_user_id() and status in ('draft','review') and public.has_permission('partners.create'))
) with check (
  (public.has_permission('partners.update') or (created_by = public.current_user_id() and public.has_permission('partners.create')))
  and (status in ('draft','review') or public.has_permission('partners.publish'))
  and (deleted_at is null or public.has_permission('partners.delete')));
drop policy if exists partners_delete on public.partners;
create policy partners_delete on public.partners for delete using (public.has_permission('partners.delete'));

grant select on public.partners to anon;
grant select, insert, update, delete on public.partners to authenticated;

-- section slider di beranda, setelah Testimoni
insert into public.page_sections (page_id, section_key, sort_order, is_visible, eyebrow, title, description)
select p.id, 'partners',
       coalesce((select s.sort_order + 5 from public.page_sections s where s.page_id = p.id and s.section_key = 'testimonials'), 125),
       true, 'Mitra', 'Mitra & Kerja Sama', null
from public.pages p
where p.slug = 'beranda'
on conflict (page_id, section_key) do nothing;
