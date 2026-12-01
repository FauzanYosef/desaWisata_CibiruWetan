-- =============================================================================
-- 0017_smdw_notifications.sql — SMDW tahap 4: notifikasi aplikasi & pengingat,
-- pencatatan ekspor/cadangan di audit log.
--
-- Spesifikasi SMDW §8:
--   Invoice lunas & agenda dibuat          → Anggota (pembuat), Bendahara, Sekretaris
--   Pengajuan pembelian baru               → Pimpinan
--   Pengajuan disetujui / ditolak          → Anggota (pengaju); Bendahara bila disetujui
--   Surat masuk / disposisi                → Sekretaris, Pimpinan, penerima disposisi
--   Surat keluar menunggu persetujuan      → Pimpinan
--   Agenda mendatang / dokumen kedaluwarsa → penanggung jawab (H-30, H-7, H-1, hari-H / H-30, H-7)
-- Penerima ditentukan dari IZIN role (bukan nama role), sehingga role kustom ikut terlayani.
-- Pelaku sendiri tidak diberi notifikasi atas tindakannya. Aman dijalankan ulang.
-- =============================================================================

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (length(kind) <= 40),
  title text not null check (length(title) <= 200),
  body text check (length(body) <= 500),
  href text check (href is null or (href like '/admin/%' and length(href) <= 300)),
  dedupe_key text check (length(dedupe_key) <= 200),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists notifications_dedupe_uq on public.notifications (user_id, dedupe_key) where dedupe_key is not null;
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
create index if not exists notifications_unread_idx on public.notifications (user_id) where read_at is null;

alter table public.notifications enable row level security;
revoke all on public.notifications from anon;
revoke insert, update, delete, truncate on public.notifications from authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
drop policy if exists notifications_own_read on public.notifications;
create policy notifications_own_read on public.notifications for select using (user_id = public.current_user_id());
drop policy if exists notifications_own_update on public.notifications;
create policy notifications_own_update on public.notifications for update using (user_id = public.current_user_id()) with check (user_id = public.current_user_id());

-- Pengguna aktif yang role-nya memiliki izin tertentu (Super Admin tidak otomatis ikut agar tidak bising)
create or replace function public.users_with_permission(p_code text) returns setof uuid
language sql stable security definer set search_path = public as $$
  select pr.id from public.profiles pr
  join public.role_permissions rp on rp.role_id = pr.role_id
  join public.permissions pe on pe.id = rp.permission_id
  where pr.is_active and pe.code = p_code
$$;

create or replace function public.notify(p_users uuid[], p_kind text, p_title text, p_body text, p_href text, p_key text default null, p_include_self boolean default false)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, kind, title, body, href, dedupe_key)
  select distinct u, p_kind, left(p_title, 200), left(p_body, 500), p_href, p_key
  from unnest(p_users) u
  join public.profiles pr on pr.id = u and pr.is_active
  where u is not null and (p_include_self or u is distinct from public.current_user_id())
  on conflict do nothing;
end $$;

create or replace function public.perm_users(variadic p_codes text[]) returns uuid[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct u), '{}') from unnest(p_codes) c, public.users_with_permission(c) u
$$;

revoke all on function public.users_with_permission(text) from public, anon, authenticated;
revoke all on function public.notify(uuid[], text, text, text, text, text, boolean) from public, anon, authenticated;
revoke all on function public.perm_users(text[]) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Pemicu notifikasi peristiwa
-- ---------------------------------------------------------------------------
create or replace function public.tg_notify_invoice() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'paid' and old.status is distinct from 'paid' then
    perform public.notify(array[new.created_by] || public.perm_users('payments.create', 'agendas.create'), 'invoice_lunas',
      'Invoice ' || new.number || ' lunas',
      new.addressed_to || ' · kunjungan ' || to_char(new.visit_date, 'DD-MM-YYYY') || '. Agenda kunjungan dibuat otomatis.',
      '/admin/sales/' || new.id, 'invoice_lunas:' || new.id);
  end if;
  return null;
end $$;
drop trigger if exists tg_notify on public.invoices;
create trigger tg_notify after update of status on public.invoices for each row execute function public.tg_notify_invoice();

create or replace function public.tg_notify_purchase() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_href text := '/admin/purchases/' || new.id;
begin
  if tg_op = 'INSERT' then
    perform public.notify(public.perm_users('purchases.approve'), 'pembelian_baru', 'Pengajuan pembelian baru: ' || new.number,
      new.item_name || ' · perkiraan Rp' || to_char(new.est_price, 'FM999G999G999G999'), v_href, 'pembelian_baru:' || new.id);
  elsif new.status is distinct from old.status then
    if new.status = 'disetujui' then
      perform public.notify(array[new.created_by], 'pembelian_disetujui', 'Pengajuan ' || new.number || ' disetujui', new.item_name, v_href, 'pembelian_disetujui:' || new.id);
      perform public.notify(public.perm_users('purchases.update'), 'pembelian_bayar', 'Pengajuan ' || new.number || ' siap dibayar',
        new.item_name || ' · disetujui Pimpinan', v_href, 'pembelian_bayar:' || new.id);
    elsif new.status = 'ditolak' then
      perform public.notify(array[new.created_by], 'pembelian_ditolak', 'Pengajuan ' || new.number || ' ditolak',
        coalesce(new.decision_note, new.item_name), v_href, 'pembelian_ditolak:' || new.id);
    elsif new.status = 'dibayar' then
      perform public.notify(array[new.created_by], 'pembelian_dibayar', 'Pengajuan ' || new.number || ' sudah dibayar',
        'Konfirmasi bila barang sudah diterima.', v_href, 'pembelian_dibayar:' || new.id);
    end if;
  end if;
  return null;
end $$;
drop trigger if exists tg_notify on public.purchase_requests;
create trigger tg_notify after insert or update of status on public.purchase_requests for each row execute function public.tg_notify_purchase();

create or replace function public.tg_notify_incoming() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.notify(public.perm_users('dispositions.create', 'incoming_letters.update'), 'surat_masuk',
    'Surat masuk ' || new.number || case when new.nature <> 'biasa' then ' (' || new.nature || ')' else '' end,
    new.subject || ' · dari ' || new.sender, '/admin/letters/incoming/' || new.id, 'surat_masuk:' || new.id);
  return null;
end $$;
drop trigger if exists tg_notify on public.incoming_letters;
create trigger tg_notify after insert on public.incoming_letters for each row execute function public.tg_notify_incoming();

create or replace function public.tg_notify_disposition() returns trigger
language plpgsql security definer set search_path = public as $$
declare l public.incoming_letters;
begin
  select * into l from public.incoming_letters where id = new.letter_id;
  if tg_op = 'INSERT' then
    perform public.notify(array[new.assignee_id] || public.perm_users('incoming_letters.update'), 'disposisi',
      'Disposisi: ' || l.subject, new.instruction || coalesce(' · tenggat ' || to_char(new.due_date, 'DD-MM-YYYY'), ''),
      '/admin/letters/incoming/' || l.id, 'disposisi:' || new.id);
  elsif new.status = 'selesai' and old.status <> 'selesai' then
    perform public.notify(array[new.created_by], 'disposisi_selesai', 'Disposisi selesai: ' || l.subject,
      coalesce(new.follow_up, 'Tindak lanjut sudah selesai.'), '/admin/letters/incoming/' || l.id, 'disposisi_selesai:' || new.id);
  end if;
  return null;
end $$;
drop trigger if exists tg_notify on public.dispositions;
create trigger tg_notify after insert or update of status on public.dispositions for each row execute function public.tg_notify_disposition();

create or replace function public.tg_notify_outgoing() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_href text := '/admin/letters/outgoing/' || new.id; v_n int;
begin
  if new.status is not distinct from old.status then return null; end if;
  if new.status = 'menunggu' then
    select count(*) into v_n from public.outgoing_letter_reviews where letter_id = new.id and decision = 'diajukan';
    perform public.notify(public.perm_users('outgoing_letters.approve'), 'surat_keluar_menunggu', 'Surat keluar menunggu persetujuan',
      new.subject || ' · kepada ' || new.recipient, v_href, 'surat_keluar_menunggu:' || new.id || ':' || v_n);
  elsif new.status = 'disetujui' then
    perform public.notify(array[new.created_by] || public.perm_users('outgoing_letters.update'), 'surat_keluar_disetujui',
      'Surat disetujui: ' || coalesce(new.number, ''), new.subject, v_href, 'surat_keluar_disetujui:' || new.id);
  elsif new.status = 'draft' and old.status = 'menunggu' then
    select count(*) into v_n from public.outgoing_letter_reviews where letter_id = new.id and decision = 'dikembalikan';
    perform public.notify(array[new.created_by] || public.perm_users('outgoing_letters.update'), 'surat_keluar_dikembalikan',
      'Surat dikembalikan untuk diperbaiki', new.subject || coalesce(' — ' || new.review_note, ''), v_href, 'surat_keluar_dikembalikan:' || new.id || ':' || v_n);
  end if;
  return null;
end $$;
drop trigger if exists tg_notify on public.outgoing_letters;
create trigger tg_notify after update of status on public.outgoing_letters for each row execute function public.tg_notify_outgoing();

-- ---------------------------------------------------------------------------
-- Pengingat: agenda (H-30/H-7/H-1/hari-H, dapat diatur per agenda) & masa berlaku arsip (H-30/H-7)
-- Dijalankan paling banyak sekali per jam saat pengguna membuka panel admin.
-- Tingkat pengingat memakai rentang, jadi pengingat tetap terkirim walau tidak ada yang login tepat di hari H-n.
-- ---------------------------------------------------------------------------
alter table public.agendas add column if not exists reminder_days int[] not null default '{7,1,0}';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'agendas_reminder_days_check') then
    alter table public.agendas add constraint agendas_reminder_days_check check (reminder_days <@ array[30,7,1,0]);
  end if;
end $$;

create table if not exists public.job_runs (key text primary key, last_run timestamptz not null);
alter table public.job_runs enable row level security;
revoke all on public.job_runs from anon, authenticated;

create or replace function public.run_reminders(p_force boolean default false) returns int
language plpgsql security definer set search_path = public as $$
declare
  v_today date := public.jakarta_today();
  v_n int := 0;
  a record; d record; r record; v_tier int; v_label text;
begin
  if not p_force then
    update public.job_runs set last_run = now() where key = 'reminders' and last_run < now() - interval '1 hour';
    if not found then
      insert into public.job_runs (key, last_run) values ('reminders', now()) on conflict (key) do nothing;
      if not found then return 0; end if;
    end if;
  end if;

  for a in
    select ag.*, ((ag.starts_at at time zone 'Asia/Jakarta')::date - v_today) as days_left
    from public.agendas ag
    where ag.status = 'terjadwal' and (ag.starts_at at time zone 'Asia/Jakarta')::date between v_today and v_today + 30
  loop
    -- tingkat terkecil yang sudah tercapai (mis. sisa 5 hari → H-7)
    select min(t) into v_tier from unnest(a.reminder_days) t where t >= a.days_left;
    continue when v_tier is null;
    v_label := case v_tier when 0 then 'Hari ini' when 1 then 'Besok' else 'H-' || v_tier end;
    perform public.notify(array[a.created_by] || public.perm_users('agendas.update'), 'pengingat_agenda',
      v_label || ': ' || a.title,
      to_char(a.starts_at at time zone 'Asia/Jakarta', 'DD-MM-YYYY HH24:MI') || ' WIB' || coalesce(' · ' || a.location, ''),
      '/admin/agendas', 'agenda:' || a.id || ':' || v_tier, true);
    v_n := v_n + 1;
  end loop;

  for d in
    select da.*, (da.valid_until - v_today) as days_left from public.document_archives da
    where da.deleted_at is null and da.valid_until between v_today - 1 and v_today + 30
  loop
    v_tier := case when d.days_left < 0 then -1 when d.days_left <= 7 then 7 else 30 end;
    v_label := case v_tier when -1 then 'Kedaluwarsa' else 'H-' || v_tier end;
    perform public.notify(array[d.created_by] || public.perm_users('archives.update'), 'pengingat_arsip',
      case when v_tier = -1 then 'Dokumen kedaluwarsa: ' else 'Masa berlaku hampir habis (' || v_label || '): ' end || d.title,
      'Berlaku sampai ' || to_char(d.valid_until, 'DD-MM-YYYY'), '/admin/archives?exp=1', 'arsip:' || d.id || ':' || v_tier, true);
    v_n := v_n + 1;
  end loop;

  -- disposisi yang tenggatnya besok/hari ini
  for r in
    select di.*, l.subject from public.dispositions di join public.incoming_letters l on l.id = di.letter_id
    where di.status <> 'selesai' and di.due_date between v_today and v_today + 1 and di.assignee_id is not null and l.deleted_at is null
  loop
    perform public.notify(array[r.assignee_id], 'pengingat_disposisi',
      (case when r.due_date = v_today then 'Tenggat hari ini' else 'Tenggat besok' end) || ': ' || r.subject,
      r.instruction, '/admin/letters/incoming/' || r.letter_id, 'disposisi_tenggat:' || r.id || ':' || r.due_date, true);
    v_n := v_n + 1;
  end loop;

  return v_n;
end $$;
revoke all on function public.run_reminders(boolean) from public, anon;
grant execute on function public.run_reminders(boolean) to authenticated;

-- Tandai semua notifikasi saya sudah dibaca
create or replace function public.mark_all_notifications_read() returns int
language sql security definer set search_path = public as $$
  with u as (update public.notifications set read_at = now() where user_id = public.current_user_id() and read_at is null returning 1)
  select count(*)::int from u
$$;
revoke all on function public.mark_all_notifications_read() from public, anon;
grant execute on function public.mark_all_notifications_read() to authenticated;

-- ---------------------------------------------------------------------------
-- Ekspor laporan & unduhan cadangan tercatat di audit log (Spesifikasi §13)
-- ---------------------------------------------------------------------------
create or replace function public.log_export(p_what text, p_detail text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.current_user_id() is null then raise exception 'Belum masuk' using errcode = '42501'; end if;
  insert into public.activity_logs (user_id, user_email, actor_role, action, table_name, summary)
  select public.current_user_id(), pr.email, ro.key, 'export', 'reports', left(p_what || coalesce(' · ' || p_detail, ''), 200)
  from public.profiles pr left join public.roles ro on ro.id = pr.role_id where pr.id = public.current_user_id();
end $$;
revoke all on function public.log_export(text, text) from public, anon;
grant execute on function public.log_export(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Izin unduh cadangan data (Super Admin otomatis memilikinya; dapat diberikan ke role lain)
-- ---------------------------------------------------------------------------
insert into public.permissions (code, module, action, description)
values ('backup.read', 'backup', 'read', 'Cadangan Data — unduh salinan data')
on conflict (code) do nothing;
