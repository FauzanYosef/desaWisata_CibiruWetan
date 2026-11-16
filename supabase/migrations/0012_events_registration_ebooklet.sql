-- Agenda: pendaftaran pengunjung, section beranda, menu; E-Booklet flipbook.
-- Aman dijalankan ulang.

-- ---------------------------------------------------------------------------
-- 1. Pendaftaran event
-- ---------------------------------------------------------------------------
alter table public.events add column if not exists registration_enabled boolean not null default false;
alter table public.events add column if not exists registration_quota int;
do $$ begin
  alter table public.events add constraint events_registration_quota_check check (registration_quota is null or registration_quota > 0);
exception when duplicate_object then null; end $$;

create table if not exists public.event_registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  phone text not null check (char_length(phone) between 6 and 30),
  email text check (email is null or char_length(email) <= 160),
  origin text check (origin is null or char_length(origin) <= 160),
  participants int not null default 1 check (participants between 1 and 500),
  note text check (note is null or char_length(note) <= 1000),
  state text not null default 'baru' check (state in ('baru','dikonfirmasi','dibatalkan')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null
);
create index if not exists event_registrations_event_idx on public.event_registrations (event_id, created_at desc);

drop trigger if exists tg_audit on public.event_registrations;
create trigger tg_audit before insert or update on public.event_registrations for each row execute function public.tg_audit_columns();

-- Pengunjung tidak menulis langsung ke tabel ini (tanpa policy insert untuk anon);
-- pendaftaran hanya lewat public.register_for_event() di bawah.
alter table public.event_registrations enable row level security;
drop policy if exists event_reg_staff_read on public.event_registrations;
create policy event_reg_staff_read on public.event_registrations for select using (public.has_permission('events.read'));
drop policy if exists event_reg_staff_insert on public.event_registrations;
create policy event_reg_staff_insert on public.event_registrations for insert with check (public.has_permission('events.create'));
drop policy if exists event_reg_staff_update on public.event_registrations;
create policy event_reg_staff_update on public.event_registrations for update
  using (public.has_permission('events.update')) with check (public.has_permission('events.update'));
drop policy if exists event_reg_staff_delete on public.event_registrations;
create policy event_reg_staff_delete on public.event_registrations for delete using (public.has_permission('events.delete'));
revoke all on public.event_registrations from anon;
grant select, insert, update, delete on public.event_registrations to authenticated;

-- Jumlah peserta terdaftar (tidak termasuk yang dibatalkan) untuk event yang pendaftarannya dibuka.
create or replace function public.event_registration_counts()
returns table (event_id uuid, registered bigint)
language sql stable security definer set search_path = public as $$
  select r.event_id, coalesce(sum(r.participants), 0)
  from public.event_registrations r
  join public.events e on e.id = r.event_id
  where r.state <> 'dibatalkan' and e.registration_enabled and e.status = 'published' and e.deleted_at is null
  group by r.event_id;
$$;

-- Daftar ke event. Mengembalikan 'ok', atau kode: closed, full, invalid, rate_limited.
create or replace function public.register_for_event(
  p_event uuid, p_name text, p_phone text, p_email text, p_origin text, p_participants int, p_note text
) returns text
language plpgsql security definer set search_path = public as $$
declare
  ev public.events%rowtype;
  v_taken bigint;
  v_headers jsonb;
  v_ip text;
begin
  -- batas per IP pemanggil API (pengunjung website berbagi IP server, jadi longgar)
  v_headers := nullif(current_setting('request.headers', true), '')::jsonb;
  if v_headers is not null and public.current_user_id() is null then
    v_ip := coalesce(nullif(trim(split_part(v_headers ->> 'x-forwarded-for', ',', 1)), ''), v_headers ->> 'x-real-ip', 'unknown');
    if not public.hit_rate_limit('event-ip:' || v_ip, 60, 600) then return 'rate_limited'; end if;
  end if;

  p_name := nullif(trim(p_name), ''); p_phone := nullif(trim(p_phone), '');
  p_email := nullif(trim(p_email), ''); p_origin := nullif(trim(p_origin), ''); p_note := nullif(trim(p_note), '');
  if p_name is null or char_length(p_name) not between 2 and 120
     or p_phone is null or char_length(p_phone) not between 6 and 30
     or char_length(coalesce(p_email, '')) > 160 or char_length(coalesce(p_origin, '')) > 160
     or char_length(coalesce(p_note, '')) > 1000
     or p_participants is null or p_participants not between 1 and 500 then
    return 'invalid';
  end if;

  select * into ev from public.events where id = p_event for update;
  if not found or ev.status <> 'published' or ev.deleted_at is not null
     or (ev.published_at is not null and ev.published_at > now())
     or not ev.registration_enabled
     or coalesce(ev.ends_at, ev.starts_at) < now() then
    return 'closed';
  end if;

  if ev.registration_quota is not null then
    select coalesce(sum(participants), 0) into v_taken from public.event_registrations
    where event_id = p_event and state <> 'dibatalkan';
    if v_taken + p_participants > ev.registration_quota then return 'full'; end if;
  end if;

  insert into public.event_registrations (event_id, name, phone, email, origin, participants, note)
  values (p_event, p_name, p_phone, p_email, p_origin, p_participants, p_note);
  return 'ok';
end;
$$;

revoke all on function public.register_for_event(uuid, text, text, text, text, int, text) from public;
grant execute on function public.register_for_event(uuid, text, text, text, text, int, text) to anon, authenticated;
revoke all on function public.event_registration_counts() from public;
grant execute on function public.event_registration_counts() to anon, authenticated;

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
