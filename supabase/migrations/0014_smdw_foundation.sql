-- =============================================================================
-- 0014_smdw_foundation.sql — Fondasi Sistem Manajemen Desa Wisata (SMDW), tahap 1
--
-- 1. Aksi izin baru: approve (setujui), cancel (batalkan), export (ekspor).
-- 2. Role organisasi: Anggota, Bendahara, Sekretaris, Pimpinan + izin modul SMDW.
--    Modul SMDW didaftarkan sekarang agar matriks hak akses bisa ditinjau pengurus;
--    tabel & halamannya dibangun di tahap 2 dan 3.
-- 3. Audit log: activity_logs kini menyimpan role pelaku dan rincian perubahan
--    (nilai lama → baru). Log tetap hanya-baca dari aplikasi.
-- 4. Penomoran dokumen: format bisa diatur, nomor dibuat atomik di database
--    (aman dari benturan saat banyak pengguna input bersamaan).
-- Aman dijalankan ulang.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Aksi izin
-- ---------------------------------------------------------------------------
alter table public.permissions drop constraint if exists permissions_action_check;
alter table public.permissions add constraint permissions_action_check
  check (action in ('read','create','update','delete','publish','approve','cancel','export'));

-- ---------------------------------------------------------------------------
-- 2. Role & izin modul SMDW
-- ---------------------------------------------------------------------------
insert into public.roles (key, name, description, is_system) values
  ('anggota',    'Anggota',    'Input penjualan & invoice, data konsumen, aset, dan pengajuan pembelian.', true),
  ('bendahara',  'Bendahara',  'Konfirmasi pembayaran, kas masuk/keluar, pengeluaran, hutang-piutang, dan laporan keuangan.', true),
  ('sekretaris', 'Sekretaris', 'Surat masuk/keluar, arsip, agenda organisasi, notulen, dan data pengurus.', true),
  ('pimpinan',   'Pimpinan',   'Memantau seluruh modul, menyetujui pembelian & surat keluar, dan membuat disposisi.', true)
on conflict (key) do update set name = excluded.name, description = excluded.description;

insert into public.permissions (code, module, action, description)
select m.module || '.' || a, m.module, a, m.label || ' — ' || a
from (values
  ('sales',            'Penjualan & Invoice', array['read','create','update','cancel','export']),
  ('consumers',        'Konsumen',            array['read','create','update','export']),
  ('payments',         'Pembayaran',          array['read','create','cancel','export']),
  ('cash',             'Kas',                 array['read','create','cancel','export']),
  ('expenses',         'Pengeluaran',         array['read','create','update','cancel','export']),
  ('debts',            'Hutang-Piutang',      array['read','create','update','cancel','export']),
  ('assets',           'Aset',                array['read','create','update','delete','export']),
  ('purchases',        'Pengajuan Pembelian', array['read','create','update','approve','cancel','export']),
  ('incoming_letters', 'Surat Masuk',         array['read','create','update','delete','export']),
  ('dispositions',     'Disposisi',           array['read','create','update']),
  ('outgoing_letters', 'Surat Keluar',        array['read','create','update','approve','cancel','export']),
  ('archives',         'Arsip Digital',       array['read','create','update','delete','export']),
  ('agendas',          'Agenda Organisasi',   array['read','create','update','cancel']),
  ('meetings',         'Rapat & Notulen',     array['read','create','update','export']),
  ('members',          'Data Pengurus',       array['read','create','update','export']),
  ('reports',          'Laporan',             array['read','export']),
  ('numbering',        'Penomoran Dokumen',   array['read','update'])
) as m(module, label, actions)
cross join lateral unnest(m.actions) as a
on conflict (code) do nothing;

-- Pemetaan role → izin (sesuai Spesifikasi SMDW §2, §4–§7). Ditambahkan saja, tidak mencabut
-- izin yang sudah diatur manual oleh Super Admin.
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from (values
  -- Anggota
  ('anggota', 'dashboard.read'),
  ('anggota', 'sales.read'), ('anggota', 'sales.create'), ('anggota', 'sales.update'),
  ('anggota', 'consumers.read'), ('anggota', 'consumers.create'), ('anggota', 'consumers.update'),
  ('anggota', 'assets.read'), ('anggota', 'assets.create'), ('anggota', 'assets.update'),
  ('anggota', 'purchases.read'), ('anggota', 'purchases.create'),
  ('anggota', 'agendas.read'),
  -- Bendahara
  ('bendahara', 'dashboard.read'),
  ('bendahara', 'sales.read'), ('bendahara', 'sales.export'), ('bendahara', 'consumers.read'),
  ('bendahara', 'payments.read'), ('bendahara', 'payments.create'), ('bendahara', 'payments.cancel'), ('bendahara', 'payments.export'),
  ('bendahara', 'cash.read'), ('bendahara', 'cash.create'), ('bendahara', 'cash.cancel'), ('bendahara', 'cash.export'),
  ('bendahara', 'expenses.read'), ('bendahara', 'expenses.create'), ('bendahara', 'expenses.update'), ('bendahara', 'expenses.cancel'), ('bendahara', 'expenses.export'),
  ('bendahara', 'debts.read'), ('bendahara', 'debts.create'), ('bendahara', 'debts.update'), ('bendahara', 'debts.cancel'), ('bendahara', 'debts.export'),
  ('bendahara', 'purchases.read'), ('bendahara', 'purchases.update'),
  ('bendahara', 'assets.read'), ('bendahara', 'agendas.read'),
  ('bendahara', 'reports.read'), ('bendahara', 'reports.export'),
  -- Sekretaris
  ('sekretaris', 'dashboard.read'),
  ('sekretaris', 'incoming_letters.read'), ('sekretaris', 'incoming_letters.create'), ('sekretaris', 'incoming_letters.update'), ('sekretaris', 'incoming_letters.delete'), ('sekretaris', 'incoming_letters.export'),
  ('sekretaris', 'dispositions.read'), ('sekretaris', 'dispositions.update'),
  ('sekretaris', 'outgoing_letters.read'), ('sekretaris', 'outgoing_letters.create'), ('sekretaris', 'outgoing_letters.update'), ('sekretaris', 'outgoing_letters.cancel'), ('sekretaris', 'outgoing_letters.export'),
  ('sekretaris', 'archives.read'), ('sekretaris', 'archives.create'), ('sekretaris', 'archives.update'), ('sekretaris', 'archives.delete'), ('sekretaris', 'archives.export'),
  ('sekretaris', 'agendas.read'), ('sekretaris', 'agendas.create'), ('sekretaris', 'agendas.update'), ('sekretaris', 'agendas.cancel'),
  ('sekretaris', 'meetings.read'), ('sekretaris', 'meetings.create'), ('sekretaris', 'meetings.update'), ('sekretaris', 'meetings.export'),
  ('sekretaris', 'members.read'), ('sekretaris', 'members.create'), ('sekretaris', 'members.update'), ('sekretaris', 'members.export'),
  ('sekretaris', 'reports.read'), ('sekretaris', 'reports.export'),
  -- Pimpinan: baca semua modul SMDW + ekspor, setujui pembelian & surat keluar, disposisi
  ('pimpinan', 'dashboard.read'), ('pimpinan', 'logs.read'),
  ('pimpinan', 'purchases.approve'), ('pimpinan', 'outgoing_letters.approve'),
  ('pimpinan', 'dispositions.create'), ('pimpinan', 'dispositions.update')
) as v(role_key, code)
join public.roles r on r.key = v.role_key
join public.permissions p on p.code = v.code
on conflict (role_id, permission_id) do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r, public.permissions p
where r.key = 'pimpinan' and p.action in ('read','export')
  and p.module in ('sales','consumers','payments','cash','expenses','debts','assets','purchases','incoming_letters',
                   'dispositions','outgoing_letters','archives','agendas','meetings','members','reports')
on conflict (role_id, permission_id) do nothing;

-- ---------------------------------------------------------------------------
-- 3. Audit log: role pelaku + rincian perubahan
-- ---------------------------------------------------------------------------
alter table public.activity_logs add column if not exists actor_role text;
alter table public.activity_logs add column if not exists changes jsonb;
create index if not exists activity_logs_user_idx on public.activity_logs (user_id, created_at desc);

-- Potong nilai panjang agar log tetap ringkas (isi artikel, HTML, dsb.)
create or replace function public.audit_short(v jsonb) returns jsonb
language sql immutable as $$
  select case
    when v is null then null
    when jsonb_typeof(v) = 'string' and length(v #>> '{}') > 300 then to_jsonb(left(v #>> '{}', 300) || '…')
    when jsonb_typeof(v) in ('object','array') and length(v::text) > 300 then to_jsonb(left(v::text, 300) || '…')
    else v end
$$;

create or replace function public.tg_activity_log() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  rec jsonb;
  old_rec jsonb;
  act text;
  label text;
  uemail text;
  urole text;
  diff jsonb;
  k text;
begin
  if tg_op = 'DELETE' then rec := to_jsonb(old); else rec := to_jsonb(new); end if;
  if tg_op = 'UPDATE' then old_rec := to_jsonb(old); end if;
  act := lower(tg_op);
  if tg_op = 'UPDATE' and rec ? 'deleted_at' then
    if old_rec->>'deleted_at' is null and rec->>'deleted_at' is not null then act := 'soft_delete';
    elsif old_rec->>'deleted_at' is not null and rec->>'deleted_at' is null then act := 'restore';
    end if;
  end if;

  -- rincian perubahan: hanya kolom yang berubah (UPDATE) atau salinan ringkas (DELETE)
  if tg_op = 'UPDATE' then
    diff := '{}'::jsonb;
    for k in select jsonb_object_keys(rec) loop
      continue when k in ('updated_at','updated_by','created_at','created_by','search_vector');
      if (old_rec -> k) is distinct from (rec -> k) then
        diff := diff || jsonb_build_object(k, jsonb_build_object('old', public.audit_short(old_rec -> k), 'new', public.audit_short(rec -> k)));
      end if;
    end loop;
    if diff = '{}'::jsonb then diff := null; end if;
  elsif tg_op = 'DELETE' then
    select jsonb_object_agg(e.key, public.audit_short(e.value)) into diff
    from jsonb_each(rec) e where e.key not in ('search_vector');
  end if;

  if tg_table_name = 'role_permissions' then
    select r.name || ' · ' || p.code into label from public.roles r, public.permissions p
    where r.id = (rec->>'role_id')::uuid and p.id = (rec->>'permission_id')::uuid;
  end if;
  label := coalesce(label, rec->>'title', rec->>'name', rec->>'full_name', rec->>'label', rec->>'section_key',
                    rec->>'key', rec->>'filename', rec->>'email', rec->>'id');

  select pr.email, ro.key into uemail, urole
  from public.profiles pr left join public.roles ro on ro.id = pr.role_id
  where pr.id = public.current_user_id();

  insert into public.activity_logs (user_id, user_email, actor_role, action, table_name, record_id, summary, changes)
  values (public.current_user_id(), uemail, urole, act, tg_table_name,
          case when rec ? 'id' then (rec->>'id')::uuid end, left(label, 200), diff);
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

-- Perubahan hak akses & role juga tercatat
drop trigger if exists tg_log on public.role_permissions;
create trigger tg_log after insert or delete on public.role_permissions for each row execute function public.tg_activity_log();
drop trigger if exists tg_log on public.roles;
create trigger tg_log after insert or update or delete on public.roles for each row execute function public.tg_activity_log();

-- ---------------------------------------------------------------------------
-- 4. Penomoran dokumen
--    Token format: {NO} nomor urut (wajib), {TAHUN} 2026, {TH} 26, {BULAN} 11,
--    {ROMAWI} XI, {TGL} 26, {KODE} kode tambahan (mis. kategori aset "A").
-- ---------------------------------------------------------------------------
create table if not exists public.number_sequences (
  key text primary key check (key ~ '^[a-z_]+$'),
  label text not null,
  description text,
  format text not null check (
    length(format) between 4 and 60
    and position('{NO}' in format) > 0
    and regexp_replace(format, '\{(NO|TAHUN|TH|BULAN|ROMAWI|TGL|KODE)\}', '', 'g') ~ '^[A-Za-z0-9./_ -]*$'
  ),
  padding int not null default 3 check (padding between 1 and 8),
  reset_period text not null default 'yearly' check (reset_period in ('yearly','monthly','never')),
  permission text not null,          -- modul yang berhak membuat nomor (butuh <modul>.create)
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);

create table if not exists public.number_counters (
  sequence_key text not null references public.number_sequences(key) on delete cascade,
  scope text not null,               -- periode + kode, mis. "2026|" atau "-|A"
  last_value int not null default 0 check (last_value >= 0),
  updated_at timestamptz not null default now(),
  primary key (sequence_key, scope)
);

insert into public.number_sequences (key, label, description, format, padding, reset_period, permission) values
  ('invoice',         'Invoice',              'Nomor invoice penjualan paket.',                       'INV-{TAHUN}-{NO}',            3, 'yearly', 'sales'),
  ('incoming_letter', 'Nomor agenda surat masuk', 'Nomor urut pencatatan surat masuk.',             'SM-{TAHUN}-{NO}',             3, 'yearly', 'incoming_letters'),
  ('outgoing_letter', 'Surat keluar',         'Nomor surat keluar; dikunci saat surat disetujui.',   '{NO}/DW-CW/{ROMAWI}/{TAHUN}', 3, 'yearly', 'outgoing_letters'),
  ('asset',           'Kode aset',            'Kode kategori + nomor urut per kategori, mis. A012.', '{KODE}{NO}',                  3, 'never',  'assets'),
  ('purchase',        'Pengajuan pembelian',  'Kode pengajuan pembelian barang.',                    'PB-{TAHUN}-{NO}',             3, 'yearly', 'purchases')
on conflict (key) do nothing;

drop trigger if exists tg_touch on public.number_sequences;
create trigger tg_touch before update on public.number_sequences for each row execute function public.tg_touch_updated_at();
drop trigger if exists tg_log on public.number_sequences;
create trigger tg_log after update on public.number_sequences for each row execute function public.tg_activity_log();

create or replace function public.number_scope(p_reset text, p_date date, p_code text) returns text
language sql immutable as $$
  select case p_reset when 'yearly' then to_char(p_date, 'YYYY') when 'monthly' then to_char(p_date, 'YYYY-MM') else '-' end
         || '|' || coalesce(upper(nullif(trim(p_code), '')), '')
$$;

create or replace function public.render_document_number(p_format text, p_seq int, p_padding int, p_date date, p_code text default null)
returns text language sql immutable as $$
  select replace(replace(replace(replace(replace(replace(replace(p_format,
    '{NO}', lpad(p_seq::text, greatest(p_padding, length(p_seq::text)), '0')),
    '{TAHUN}', to_char(p_date, 'YYYY')),
    '{TH}', to_char(p_date, 'YY')),
    '{BULAN}', to_char(p_date, 'MM')),
    '{ROMAWI}', (array['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'])[extract(month from p_date)::int]),
    '{TGL}', to_char(p_date, 'DD')),
    '{KODE}', coalesce(upper(nullif(trim(p_code), '')), ''))
$$;

-- Ambil nomor berikutnya secara atomik. Dipanggil oleh trigger/aksi modul di tahap 2–3.
create or replace function public.next_document_number(p_key text, p_date date default null, p_code text default null)
returns text language plpgsql security definer set search_path = public as $$
declare
  s public.number_sequences;
  d date := coalesce(p_date, (now() at time zone 'Asia/Jakarta')::date);
  v int;
begin
  select * into s from public.number_sequences where key = p_key;
  if not found then raise exception 'Penomoran % tidak dikenal', p_key using errcode = '22023'; end if;
  if not public.has_permission(s.permission || '.create') then
    raise exception 'Tidak berhak membuat nomor %', s.label using errcode = '42501';
  end if;
  if position('{KODE}' in s.format) > 0 and coalesce(trim(p_code), '') = '' then
    raise exception '% membutuhkan kode (mis. kode kategori)', s.label using errcode = '22023';
  end if;
  insert into public.number_counters (sequence_key, scope, last_value)
  values (s.key, public.number_scope(s.reset_period, d, p_code), 1)
  on conflict (sequence_key, scope) do update set last_value = public.number_counters.last_value + 1, updated_at = now()
  returning last_value into v;
  return public.render_document_number(s.format, v, s.padding, d, p_code);
end $$;

-- Atur "nomor terakhir" periode berjalan (mis. melanjutkan nomor dari buku manual).
create or replace function public.set_number_counter(p_key text, p_last int, p_code text default null)
returns void language plpgsql security definer set search_path = public as $$
declare s public.number_sequences; d date := (now() at time zone 'Asia/Jakarta')::date; sc text; old_v int;
begin
  if not public.has_permission('numbering.update') then raise exception 'Tidak berhak' using errcode = '42501'; end if;
  if p_last is null or p_last < 0 or p_last > 99999999 then raise exception 'Nomor tidak valid' using errcode = '22023'; end if;
  select * into s from public.number_sequences where key = p_key;
  if not found then raise exception 'Penomoran % tidak dikenal', p_key using errcode = '22023'; end if;
  sc := public.number_scope(s.reset_period, d, p_code);
  select last_value into old_v from public.number_counters where sequence_key = s.key and scope = sc;
  insert into public.number_counters (sequence_key, scope, last_value) values (s.key, sc, p_last)
  on conflict (sequence_key, scope) do update set last_value = excluded.last_value, updated_at = now();
  insert into public.activity_logs (user_id, user_email, actor_role, action, table_name, record_id, summary, changes)
  select public.current_user_id(), pr.email, ro.key, 'update', 'number_counters', null, s.label || ' ' || sc,
         jsonb_build_object('last_value', jsonb_build_object('old', old_v, 'new', p_last))
  from (select 1) x left join public.profiles pr on pr.id = public.current_user_id() left join public.roles ro on ro.id = pr.role_id;
end $$;

revoke all on function public.next_document_number(text, date, text) from public, anon;
revoke all on function public.set_number_counter(text, int, text) from public, anon;
grant execute on function public.next_document_number(text, date, text) to authenticated;
grant execute on function public.set_number_counter(text, int, text) to authenticated;

alter table public.number_sequences enable row level security;
alter table public.number_counters enable row level security;
drop policy if exists number_sequences_read on public.number_sequences;
create policy number_sequences_read on public.number_sequences for select using (public.has_permission('numbering.read'));
drop policy if exists number_sequences_update on public.number_sequences;
create policy number_sequences_update on public.number_sequences for update
  using (public.has_permission('numbering.update')) with check (public.has_permission('numbering.update'));
drop policy if exists number_counters_read on public.number_counters;
create policy number_counters_read on public.number_counters for select using (public.has_permission('numbering.read'));
-- counter hanya diubah lewat fungsi SECURITY DEFINER di atas
revoke all on public.number_sequences from anon;
revoke insert, update, delete, truncate on public.number_sequences from authenticated;
revoke all on public.number_counters from anon, authenticated;
grant select, update (label, description, format, padding, reset_period) on public.number_sequences to authenticated;
grant select on public.number_counters to authenticated;
