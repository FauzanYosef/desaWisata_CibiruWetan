-- Rate limit untuk formulir publik (kontak & inquiry paket).
-- 1) public.hit_rate_limit(): penghitung jendela tetap, dipanggil server action dengan kunci
--    hash IP pengunjung (5 pesan / 10 menit).
-- 2) Trigger di contact_messages: batas per IP pemanggil API (header x-forwarded-for dari gateway
--    Supabase), menahan banjir pesan yang dikirim langsung ke REST API memakai kunci anon publik.
-- Aman dijalankan ulang.

create table if not exists public.rate_limits (
  bucket text primary key,
  window_start timestamptz not null default now(),
  hits integer not null default 0
);
alter table public.rate_limits enable row level security; -- tanpa policy: hanya lewat fungsi di bawah
revoke all on public.rate_limits from anon, authenticated;

create or replace function public.hit_rate_limit(p_bucket text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hits integer;
  v_window interval;
begin
  if p_bucket is null or length(p_bucket) > 200
     or p_limit is null or p_limit < 1 or p_limit > 10000
     or p_window_seconds is null or p_window_seconds < 1 or p_window_seconds > 86400 then
    return false;
  end if;
  v_window := make_interval(secs => p_window_seconds);

  insert into public.rate_limits as r (bucket, window_start, hits)
  values (p_bucket, now(), 1)
  on conflict (bucket) do update set
    hits = case when r.window_start < now() - v_window then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - v_window then now() else r.window_start end
  returning hits into v_hits;

  -- bersih-bersih sesekali agar tabel tidak tumbuh
  if random() < 0.02 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;

  return v_hits <= p_limit;
end;
$$;

revoke all on function public.hit_rate_limit(text, integer, integer) from public;
grant execute on function public.hit_rate_limit(text, integer, integer) to anon, authenticated, service_role;

create or replace function public.tg_contact_messages_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_headers jsonb;
  v_ip text;
begin
  -- staf (login) dan proses internal tidak dibatasi
  if public.current_user_id() is not null then
    return new;
  end if;
  v_headers := nullif(current_setting('request.headers', true), '')::jsonb;
  if v_headers is null then
    return new; -- bukan lewat API (mis. psql / migrasi)
  end if;
  v_ip := coalesce(nullif(trim(split_part(v_headers ->> 'x-forwarded-for', ',', 1)), ''), v_headers ->> 'x-real-ip', 'unknown');
  -- longgar: semua pengunjung website berbagi beberapa IP server Vercel
  if not public.hit_rate_limit('contact-ip:' || v_ip, 60, 600) then
    raise exception 'Terlalu banyak pesan dikirim. Silakan coba lagi beberapa menit lagi.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists contact_messages_rate_limit on public.contact_messages;
create trigger contact_messages_rate_limit
  before insert on public.contact_messages
  for each row execute function public.tg_contact_messages_rate_limit();
