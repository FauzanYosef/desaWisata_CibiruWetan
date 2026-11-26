-- =============================================================================
-- 0016_smdw_office.sql — SMDW tahap 3: aset, pengajuan pembelian (persetujuan Pimpinan),
-- surat masuk + disposisi, surat keluar (persetujuan), arsip digital, rapat & notulen,
-- data pengurus, dan buku tamu / kunjungan.
--
-- Pola:
-- • Data administrasi ditulis langsung lewat RLS (izin per aksi); trigger SECURITY DEFINER
--   memberi nomor dokumen secara atomik dan mengunci kolom yang tidak boleh diubah.
-- • Perpindahan status alur kerja (setujui/tolak, bayar, terima, kirim, arsip) hanya lewat
--   fungsi SECURITY DEFINER yang memeriksa izin dan status saat itu.
-- • Pembayaran pengajuan memakai create_expense → tercatat di buku kas (tahap 2).
-- • Tidak ada hapus permanen kecuali buku tamu; arsip & surat memakai hapus-lunak (tercatat).
-- Aman dijalankan ulang.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Izin: modul Buku Tamu + tambahan peta role
-- ---------------------------------------------------------------------------
insert into public.permissions (code, module, action, description)
select 'guestbook.' || a, 'guestbook', a, 'Buku Tamu & Kunjungan — ' || a
from unnest(array['read','create','update','delete','export']) a
on conflict (code) do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from (values
  ('sekretaris', 'guestbook.read'), ('sekretaris', 'guestbook.create'), ('sekretaris', 'guestbook.update'),
  ('sekretaris', 'guestbook.delete'), ('sekretaris', 'guestbook.export'),
  ('anggota', 'guestbook.read'), ('anggota', 'guestbook.create'), ('anggota', 'guestbook.update'),
  ('pimpinan', 'guestbook.read'), ('pimpinan', 'guestbook.export')
) as v(role_key, code)
join public.roles r on r.key = v.role_key
join public.permissions p on p.code = v.code
on conflict (role_id, permission_id) do nothing;

-- ---------------------------------------------------------------------------
-- 2. Penomoran internal (tanpa cek izin; hanya dipanggil fungsi/trigger lain)
-- ---------------------------------------------------------------------------
create or replace function public.issue_document_number(p_key text, p_date date default null, p_code text default null)
returns text language plpgsql security definer set search_path = public as $$
declare
  s public.number_sequences;
  d date := coalesce(p_date, (now() at time zone 'Asia/Jakarta')::date);
  v int;
  c text;
begin
  select * into s from public.number_sequences where key = p_key;
  if not found then raise exception 'Penomoran % tidak dikenal', p_key using errcode = '22023'; end if;
  -- Kode hanya memengaruhi nomor (dan urutan terpisah) bila formatnya memakai {KODE};
  -- tanpa itu, semua kode berbagi satu urutan agar nomor tidak pernah kembar.
  if position('{KODE}' in s.format) > 0 then
    c := nullif(trim(p_code), '');
    if c is null then raise exception '% membutuhkan kode (mis. kode kategori)', s.label using errcode = '22023'; end if;
  end if;
  insert into public.number_counters (sequence_key, scope, last_value)
  values (s.key, public.number_scope(s.reset_period, d, c), 1)
  on conflict (sequence_key, scope) do update set last_value = public.number_counters.last_value + 1, updated_at = now()
  returning last_value into v;
  return public.render_document_number(s.format, v, s.padding, d, c);
end $$;

create or replace function public.next_document_number(p_key text, p_date date default null, p_code text default null)
returns text language plpgsql security definer set search_path = public as $$
declare s public.number_sequences;
begin
  select * into s from public.number_sequences where key = p_key;
  if not found then raise exception 'Penomoran % tidak dikenal', p_key using errcode = '22023'; end if;
  if not public.has_permission(s.permission || '.create') then
    raise exception 'Tidak berhak membuat nomor %', s.label using errcode = '42501';
  end if;
  return public.issue_document_number(p_key, p_date, p_code);
end $$;

revoke all on function public.issue_document_number(text, date, text) from public, anon, authenticated;

-- Penulisan "langsung" oleh pengguna (lewat RLS) vs. dari fungsi alur kerja tepercaya.
-- Fungsi alur memasang penanda transaksi-lokal smdw.trusted; pengguna tidak dapat memasangnya
-- (PostgREST hanya mengekspos skema public dan tidak menerima SQL bebas).
create or replace function public.is_direct_write() returns boolean
language sql stable as $$ select coalesce(current_setting('smdw.trusted', true), '') <> 'on' $$;

-- ---------------------------------------------------------------------------
-- 3. Tabel
-- ---------------------------------------------------------------------------
create table if not exists public.asset_categories (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z]{1,3}$'),
  name text not null check (length(trim(name)) between 2 and 60),
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null
);
insert into public.asset_categories (code, name, sort_order) values
  ('A', 'Elektronik', 1), ('B', 'Peralatan', 2), ('C', 'Kendaraan', 3), ('D', 'Bangunan', 4), ('E', 'Lainnya', 5)
on conflict (code) do nothing;

create table if not exists public.purchase_requests (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  category_id uuid references public.asset_categories(id) on delete restrict,
  item_name text not null check (length(trim(item_name)) between 2 and 160),
  qty int not null default 1 check (qty between 1 and 10000),
  est_price numeric(14,0) not null check (est_price > 0 and est_price <= 99999999999),
  method text not null default 'offline' check (method in ('online','offline')),
  description text check (length(description) <= 2000),
  reason text not null check (length(trim(reason)) between 3 and 2000),
  reference text check (length(reference) <= 500),
  photo_path text check (length(photo_path) <= 300),
  status text not null default 'diajukan' check (status in ('diajukan','disetujui','ditolak','dibayar','diterima','dibatalkan')),
  decided_at timestamptz,
  decided_by uuid references public.profiles(id) on delete set null,
  decision_note text check (length(decision_note) <= 1000),
  expense_id uuid unique references public.expenses(id) on delete restrict,
  paid_amount numeric(14,0),
  paid_at date,
  received_at date,
  received_note text check (length(received_note) <= 1000),
  asset_id uuid,
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles(id) on delete set null,
  cancel_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null
);
create index if not exists purchase_requests_status_idx on public.purchase_requests (status, created_at desc);

create table if not exists public.purchase_approvals (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchase_requests(id) on delete restrict,
  decision text not null check (decision in ('disetujui','ditolak')),
  note text check (length(note) <= 1000),
  decided_by uuid references public.profiles(id) on delete set null default public.current_user_id(),
  created_at timestamptz not null default now()
);
create index if not exists purchase_approvals_idx on public.purchase_approvals (purchase_id, created_at);

create table if not exists public.assets (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  category_id uuid not null references public.asset_categories(id) on delete restrict,
  name text not null check (length(trim(name)) between 2 and 160),
  year int check (year is null or year between 1900 and 2100),
  acquired_date date,
  acquisition_cost numeric(14,0) not null default 0 check (acquisition_cost between 0 and 99999999999),
  condition text not null default 'baik' check (condition in ('baik','rusak_ringan','rusak_berat','hilang')),
  location text check (length(location) <= 160),
  notes text check (length(notes) <= 2000),
  photo_path text check (length(photo_path) <= 300),
  purchase_id uuid unique references public.purchase_requests(id) on delete restrict,
  status text not null default 'aktif' check (status in ('aktif','dihapuskan')),
  disposed_at timestamptz,
  disposed_by uuid references public.profiles(id) on delete set null,
  dispose_reason text check (length(dispose_reason) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null
);
create index if not exists assets_category_idx on public.assets (category_id, number);
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'purchase_requests_asset_fk') then
    alter table public.purchase_requests add constraint purchase_requests_asset_fk foreign key (asset_id) references public.assets(id) on delete restrict;
  end if;
end $$;

create table if not exists public.incoming_letters (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  received_date date not null default public.jakarta_today(),
  letter_number text check (length(letter_number) <= 120),
  letter_date date,
  sender text not null check (length(trim(sender)) between 2 and 200),
  subject text not null check (length(trim(subject)) between 2 and 300),
  category text check (length(category) <= 60),
  nature text not null default 'biasa' check (nature in ('biasa','penting','segera','rahasia')),
  recipient text check (length(recipient) <= 160),
  scan_path text check (length(scan_path) <= 300),
  notes text check (length(notes) <= 2000),
  status text not null default 'menunggu' check (status in ('menunggu','didisposisikan','proses','selesai','arsip')),
  deleted_at timestamptz,
  deleted_by uuid references public.profiles(id) on delete set null,
  delete_reason text check (length(delete_reason) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null
);
create index if not exists incoming_letters_date_idx on public.incoming_letters (received_date desc, number desc);

create table if not exists public.dispositions (
  id uuid primary key default gen_random_uuid(),
  letter_id uuid not null references public.incoming_letters(id) on delete restrict,
  instruction text not null check (length(trim(instruction)) between 2 and 2000),
  assignee_id uuid references public.profiles(id) on delete set null,
  assignee_name text check (length(assignee_name) <= 160),
  due_date date,
  status text not null default 'didisposisikan' check (status in ('didisposisikan','proses','selesai')),
  follow_up text check (length(follow_up) <= 2000),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  check (assignee_id is not null or length(trim(coalesce(assignee_name, ''))) >= 2)
);
create index if not exists dispositions_letter_idx on public.dispositions (letter_id, created_at);
create index if not exists dispositions_assignee_idx on public.dispositions (assignee_id, status);

create table if not exists public.outgoing_letters (
  id uuid primary key default gen_random_uuid(),
  number text unique,
  letter_date date,
  recipient text not null check (length(trim(recipient)) between 2 and 200),
  recipient_address text check (length(recipient_address) <= 300),
  subject text not null check (length(trim(subject)) between 2 and 300),
  kind text not null default 'pemberitahuan' check (kind in ('undangan','pemberitahuan','permohonan','keterangan','keputusan','balasan','lainnya')),
  attachment_note text check (length(attachment_note) <= 120),
  body text check (length(body) <= 20000),
  signer_name text check (length(signer_name) <= 160),
  signer_title text check (length(signer_title) <= 160),
  draft_path text check (length(draft_path) <= 300),
  signed_path text check (length(signed_path) <= 300),
  sent_at date,
  sent_via text check (length(sent_via) <= 60),
  sent_proof_path text check (length(sent_proof_path) <= 300),
  status text not null default 'draft' check (status in ('draft','menunggu','disetujui','ditandatangani','dikirim','arsip','dibatalkan')),
  review_note text check (length(review_note) <= 1000),
  approved_at timestamptz,
  approved_by uuid references public.profiles(id) on delete set null,
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles(id) on delete set null,
  cancel_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null
);
create index if not exists outgoing_letters_status_idx on public.outgoing_letters (status, created_at desc);

create table if not exists public.outgoing_letter_reviews (
  id uuid primary key default gen_random_uuid(),
  letter_id uuid not null references public.outgoing_letters(id) on delete restrict,
  decision text not null check (decision in ('diajukan','disetujui','dikembalikan')),
  note text check (length(note) <= 1000),
  decided_by uuid references public.profiles(id) on delete set null default public.current_user_id(),
  created_at timestamptz not null default now()
);
create index if not exists outgoing_letter_reviews_idx on public.outgoing_letter_reviews (letter_id, created_at);

create table if not exists public.document_archives (
  id uuid primary key default gen_random_uuid(),
  doc_number text check (length(doc_number) <= 120),
  title text not null check (length(trim(title)) between 2 and 200),
  category text not null default 'lainnya' check (category in ('sk','adart','legalitas','mou','sop','proposal','lpj','perizinan','profil','lainnya')),
  issued_date date,
  valid_until date,
  file_path text check (length(file_path) <= 300),
  owner text check (length(owner) <= 160),
  access text not null default 'internal' check (access in ('internal','terbatas')),
  notes text check (length(notes) <= 2000),
  deleted_at timestamptz,
  deleted_by uuid references public.profiles(id) on delete set null,
  delete_reason text check (length(delete_reason) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  check (valid_until is null or issued_date is null or valid_until >= issued_date)
);
create index if not exists document_archives_cat_idx on public.document_archives (category, issued_date desc);

create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 2 and 200),
  held_at timestamptz not null,
  location text check (length(location) <= 200),
  chair text check (length(chair) <= 160),
  agenda_id uuid references public.agendas(id) on delete set null,
  attendees jsonb not null default '[]'::jsonb check (jsonb_typeof(attendees) = 'array' and jsonb_array_length(attendees) <= 300),
  topics text check (length(topics) <= 10000),
  decisions text check (length(decisions) <= 10000),
  actions jsonb not null default '[]'::jsonb check (jsonb_typeof(actions) = 'array' and jsonb_array_length(actions) <= 100),
  doc_path text check (length(doc_path) <= 300),
  notes text check (length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null
);
create index if not exists meetings_held_idx on public.meetings (held_at desc);

create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(trim(full_name)) between 2 and 160),
  position text not null check (length(trim(position)) between 2 and 120),
  phone text check (length(phone) <= 30),
  address text check (length(address) <= 300),
  joined_at date,
  ended_at date,
  status text not null default 'aktif' check (status in ('aktif','nonaktif')),
  photo_path text check (length(photo_path) <= 300),
  doc_path text check (length(doc_path) <= 300),
  profile_id uuid unique references public.profiles(id) on delete set null,
  notes text check (length(notes) <= 2000),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  check (ended_at is null or joined_at is null or ended_at >= joined_at)
);

create table if not exists public.member_history (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete restrict,
  position text not null,
  status text not null,
  note text,
  changed_by uuid references public.profiles(id) on delete set null default public.current_user_id(),
  changed_at timestamptz not null default now()
);
create index if not exists member_history_idx on public.member_history (member_id, changed_at desc);

create table if not exists public.guestbook_entries (
  id uuid primary key default gen_random_uuid(),
  visit_date date not null default public.jakarta_today(),
  name text not null check (length(trim(name)) between 2 and 160),
  institution text check (length(institution) <= 160),
  city text check (length(city) <= 80),
  phone text check (length(phone) <= 30),
  visitors int not null default 1 check (visitors between 1 and 100000),
  purpose text check (length(purpose) <= 500),
  notes text check (length(notes) <= 1000),
  invoice_id uuid references public.invoices(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null
);
create index if not exists guestbook_date_idx on public.guestbook_entries (visit_date desc);

-- ---------------------------------------------------------------------------
-- 4. Trigger penjaga & penomoran
-- ---------------------------------------------------------------------------

-- Aset: kode dari kategori; kode/kategori/tautan pembelian terkunci; penghapusan aset = status
create or replace function public.tg_asset_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_code text;
begin
  if tg_op = 'INSERT' then
    select code into v_code from public.asset_categories where id = new.category_id and is_active;
    if v_code is null then raise exception 'Kategori aset tidak valid' using errcode = '22023'; end if;
    new.number := public.issue_document_number('asset', public.jakarta_today(), v_code);
    if public.is_direct_write() then new.purchase_id := null; end if;
    new.status := 'aktif'; new.disposed_at := null; new.disposed_by := null; new.dispose_reason := null;
    return new;
  end if;
  new.number := old.number;
  new.purchase_id := old.purchase_id;
  if new.category_id is distinct from old.category_id then raise exception 'Kategori aset tidak dapat diubah karena menentukan kode aset' using errcode = '22023'; end if;
  if new.status is distinct from old.status then
    if new.status = 'dihapuskan' then
      if not public.has_permission('assets.delete') then raise exception 'Anda tidak memiliki izin menghapuskan aset' using errcode = '42501'; end if;
      if length(trim(coalesce(new.dispose_reason, ''))) < 3 then raise exception 'Alasan penghapusan aset wajib diisi' using errcode = '22023'; end if;
      new.disposed_at := now(); new.disposed_by := public.current_user_id();
    elsif not public.is_super_admin() then
      raise exception 'Aset yang sudah dihapuskan hanya bisa dipulihkan Super Admin' using errcode = '42501';
    else
      new.disposed_at := null; new.disposed_by := null;
    end if;
  elsif old.status = 'dihapuskan' then
    raise exception 'Aset yang sudah dihapuskan tidak dapat diubah' using errcode = '42501';
  else
    new.disposed_at := old.disposed_at; new.disposed_by := old.disposed_by; new.dispose_reason := old.dispose_reason;
  end if;
  return new;
end $$;
drop trigger if exists tg_guard on public.assets;
create trigger tg_guard before insert or update on public.assets for each row execute function public.tg_asset_guard();

-- Kategori: kode tidak boleh diubah bila sudah dipakai
create or replace function public.tg_asset_category_guard() returns trigger
language plpgsql as $$
begin
  new.code := upper(trim(new.code));
  if tg_op = 'UPDATE' and new.code <> old.code and exists (select 1 from public.assets where category_id = old.id) then
    raise exception 'Kode kategori sudah dipakai aset, tidak dapat diubah' using errcode = '22023';
  end if;
  return new;
end $$;
drop trigger if exists tg_guard on public.asset_categories;
create trigger tg_guard before insert or update on public.asset_categories for each row execute function public.tg_asset_category_guard();

-- Pengajuan: nomor otomatis; pengguna hanya boleh mengubah isi saat masih "diajukan"
create or replace function public.tg_purchase_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_code text;
begin
  if tg_op = 'INSERT' then
    if new.category_id is not null then select code into v_code from public.asset_categories where id = new.category_id; end if;
    new.number := public.issue_document_number('purchase', public.jakarta_today(), v_code);
    if public.is_direct_write() then
      new.status := 'diajukan'; new.decided_at := null; new.decided_by := null; new.decision_note := null;
      new.expense_id := null; new.paid_amount := null; new.paid_at := null; new.received_at := null; new.received_note := null;
      new.asset_id := null; new.cancelled_at := null; new.cancelled_by := null; new.cancel_reason := null;
    end if;
    return new;
  end if;
  new.number := old.number;
  if public.is_direct_write() then
    if old.status <> 'diajukan' then raise exception 'Pengajuan yang sudah diproses tidak dapat diubah' using errcode = '42501'; end if;
    if old.created_by is distinct from public.current_user_id() and not public.is_super_admin() then
      raise exception 'Hanya pengaju yang dapat mengubah pengajuan ini' using errcode = '42501';
    end if;
    new.status := old.status; new.decided_at := old.decided_at; new.decided_by := old.decided_by; new.decision_note := old.decision_note;
    new.expense_id := old.expense_id; new.paid_amount := old.paid_amount; new.paid_at := old.paid_at;
    new.received_at := old.received_at; new.received_note := old.received_note; new.asset_id := old.asset_id;
    new.cancelled_at := old.cancelled_at; new.cancelled_by := old.cancelled_by; new.cancel_reason := old.cancel_reason;
  end if;
  return new;
end $$;
drop trigger if exists tg_guard on public.purchase_requests;
create trigger tg_guard before insert or update on public.purchase_requests for each row execute function public.tg_purchase_guard();

-- Surat masuk: nomor agenda otomatis; hapus = hapus-lunak dengan izin "hapus"
create or replace function public.tg_incoming_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.number := public.issue_document_number('incoming_letter', coalesce(new.received_date, public.jakarta_today()));
    new.deleted_at := null; new.deleted_by := null; new.delete_reason := null;
    if public.is_direct_write() then new.status := 'menunggu'; end if;
    return new;
  end if;
  new.number := old.number;
  if new.deleted_at is distinct from old.deleted_at then
    if not public.has_permission('incoming_letters.delete') then raise exception 'Anda tidak memiliki izin menghapus surat' using errcode = '42501'; end if;
    if new.deleted_at is not null then
      if length(trim(coalesce(new.delete_reason, ''))) < 3 then raise exception 'Alasan penghapusan wajib diisi' using errcode = '22023'; end if;
      new.deleted_at := now(); new.deleted_by := public.current_user_id();
    else new.deleted_by := null; end if;
  end if;
  -- status otomatis dari disposisi; pengguna hanya boleh menandai selesai/arsip atau mengembalikan dari arsip
  if public.is_direct_write() and new.status is distinct from old.status and new.status not in ('selesai','arsip') then
    if old.status in ('selesai','arsip') then
      -- dibuka kembali: hitung ulang dari disposisinya
      select case when count(*) = 0 then 'menunggu'
                  when count(*) filter (where status = 'selesai') = count(*) then 'selesai'
                  when count(*) filter (where status in ('proses','selesai')) > 0 then 'proses'
                  else 'didisposisikan' end
        into new.status from public.dispositions where letter_id = new.id;
      if new.status = 'selesai' and old.status = 'selesai' then new.status := 'proses'; end if;
    else
      new.status := old.status;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists tg_guard on public.incoming_letters;
create trigger tg_guard before insert or update on public.incoming_letters for each row execute function public.tg_incoming_guard();

-- Disposisi: penerima hanya boleh mengisi status & tindak lanjut
create or replace function public.tg_disposition_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if exists (select 1 from public.incoming_letters where id = new.letter_id and deleted_at is not null) then
      raise exception 'Surat sudah dihapus' using errcode = '22023';
    end if;
    new.status := 'didisposisikan'; new.completed_at := null;
    return new;
  end if;
  if new.letter_id <> old.letter_id then raise exception 'Surat disposisi tidak dapat diubah' using errcode = '22023'; end if;
  if public.is_direct_write() and not public.has_permission('dispositions.create') then
    new.instruction := old.instruction; new.assignee_id := old.assignee_id; new.assignee_name := old.assignee_name; new.due_date := old.due_date;
  end if;
  if new.status = 'selesai' and old.status <> 'selesai' then new.completed_at := now();
  elsif new.status <> 'selesai' then new.completed_at := null; end if;
  return new;
end $$;
drop trigger if exists tg_guard on public.dispositions;
create trigger tg_guard before insert or update on public.dispositions for each row execute function public.tg_disposition_guard();

-- Status surat masuk mengikuti disposisinya
create or replace function public.tg_disposition_letter_status() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_total int; v_done int; v_proc int; v_status text; v_prev text;
begin
  select count(*), count(*) filter (where status = 'selesai'), count(*) filter (where status = 'proses')
    into v_total, v_done, v_proc from public.dispositions where letter_id = new.letter_id;
  v_status := case when v_total = 0 then 'menunggu' when v_done = v_total then 'selesai' when v_proc > 0 or v_done > 0 then 'proses' else 'didisposisikan' end;
  v_prev := current_setting('smdw.trusted', true);
  perform set_config('smdw.trusted', 'on', true);
  update public.incoming_letters set status = v_status where id = new.letter_id and status <> 'arsip' and status <> v_status;
  perform set_config('smdw.trusted', coalesce(v_prev, ''), true);
  return null;
end $$;
drop trigger if exists tg_letter_status on public.dispositions;
create trigger tg_letter_status after insert or update on public.dispositions for each row execute function public.tg_disposition_letter_status();

-- Surat keluar: isi hanya bisa diubah saat draft; status & nomor hanya lewat fungsi alur
create or replace function public.tg_outgoing_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if public.is_direct_write() then
      new.status := 'draft'; new.number := null; new.approved_at := null; new.approved_by := null; new.review_note := null;
      new.signed_path := null; new.sent_at := null; new.sent_via := null; new.sent_proof_path := null;
      new.cancelled_at := null; new.cancelled_by := null; new.cancel_reason := null;
    end if;
    return new;
  end if;
  if public.is_direct_write() then
    if old.status <> 'draft' then raise exception 'Surat hanya dapat diubah saat masih draft' using errcode = '42501'; end if;
    new.status := old.status; new.number := old.number; new.approved_at := old.approved_at; new.approved_by := old.approved_by;
    new.review_note := old.review_note; new.signed_path := old.signed_path; new.sent_at := old.sent_at; new.sent_via := old.sent_via;
    new.sent_proof_path := old.sent_proof_path; new.cancelled_at := old.cancelled_at; new.cancelled_by := old.cancelled_by; new.cancel_reason := old.cancel_reason;
  end if;
  return new;
end $$;
drop trigger if exists tg_guard on public.outgoing_letters;
create trigger tg_guard before insert or update on public.outgoing_letters for each row execute function public.tg_outgoing_guard();

-- Arsip: hapus-lunak dengan izin "hapus" dan alasan
create or replace function public.tg_archive_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then new.deleted_at := null; new.deleted_by := null; new.delete_reason := null; return new; end if;
  if new.deleted_at is distinct from old.deleted_at then
    if not public.has_permission('archives.delete') then raise exception 'Anda tidak memiliki izin menghapus arsip' using errcode = '42501'; end if;
    if new.deleted_at is not null then
      if length(trim(coalesce(new.delete_reason, ''))) < 3 then raise exception 'Alasan penghapusan wajib diisi' using errcode = '22023'; end if;
      new.deleted_at := now(); new.deleted_by := public.current_user_id();
    else new.deleted_by := null; end if;
  end if;
  return new;
end $$;
drop trigger if exists tg_guard on public.document_archives;
create trigger tg_guard before insert or update on public.document_archives for each row execute function public.tg_archive_guard();

-- Pengurus: riwayat jabatan/status
create or replace function public.tg_member_history() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.member_history (member_id, position, status, note) values (new.id, new.position, new.status, 'Ditambahkan');
  elsif new.position is distinct from old.position or new.status is distinct from old.status then
    insert into public.member_history (member_id, position, status, note)
    values (new.id, new.position, new.status,
      case when new.position is distinct from old.position then 'Jabatan: ' || old.position || ' → ' || new.position else 'Status: ' || old.status || ' → ' || new.status end);
  end if;
  return null;
end $$;
drop trigger if exists tg_history on public.members;
create trigger tg_history after insert or update on public.members for each row execute function public.tg_member_history();

-- Riwayat persetujuan / tinjauan hanya bisa ditambah
drop trigger if exists tg_append_only on public.purchase_approvals;
create trigger tg_append_only before update or delete on public.purchase_approvals for each row execute function public.tg_append_only();
drop trigger if exists tg_append_only on public.outgoing_letter_reviews;
create trigger tg_append_only before update or delete on public.outgoing_letter_reviews for each row execute function public.tg_append_only();
drop trigger if exists tg_append_only on public.member_history;
create trigger tg_append_only before update or delete on public.member_history for each row execute function public.tg_append_only();

do $$
declare t text;
begin
  foreach t in array array['asset_categories','assets','purchase_requests','incoming_letters','dispositions','outgoing_letters',
                           'document_archives','meetings','members','guestbook_entries'] loop
    execute format('drop trigger if exists tg_audit on public.%I', t);
    execute format('create trigger tg_audit before insert or update on public.%I for each row execute function public.tg_audit_columns()', t);
    execute format('drop trigger if exists tg_log on public.%I', t);
    execute format('create trigger tg_log after insert or update or delete on public.%I for each row execute function public.tg_activity_log()', t);
  end loop;
  foreach t in array array['asset_categories','assets','purchase_requests','incoming_letters','dispositions','outgoing_letters',
                           'document_archives','meetings','members'] loop
    execute format('drop trigger if exists tg_no_delete on public.%I', t);
    execute format('create trigger tg_no_delete before delete on public.%I for each row execute function public.tg_no_delete()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 5. Alur pengajuan pembelian
--    Anggota mengajukan → Pimpinan setujui/tolak → Bendahara bayar (kas keluar)
--    → barang diterima → (opsional) dicatat sebagai aset. Ditolak = berhenti, tanpa kas.
-- ---------------------------------------------------------------------------
create or replace function public.decide_purchase(p_id uuid, p_approve boolean, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_prev_trust text; pr public.purchase_requests; v_note text := nullif(trim(coalesce(p_note, '')), '');
begin
  v_prev_trust := coalesce(current_setting('smdw.trusted', true), '');
  perform set_config('smdw.trusted', 'on', true);
  perform public.assert_permission('purchases.approve');
  select * into pr from public.purchase_requests where id = p_id for update;
  if not found then raise exception 'Pengajuan tidak ditemukan' using errcode = 'P0002'; end if;
  if pr.status <> 'diajukan' then raise exception 'Pengajuan ini sudah diputuskan' using errcode = '22023'; end if;
  if not p_approve and length(coalesce(v_note, '')) < 3 then raise exception 'Alasan penolakan wajib diisi' using errcode = '22023'; end if;
  insert into public.purchase_approvals (purchase_id, decision, note) values (p_id, case when p_approve then 'disetujui' else 'ditolak' end, v_note);
  update public.purchase_requests
     set status = case when p_approve then 'disetujui' else 'ditolak' end,
         decided_at = now(), decided_by = public.current_user_id(), decision_note = v_note
   where id = p_id;
  perform set_config('smdw.trusted', v_prev_trust, true);
end $$;

create or replace function public.pay_purchase(p_request uuid, p_id uuid, p_amount numeric, p_date date, p_account uuid, p_proof text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_prev_trust text; pr public.purchase_requests; v_exp uuid;
begin
  v_prev_trust := coalesce(current_setting('smdw.trusted', true), '');
  perform set_config('smdw.trusted', 'on', true);
  perform public.assert_permission('purchases.update');
  perform public.assert_permission('expenses.create');
  select * into pr from public.purchase_requests where id = p_id for update;
  if not found then raise exception 'Pengajuan tidak ditemukan' using errcode = 'P0002'; end if;
  select id into v_exp from public.expenses where request_id = p_request;
  if v_exp is not null and pr.expense_id = v_exp then perform set_config('smdw.trusted', v_prev_trust, true); return v_exp; end if; -- klik ganda
  if pr.status <> 'disetujui' then raise exception 'Hanya pengajuan yang sudah disetujui Pimpinan yang dapat dibayar' using errcode = '22023'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Nominal harus lebih dari 0' using errcode = '22023'; end if;
  v_exp := public.create_expense(jsonb_build_object(
    'request_id', p_request, 'expense_date', p_date, 'account_id', p_account, 'category', 'Pembelian barang',
    'description', left(pr.number || ' — ' || pr.item_name, 300), 'proof_path', coalesce(p_proof, ''),
    'items', jsonb_build_array(jsonb_build_object('description', left(pr.item_name || case when pr.qty > 1 then ' (' || pr.qty || ' unit)' else '' end, 200), 'qty', 1, 'unit_price', round(p_amount)))));
  update public.purchase_requests set status = 'dibayar', expense_id = v_exp, paid_amount = round(p_amount), paid_at = p_date where id = p_id;
  perform set_config('smdw.trusted', v_prev_trust, true); return v_exp;
  perform set_config('smdw.trusted', v_prev_trust, true);
end $$;

create or replace function public.receive_purchase(p_id uuid, p_date date, p_note text default null, p_asset jsonb default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_prev_trust text; pr public.purchase_requests; v_asset uuid; v_cat uuid;
begin
  v_prev_trust := coalesce(current_setting('smdw.trusted', true), '');
  perform set_config('smdw.trusted', 'on', true);
  select * into pr from public.purchase_requests where id = p_id for update;
  if not found then raise exception 'Pengajuan tidak ditemukan' using errcode = 'P0002'; end if;
  if not (public.has_permission('purchases.update') or (pr.created_by = public.current_user_id() and public.has_permission('purchases.create'))) then
    raise exception 'Anda tidak memiliki izin untuk tindakan ini' using errcode = '42501';
  end if;
  if pr.status <> 'dibayar' then raise exception 'Barang hanya dapat diterima setelah dibayar' using errcode = '22023'; end if;
  if p_date is null or p_date > public.jakarta_today() then raise exception 'Tanggal terima tidak valid' using errcode = '22023'; end if;
  if p_asset is not null then
    v_cat := coalesce(nullif(p_asset->>'category_id', '')::uuid, pr.category_id);
    if v_cat is null then raise exception 'Pilih kategori aset' using errcode = '22023'; end if;
    insert into public.assets (category_id, name, year, acquired_date, acquisition_cost, condition, location, notes, photo_path, purchase_id)
    values (v_cat, coalesce(nullif(trim(p_asset->>'name'), ''), pr.item_name), extract(year from p_date)::int, p_date, coalesce(pr.paid_amount, pr.est_price),
            'baik', nullif(trim(p_asset->>'location'), ''), 'Dari pengajuan ' || pr.number, pr.photo_path, pr.id)
    returning id into v_asset;
  end if;
  update public.purchase_requests set status = 'diterima', received_at = p_date, received_note = nullif(trim(coalesce(p_note, '')), ''), asset_id = v_asset where id = p_id;
  perform set_config('smdw.trusted', v_prev_trust, true); return v_asset;
  perform set_config('smdw.trusted', v_prev_trust, true);
end $$;

create or replace function public.cancel_purchase(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare v_prev_trust text; pr public.purchase_requests;
begin
  v_prev_trust := coalesce(current_setting('smdw.trusted', true), '');
  perform set_config('smdw.trusted', 'on', true);
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Alasan pembatalan wajib diisi' using errcode = '22023'; end if;
  select * into pr from public.purchase_requests where id = p_id for update;
  if not found then raise exception 'Pengajuan tidak ditemukan' using errcode = 'P0002'; end if;
  if not (public.has_permission('purchases.cancel') or (pr.created_by = public.current_user_id() and pr.status = 'diajukan')) then
    raise exception 'Anda tidak memiliki izin untuk tindakan ini' using errcode = '42501';
  end if;
  if pr.status not in ('diajukan','disetujui') then raise exception 'Pengajuan yang sudah dibayar tidak dapat dibatalkan; batalkan pengeluarannya lebih dulu' using errcode = '22023'; end if;
  update public.purchase_requests set status = 'dibatalkan', cancelled_at = now(), cancelled_by = public.current_user_id(), cancel_reason = trim(p_reason) where id = p_id;
  perform set_config('smdw.trusted', v_prev_trust, true);
end $$;

-- Pembatalan pengeluaran pembelian mengembalikan pengajuan ke "disetujui"
create or replace function public.cancel_expense(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare v_prev_trust text; ex public.expenses; tx public.cash_transactions;
begin
  v_prev_trust := coalesce(current_setting('smdw.trusted', true), '');
  perform set_config('smdw.trusted', 'on', true);
  perform public.assert_permission('expenses.cancel');
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Alasan pembatalan wajib diisi' using errcode = '22023'; end if;
  select * into ex from public.expenses where id = p_id for update;
  if not found then raise exception 'Pengeluaran tidak ditemukan' using errcode = 'P0002'; end if;
  if ex.status = 'cancelled' then perform set_config('smdw.trusted', v_prev_trust, true); return; end if;
  if exists (select 1 from public.purchase_requests where expense_id = p_id and status = 'diterima') then
    raise exception 'Pengeluaran ini milik pengajuan pembelian yang barangnya sudah diterima' using errcode = '22023';
  end if;
  update public.expenses set status = 'cancelled', cancelled_at = now(), cancelled_by = public.current_user_id(), cancel_reason = trim(p_reason) where id = p_id;
  select * into tx from public.cash_transactions where source_type = 'expense' and source_id = p_id;
  insert into public.cash_transactions (account_id, tx_date, direction, amount, category, description, source_type, reversal_of, invoice_id)
  values (tx.account_id, public.jakarta_today(), 'in', tx.amount, tx.category, 'Pembatalan: ' || tx.description || ' (' || trim(p_reason) || ')', 'reversal', tx.id, tx.invoice_id);
  update public.purchase_requests set status = 'disetujui', expense_id = null, paid_amount = null, paid_at = null
   where expense_id = p_id and status = 'dibayar';
  perform set_config('smdw.trusted', v_prev_trust, true);
end $$;

-- ---------------------------------------------------------------------------
-- 6. Alur surat keluar: draft → menunggu persetujuan → disetujui (nomor dikunci)
--    → ditandatangani → dikirim → arsip. Pimpinan dapat mengembalikan ke draft.
-- ---------------------------------------------------------------------------
create or replace function public.outgoing_step(p_id uuid, p_step text, p jsonb default '{}'::jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare v_prev_trust text; ol public.outgoing_letters;
begin
  v_prev_trust := coalesce(current_setting('smdw.trusted', true), '');
  perform set_config('smdw.trusted', 'on', true);
  perform public.assert_permission('outgoing_letters.update');
  select * into ol from public.outgoing_letters where id = p_id for update;
  if not found then raise exception 'Surat tidak ditemukan' using errcode = 'P0002'; end if;
  if p_step = 'submit' then
    if ol.status <> 'draft' then raise exception 'Hanya draft yang dapat diajukan' using errcode = '22023'; end if;
    if length(trim(coalesce(ol.body, ''))) < 10 and ol.draft_path is null then raise exception 'Isi surat atau unggah draft terlebih dahulu' using errcode = '22023'; end if;
    update public.outgoing_letters set status = 'menunggu' where id = p_id;
    insert into public.outgoing_letter_reviews (letter_id, decision) values (p_id, 'diajukan');
  elsif p_step = 'sign' then
    if ol.status <> 'disetujui' then raise exception 'Surat belum disetujui' using errcode = '22023'; end if;
    update public.outgoing_letters set status = 'ditandatangani', signed_path = coalesce(nullif(p->>'signed_path', ''), signed_path) where id = p_id;
  elsif p_step = 'send' then
    if ol.status not in ('disetujui','ditandatangani') then raise exception 'Surat belum siap dikirim' using errcode = '22023'; end if;
    if (p->>'sent_at') is null or (p->>'sent_at')::date > public.jakarta_today() then raise exception 'Tanggal kirim tidak valid' using errcode = '22023'; end if;
    update public.outgoing_letters set status = 'dikirim', sent_at = (p->>'sent_at')::date, sent_via = left(nullif(trim(p->>'sent_via'), ''), 60),
           sent_proof_path = nullif(p->>'sent_proof_path', '') where id = p_id;
  elsif p_step = 'archive' then
    if ol.status <> 'dikirim' then raise exception 'Hanya surat terkirim yang dapat diarsipkan' using errcode = '22023'; end if;
    update public.outgoing_letters set status = 'arsip' where id = p_id;
  else
    raise exception 'Langkah tidak dikenal' using errcode = '22023';
  end if;
  perform set_config('smdw.trusted', v_prev_trust, true);
end $$;

create or replace function public.review_outgoing(p_id uuid, p_approve boolean, p_note text default null) returns text
language plpgsql security definer set search_path = public as $$
declare v_prev_trust text; ol public.outgoing_letters; v_note text := nullif(trim(coalesce(p_note, '')), ''); v_date date; v_no text;
begin
  v_prev_trust := coalesce(current_setting('smdw.trusted', true), '');
  perform set_config('smdw.trusted', 'on', true);
  perform public.assert_permission('outgoing_letters.approve');
  select * into ol from public.outgoing_letters where id = p_id for update;
  if not found then raise exception 'Surat tidak ditemukan' using errcode = 'P0002'; end if;
  if ol.status <> 'menunggu' then raise exception 'Surat ini tidak sedang menunggu persetujuan' using errcode = '22023'; end if;
  if not p_approve and length(coalesce(v_note, '')) < 3 then raise exception 'Tuliskan catatan perbaikan' using errcode = '22023'; end if;
  insert into public.outgoing_letter_reviews (letter_id, decision, note) values (p_id, case when p_approve then 'disetujui' else 'dikembalikan' end, v_note);
  if p_approve then
    v_date := coalesce(ol.letter_date, public.jakarta_today());
    v_no := coalesce(ol.number, public.issue_document_number('outgoing_letter', v_date));
    update public.outgoing_letters set status = 'disetujui', number = v_no, letter_date = v_date, approved_at = now(),
           approved_by = public.current_user_id(), review_note = v_note where id = p_id;
    perform set_config('smdw.trusted', v_prev_trust, true); return v_no;
  end if;
  update public.outgoing_letters set status = 'draft', review_note = v_note where id = p_id;
  perform set_config('smdw.trusted', v_prev_trust, true); return null;
  perform set_config('smdw.trusted', v_prev_trust, true);
end $$;

create or replace function public.cancel_outgoing(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare v_prev_trust text; ol public.outgoing_letters;
begin
  v_prev_trust := coalesce(current_setting('smdw.trusted', true), '');
  perform set_config('smdw.trusted', 'on', true);
  perform public.assert_permission('outgoing_letters.cancel');
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Alasan pembatalan wajib diisi' using errcode = '22023'; end if;
  select * into ol from public.outgoing_letters where id = p_id for update;
  if not found then raise exception 'Surat tidak ditemukan' using errcode = 'P0002'; end if;
  if ol.status in ('dikirim','arsip','dibatalkan') then raise exception 'Surat yang sudah dikirim tidak dapat dibatalkan' using errcode = '22023'; end if;
  update public.outgoing_letters set status = 'dibatalkan', cancelled_at = now(), cancelled_by = public.current_user_id(), cancel_reason = trim(p_reason) where id = p_id;
  perform set_config('smdw.trusted', v_prev_trust, true);
end $$;

-- ---------------------------------------------------------------------------
-- 7. RLS & hak akses tabel
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['asset_categories','assets','purchase_requests','purchase_approvals','incoming_letters','dispositions',
                           'outgoing_letters','outgoing_letter_reviews','document_archives','meetings','members','member_history','guestbook_entries'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke insert, update, delete, truncate on public.%I from authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
  foreach t in array array['asset_categories','assets','purchase_requests','incoming_letters','dispositions','outgoing_letters',
                           'document_archives','meetings','members','guestbook_entries'] loop
    execute format('grant insert, update on public.%I to authenticated', t);
  end loop;
end $$;
grant delete on public.guestbook_entries to authenticated;

-- Aset
drop policy if exists asset_categories_read on public.asset_categories;
create policy asset_categories_read on public.asset_categories for select using (public.has_permission('assets.read') or public.has_permission('purchases.read'));
drop policy if exists asset_categories_insert on public.asset_categories;
create policy asset_categories_insert on public.asset_categories for insert with check (public.has_permission('numbering.update'));
drop policy if exists asset_categories_update on public.asset_categories;
create policy asset_categories_update on public.asset_categories for update using (public.has_permission('numbering.update')) with check (public.has_permission('numbering.update'));

drop policy if exists assets_read on public.assets;
create policy assets_read on public.assets for select using (public.has_permission('assets.read'));
drop policy if exists assets_insert on public.assets;
create policy assets_insert on public.assets for insert with check (public.has_permission('assets.create'));
drop policy if exists assets_update on public.assets;
create policy assets_update on public.assets for update
  using (public.has_permission('assets.update') or public.has_permission('assets.delete'))
  with check (public.has_permission('assets.update') or public.has_permission('assets.delete'));

-- Pengajuan pembelian
drop policy if exists purchases_read on public.purchase_requests;
create policy purchases_read on public.purchase_requests for select using (public.has_permission('purchases.read'));
drop policy if exists purchases_insert on public.purchase_requests;
create policy purchases_insert on public.purchase_requests for insert with check (public.has_permission('purchases.create'));
drop policy if exists purchases_update on public.purchase_requests;
create policy purchases_update on public.purchase_requests for update
  using (public.has_permission('purchases.create') and status = 'diajukan')
  with check (public.has_permission('purchases.create'));
drop policy if exists purchase_approvals_read on public.purchase_approvals;
create policy purchase_approvals_read on public.purchase_approvals for select using (public.has_permission('purchases.read'));

-- Surat masuk & disposisi
drop policy if exists incoming_read on public.incoming_letters;
create policy incoming_read on public.incoming_letters for select using (
  public.has_permission('incoming_letters.read')
  or exists (select 1 from public.dispositions d where d.letter_id = incoming_letters.id and d.assignee_id = public.current_user_id()));
drop policy if exists incoming_insert on public.incoming_letters;
create policy incoming_insert on public.incoming_letters for insert with check (public.has_permission('incoming_letters.create'));
drop policy if exists incoming_update on public.incoming_letters;
create policy incoming_update on public.incoming_letters for update
  using (public.has_permission('incoming_letters.update') or public.has_permission('incoming_letters.delete'))
  with check (public.has_permission('incoming_letters.update') or public.has_permission('incoming_letters.delete'));

drop policy if exists dispositions_read on public.dispositions;
create policy dispositions_read on public.dispositions for select using (
  public.has_permission('dispositions.read') or public.has_permission('incoming_letters.read') or assignee_id = public.current_user_id());
drop policy if exists dispositions_insert on public.dispositions;
create policy dispositions_insert on public.dispositions for insert with check (public.has_permission('dispositions.create'));
drop policy if exists dispositions_update on public.dispositions;
create policy dispositions_update on public.dispositions for update
  using (public.has_permission('dispositions.update') or public.has_permission('dispositions.create') or assignee_id = public.current_user_id())
  with check (public.has_permission('dispositions.update') or public.has_permission('dispositions.create') or assignee_id = public.current_user_id());

-- Surat keluar
drop policy if exists outgoing_read on public.outgoing_letters;
create policy outgoing_read on public.outgoing_letters for select using (public.has_permission('outgoing_letters.read'));
drop policy if exists outgoing_insert on public.outgoing_letters;
create policy outgoing_insert on public.outgoing_letters for insert with check (public.has_permission('outgoing_letters.create'));
drop policy if exists outgoing_update on public.outgoing_letters;
create policy outgoing_update on public.outgoing_letters for update
  using (public.has_permission('outgoing_letters.update')) with check (public.has_permission('outgoing_letters.update'));
drop policy if exists outgoing_reviews_read on public.outgoing_letter_reviews;
create policy outgoing_reviews_read on public.outgoing_letter_reviews for select using (public.has_permission('outgoing_letters.read'));

-- Arsip: dokumen "terbatas" hanya untuk pengelola arsip & Pimpinan
drop policy if exists archives_read on public.document_archives;
create policy archives_read on public.document_archives for select using (
  public.has_permission('archives.read')
  and (access = 'internal' or public.has_permission('archives.update') or public.current_role_key() in ('pimpinan','super_admin')));
drop policy if exists archives_insert on public.document_archives;
create policy archives_insert on public.document_archives for insert with check (public.has_permission('archives.create'));
drop policy if exists archives_update on public.document_archives;
create policy archives_update on public.document_archives for update
  using (public.has_permission('archives.update') or public.has_permission('archives.delete'))
  with check (public.has_permission('archives.update') or public.has_permission('archives.delete'));

-- Rapat, pengurus, buku tamu
drop policy if exists meetings_read on public.meetings;
create policy meetings_read on public.meetings for select using (public.has_permission('meetings.read'));
drop policy if exists meetings_insert on public.meetings;
create policy meetings_insert on public.meetings for insert with check (public.has_permission('meetings.create'));
drop policy if exists meetings_update on public.meetings;
create policy meetings_update on public.meetings for update using (public.has_permission('meetings.update')) with check (public.has_permission('meetings.update'));

drop policy if exists members_read on public.members;
create policy members_read on public.members for select using (public.has_permission('members.read'));
drop policy if exists members_insert on public.members;
create policy members_insert on public.members for insert with check (public.has_permission('members.create'));
drop policy if exists members_update on public.members;
create policy members_update on public.members for update using (public.has_permission('members.update')) with check (public.has_permission('members.update'));
drop policy if exists member_history_read on public.member_history;
create policy member_history_read on public.member_history for select using (public.has_permission('members.read'));

drop policy if exists guestbook_read on public.guestbook_entries;
create policy guestbook_read on public.guestbook_entries for select using (public.has_permission('guestbook.read'));
drop policy if exists guestbook_insert on public.guestbook_entries;
create policy guestbook_insert on public.guestbook_entries for insert with check (public.has_permission('guestbook.create'));
drop policy if exists guestbook_update on public.guestbook_entries;
create policy guestbook_update on public.guestbook_entries for update using (public.has_permission('guestbook.update')) with check (public.has_permission('guestbook.update'));
drop policy if exists guestbook_delete on public.guestbook_entries;
create policy guestbook_delete on public.guestbook_entries for delete using (public.has_permission('guestbook.delete'));

do $$
declare f text;
begin
  foreach f in array array[
    'decide_purchase(uuid, boolean, text)', 'pay_purchase(uuid, uuid, numeric, date, uuid, text)',
    'receive_purchase(uuid, date, text, jsonb)', 'cancel_purchase(uuid, text)', 'cancel_expense(uuid, text)',
    'outgoing_step(uuid, text, jsonb)', 'review_outgoing(uuid, boolean, text)', 'cancel_outgoing(uuid, text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- Direktori staf (nama + role saja, tanpa email) untuk menampilkan pengaju, penerima disposisi, dll.
create or replace function public.staff_directory() returns table (id uuid, full_name text, role_key text, role_name text)
language sql stable security definer set search_path = public as $$
  select pr.id, coalesce(nullif(trim(pr.full_name), ''), split_part(pr.email, '@', 1)), r.key, r.name
  from public.profiles pr join public.roles r on r.id = pr.role_id
  where pr.is_active and public.has_permission('dashboard.read')
  order by 2
$$;
revoke all on function public.staff_directory() from public, anon;
grant execute on function public.staff_directory() to authenticated;

-- ---------------------------------------------------------------------------
-- 8. Penyimpanan privat dokumen kantor (folder → izin modul)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('office', 'office', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','application/pdf'];

create or replace function public.office_folder_module(p_folder text) returns text
language sql immutable as $$
  select case p_folder
    when 'aset' then 'assets' when 'pembelian' then 'purchases' when 'surat-masuk' then 'incoming_letters'
    when 'surat-keluar' then 'outgoing_letters' when 'arsip' then 'archives' when 'notulen' then 'meetings'
    when 'pengurus' then 'members' end
$$;

drop policy if exists office_objects_read on storage.objects;
create policy office_objects_read on storage.objects for select to authenticated using (
  bucket_id = 'office' and public.has_permission(public.office_folder_module((storage.foldername(name))[1]) || '.read'));
drop policy if exists office_objects_insert on storage.objects;
create policy office_objects_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'office' and (public.has_permission(public.office_folder_module((storage.foldername(name))[1]) || '.create')
    or public.has_permission(public.office_folder_module((storage.foldername(name))[1]) || '.update')));

-- ---------------------------------------------------------------------------
-- 9. Activity log: label juga dari perihal / nama barang / instruksi
-- ---------------------------------------------------------------------------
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
  label := coalesce(label,
    case when rec->>'number' is not null and coalesce(rec->>'subject', rec->>'item_name', rec->>'name') is not null
         then (rec->>'number') || ' — ' || coalesce(rec->>'subject', rec->>'item_name', rec->>'name') end,
    rec->>'number', rec->>'subject', rec->>'item_name', rec->>'title', rec->>'name', rec->>'party', rec->>'full_name',
    rec->>'instruction', rec->>'label', rec->>'section_key', rec->>'description', rec->>'key', rec->>'filename', rec->>'email', rec->>'id');

  select pr.email, ro.key into uemail, urole
  from public.profiles pr left join public.roles ro on ro.id = pr.role_id
  where pr.id = public.current_user_id();

  insert into public.activity_logs (user_id, user_email, actor_role, action, table_name, record_id, summary, changes)
  values (public.current_user_id(), uemail, urole, act, tg_table_name,
          case when rec ? 'id' then (rec->>'id')::uuid end, left(label, 200), diff);
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
