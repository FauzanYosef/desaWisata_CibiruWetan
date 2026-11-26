-- =============================================================================
-- 0015_smdw_finance.sql — SMDW tahap 2: penjualan, invoice, konsumen, pembayaran,
-- kas, pengeluaran, hutang-piutang, dan agenda organisasi.
--
-- Aturan (Spesifikasi SMDW §5, §10):
-- • Buku kas (cash_transactions) hanya bisa DITAMBAH. Tidak ada ubah/hapus; pembatalan
--   memakai baris pembalik (reversal). Saldo selalu dihitung dari buku, bukan diketik.
-- • Setiap pembayaran terkonfirmasi = tepat satu kas masuk (idempotent lewat request_id
--   dan unique (source_type, source_id)).
-- • Status invoice dihitung ulang dari pembayaran; lunas → satu agenda kunjungan (unique).
-- • Keuntungan kegiatan hanya angka laporan, tidak pernah diposting sebagai kas.
-- • Semua penulisan uang lewat fungsi SECURITY DEFINER yang memeriksa izin & mengunci baris.
-- Aman dijalankan ulang.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Utilitas
-- ---------------------------------------------------------------------------
create or replace function public.jakarta_today() returns date
language sql stable as $$ select (now() at time zone 'Asia/Jakarta')::date $$;

-- Sama dengan normalizePhone() di src/lib/utils
create or replace function public.norm_phone(p text) returns text
language sql immutable as $$
  select case
    when d = '' then null
    when d like '62%' then d
    when d like '0%' then '62' || substr(d, 2)
    else d end
  from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') as d) x
$$;

create or replace function public.assert_permission(p_code text) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_permission(p_code) then
    raise exception 'Anda tidak memiliki izin untuk tindakan ini' using errcode = '42501';
  end if;
end $$;

create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.current_role_key() = 'super_admin', false)
$$;

-- Anggota boleh membatalkan invoice miliknya yang belum dibayar
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r, public.permissions p where r.key = 'anggota' and p.code = 'sales.cancel'
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Tabel
-- ---------------------------------------------------------------------------
create table if not exists public.consumers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 160),
  institution text check (length(institution) <= 160),
  phone text check (length(phone) <= 30),
  phone_norm text,
  city text check (length(city) <= 80),
  email text check (length(email) <= 160),
  notes text check (length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null
);
create unique index if not exists consumers_phone_uq on public.consumers (phone_norm) where phone_norm is not null;
create index if not exists consumers_name_idx on public.consumers (lower(name));

create table if not exists public.cash_accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) between 2 and 80),
  kind text not null default 'tunai' check (kind in ('tunai','bank','lainnya')),
  opening_balance numeric(14,0) not null default 0,
  opening_date date not null default public.jakarta_today(),
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null
);
insert into public.cash_accounts (name, kind, sort_order) values ('Kas Tunai', 'tunai', 1), ('Rekening Bank', 'bank', 2)
on conflict (name) do nothing;

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  consumer_id uuid references public.consumers(id) on delete restrict,
  addressed_to text not null check (length(trim(addressed_to)) between 2 and 160),
  institution text check (length(institution) <= 160),
  phone text check (length(phone) <= 30),
  city text check (length(city) <= 80),
  package_id uuid references public.tourism_packages(id) on delete set null,
  participants int check (participants is null or participants between 1 and 100000),
  issue_date date not null default public.jakarta_today(),
  visit_date date not null,
  due_date date,
  discount numeric(14,0) not null default 0 check (discount >= 0),
  subtotal numeric(14,0) not null default 0,
  total numeric(14,0) not null default 0 check (total >= 0),
  paid_amount numeric(14,0) not null default 0 check (paid_amount >= 0),
  status text not null default 'unpaid' check (status in ('unpaid','partial','paid','cancelled')),
  notes text check (length(notes) <= 2000),
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles(id) on delete set null,
  cancel_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null
);
create index if not exists invoices_status_idx on public.invoices (status, issue_date desc);
create index if not exists invoices_consumer_idx on public.invoices (consumer_id);
create index if not exists invoices_visit_idx on public.invoices (visit_date);

create table if not exists public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  kind text not null default 'custom' check (kind in ('package','product','custom')),
  ref_id uuid,
  description text not null check (length(trim(description)) between 1 and 200),
  qty numeric(10,2) not null check (qty > 0 and qty <= 100000),
  unit_price numeric(14,0) not null check (unit_price >= 0),
  amount numeric(14,0) generated always as (round(qty * unit_price)) stored,
  sort_order int not null default 0
);
create index if not exists invoice_items_invoice_idx on public.invoice_items (invoice_id, sort_order);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete restrict,
  request_id uuid not null unique,
  paid_at date not null,
  amount numeric(14,0) not null check (amount > 0),
  method text not null check (method in ('tunai','transfer','qris','lainnya')),
  account_id uuid not null references public.cash_accounts(id) on delete restrict,
  proof_path text check (length(proof_path) <= 300),
  note text check (length(note) <= 500),
  status text not null default 'confirmed' check (status in ('confirmed','cancelled')),
  confirmed_by uuid references public.profiles(id) on delete set null,
  confirmed_at timestamptz not null default now(),
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles(id) on delete set null,
  cancel_reason text
);
create index if not exists payments_invoice_idx on public.payments (invoice_id);
create index if not exists payments_date_idx on public.payments (paid_at desc);

create table if not exists public.cash_transactions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.cash_accounts(id) on delete restrict,
  tx_date date not null,
  direction text not null check (direction in ('in','out')),
  amount numeric(14,0) not null check (amount > 0),
  category text not null check (length(category) between 2 and 60),
  description text not null check (length(description) between 2 and 300),
  source_type text not null check (source_type in ('payment','expense','debt_payment','manual','reversal')),
  source_id uuid,
  invoice_id uuid references public.invoices(id) on delete restrict,
  reversal_of uuid unique references public.cash_transactions(id) on delete restrict,
  request_id uuid unique,
  created_by uuid references public.profiles(id) on delete set null default public.current_user_id(),
  created_at timestamptz not null default now(),
  check ((source_type = 'reversal') = (reversal_of is not null))
);
create unique index if not exists cash_tx_source_uq on public.cash_transactions (source_type, source_id)
  where source_type in ('payment','expense','debt_payment');
create index if not exists cash_tx_account_idx on public.cash_transactions (account_id, tx_date desc, created_at desc);
create index if not exists cash_tx_invoice_idx on public.cash_transactions (invoice_id) where invoice_id is not null;

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique,
  expense_date date not null,
  account_id uuid not null references public.cash_accounts(id) on delete restrict,
  invoice_id uuid references public.invoices(id) on delete restrict,
  category text not null check (length(category) between 2 and 60),
  description text not null check (length(trim(description)) between 2 and 300),
  total numeric(14,0) not null check (total > 0),
  proof_path text check (length(proof_path) <= 300),
  status text not null default 'posted' check (status in ('posted','cancelled')),
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles(id) on delete set null,
  cancel_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null
);
create index if not exists expenses_invoice_idx on public.expenses (invoice_id) where invoice_id is not null;
create index if not exists expenses_date_idx on public.expenses (expense_date desc);

create table if not exists public.expense_items (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references public.expenses(id) on delete restrict,
  description text not null check (length(trim(description)) between 1 and 200),
  qty numeric(10,2) not null check (qty > 0 and qty <= 100000),
  unit_price numeric(14,0) not null check (unit_price >= 0),
  amount numeric(14,0) generated always as (round(qty * unit_price)) stored,
  sort_order int not null default 0
);
create index if not exists expense_items_expense_idx on public.expense_items (expense_id, sort_order);

create table if not exists public.debts (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('hutang','piutang')),
  party text not null check (length(trim(party)) between 2 and 160),
  description text check (length(description) <= 1000),
  amount numeric(14,0) not null check (amount > 0),
  issued_date date not null,
  due_date date,
  paid_amount numeric(14,0) not null default 0 check (paid_amount >= 0),
  status text not null default 'open' check (status in ('open','partial','paid','cancelled')),
  attachment_path text check (length(attachment_path) <= 300),
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles(id) on delete set null,
  cancel_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  check (paid_amount <= amount)
);
create index if not exists debts_status_idx on public.debts (status, due_date);

create table if not exists public.debt_payments (
  id uuid primary key default gen_random_uuid(),
  debt_id uuid not null references public.debts(id) on delete restrict,
  request_id uuid not null unique,
  paid_at date not null,
  amount numeric(14,0) not null check (amount > 0),
  account_id uuid not null references public.cash_accounts(id) on delete restrict,
  note text check (length(note) <= 500),
  status text not null default 'confirmed' check (status in ('confirmed','cancelled')),
  created_by uuid references public.profiles(id) on delete set null default public.current_user_id(),
  created_at timestamptz not null default now(),
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles(id) on delete set null,
  cancel_reason text
);
create index if not exists debt_payments_debt_idx on public.debt_payments (debt_id);

create table if not exists public.agendas (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 2 and 200),
  kind text not null default 'rapat' check (kind in ('kunjungan','rapat','pelatihan','studi_banding','undangan','lainnya')),
  starts_at timestamptz not null,
  ends_at timestamptz,
  location text check (length(location) <= 200),
  description text check (length(description) <= 3000),
  participants int check (participants is null or participants between 1 and 100000),
  invoice_id uuid unique references public.invoices(id) on delete restrict,
  consumer_id uuid references public.consumers(id) on delete set null,
  status text not null default 'terjadwal' check (status in ('terjadwal','selesai','dibatalkan')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  check (ends_at is null or ends_at >= starts_at)
);
create index if not exists agendas_starts_idx on public.agendas (starts_at);

-- ---------------------------------------------------------------------------
-- Trigger: kolom audit, nomor telepon, activity log, buku kas append-only
-- ---------------------------------------------------------------------------
create or replace function public.tg_consumer_phone() returns trigger
language plpgsql as $$ begin new.phone_norm := public.norm_phone(new.phone); return new; end $$;
drop trigger if exists tg_phone on public.consumers;
create trigger tg_phone before insert or update on public.consumers for each row execute function public.tg_consumer_phone();

create or replace function public.tg_append_only() returns trigger
language plpgsql as $$
begin
  raise exception 'Data % tidak boleh diubah atau dihapus; gunakan pembatalan (reversal).', tg_table_name using errcode = '42501';
end $$;
drop trigger if exists tg_append_only on public.cash_transactions;
create trigger tg_append_only before update or delete on public.cash_transactions for each row execute function public.tg_append_only();
drop trigger if exists tg_append_only on public.expense_items;
create trigger tg_append_only before update or delete on public.expense_items for each row execute function public.tg_append_only();

-- Transaksi yang sudah ada tidak boleh dihapus (pembatalan memakai status)
create or replace function public.tg_no_delete() returns trigger
language plpgsql as $$
begin raise exception 'Data % tidak boleh dihapus; gunakan pembatalan.', tg_table_name using errcode = '42501'; end $$;

do $$
declare t text;
begin
  foreach t in array array['consumers','cash_accounts','invoices','expenses','debts','agendas'] loop
    execute format('drop trigger if exists tg_audit on public.%I', t);
    execute format('create trigger tg_audit before insert or update on public.%I for each row execute function public.tg_audit_columns()', t);
  end loop;
  foreach t in array array['consumers','cash_accounts','invoices','payments','cash_transactions','expenses','debts','debt_payments','agendas'] loop
    execute format('drop trigger if exists tg_log on public.%I', t);
    execute format('create trigger tg_log after insert or update or delete on public.%I for each row execute function public.tg_activity_log()', t);
  end loop;
  foreach t in array array['invoices','payments','expenses','debts','debt_payments','cash_accounts','consumers'] loop
    execute format('drop trigger if exists tg_no_delete on public.%I', t);
    execute format('create trigger tg_no_delete before delete on public.%I for each row execute function public.tg_no_delete()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Saldo kas (dihitung dari buku)
-- ---------------------------------------------------------------------------
create or replace view public.cash_balances with (security_invoker = true) as
  select a.id, a.name, a.kind, a.opening_balance, a.opening_date, a.is_active, a.sort_order,
         coalesce(sum(t.amount) filter (where t.direction = 'in'), 0)::numeric(14,0) as total_in,
         coalesce(sum(t.amount) filter (where t.direction = 'out'), 0)::numeric(14,0) as total_out,
         (a.opening_balance + coalesce(sum(case when t.direction = 'in' then t.amount else -t.amount end), 0))::numeric(14,0) as balance
  from public.cash_accounts a
  left join public.cash_transactions t on t.account_id = a.id
  group by a.id;

-- ---------------------------------------------------------------------------
-- Inti: hitung ulang invoice (+ agenda kunjungan saat lunas)
-- ---------------------------------------------------------------------------
create or replace function public.recompute_invoice(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare inv public.invoices; sub numeric; paid numeric; st text;
begin
  select * into inv from public.invoices where id = p_id for update;
  if not found then return; end if;
  select coalesce(sum(amount), 0) into sub from public.invoice_items where invoice_id = p_id;
  select coalesce(sum(amount), 0) into paid from public.payments where invoice_id = p_id and status = 'confirmed';
  st := case
    when inv.cancelled_at is not null then 'cancelled'
    when paid >= greatest(sub - inv.discount, 0) and greatest(sub - inv.discount, 0) > 0 then 'paid'
    when paid > 0 then 'partial'
    else 'unpaid' end;
  update public.invoices set subtotal = sub, total = greatest(sub - inv.discount, 0), paid_amount = paid, status = st where id = p_id;
  if st = 'paid' then
    insert into public.agendas (title, kind, starts_at, location, description, participants, invoice_id, consumer_id, created_by, updated_by)
    values ('Kunjungan ' || coalesce(nullif(inv.institution, ''), inv.addressed_to), 'kunjungan',
            (inv.visit_date::timestamp + time '08:00') at time zone 'Asia/Jakarta', 'Desa Wisata Cibiru Wetan',
            'Dibuat otomatis dari invoice ' || inv.number || ' yang telah lunas.', inv.participants, inv.id, inv.consumer_id,
            public.current_user_id(), public.current_user_id())
    on conflict (invoice_id) do nothing;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Invoice: simpan (buat/ubah) & batalkan
-- p: {id?, addressed_to, institution, phone, city, package_id, participants, issue_date,
--     visit_date, due_date, discount, notes, items:[{kind, ref_id, description, qty, unit_price}]}
-- ---------------------------------------------------------------------------
create or replace function public.save_invoice(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid := nullif(p->>'id', '')::uuid;
  inv public.invoices;
  v_consumer uuid;
  v_phone text := nullif(trim(p->>'phone'), '');
  v_issue date := coalesce(nullif(p->>'issue_date', '')::date, public.jakarta_today());
  it jsonb;
  n int := 0;
begin
  if jsonb_typeof(p->'items') <> 'array' or jsonb_array_length(p->'items') = 0 then
    raise exception 'Invoice harus memiliki minimal satu rincian' using errcode = '22023';
  end if;
  if jsonb_array_length(p->'items') > 50 then raise exception 'Maksimal 50 rincian' using errcode = '22023'; end if;
  if nullif(p->>'visit_date', '') is null then raise exception 'Tanggal kunjungan wajib diisi' using errcode = '22023'; end if;

  if v_id is null then
    perform public.assert_permission('sales.create');
  else
    perform public.assert_permission('sales.update');
    select * into inv from public.invoices where id = v_id for update;
    if not found then raise exception 'Invoice tidak ditemukan' using errcode = 'P0002'; end if;
    if inv.created_by is distinct from public.current_user_id() and not public.is_super_admin() then
      raise exception 'Hanya pembuat invoice yang dapat mengubahnya' using errcode = '42501';
    end if;
    if inv.status <> 'unpaid' or inv.paid_amount > 0 then
      raise exception 'Invoice yang sudah dibayar atau dibatalkan tidak dapat diubah' using errcode = '22023';
    end if;
  end if;

  -- konsumen: cocokkan dengan nomor HP, perbarui datanya; jika tidak ada, buat baru
  if v_phone is not null and public.norm_phone(v_phone) is not null then
    select id into v_consumer from public.consumers where phone_norm = public.norm_phone(v_phone);
  end if;
  if v_consumer is not null then
    update public.consumers set name = trim(p->>'addressed_to'),
      institution = coalesce(nullif(trim(p->>'institution'), ''), institution),
      city = coalesce(nullif(trim(p->>'city'), ''), city), phone = v_phone
    where id = v_consumer;
  else
    insert into public.consumers (name, institution, phone, city)
    values (trim(p->>'addressed_to'), nullif(trim(p->>'institution'), ''), v_phone, nullif(trim(p->>'city'), ''))
    returning id into v_consumer;
  end if;

  if v_id is null then
    insert into public.invoices (number, consumer_id, addressed_to, institution, phone, city, package_id, participants,
      issue_date, visit_date, due_date, discount, notes)
    values (public.next_document_number('invoice', v_issue), v_consumer, trim(p->>'addressed_to'), nullif(trim(p->>'institution'), ''),
      v_phone, nullif(trim(p->>'city'), ''), nullif(p->>'package_id', '')::uuid, nullif(p->>'participants', '')::int,
      v_issue, (p->>'visit_date')::date, nullif(p->>'due_date', '')::date, coalesce(nullif(p->>'discount', '')::numeric, 0),
      nullif(trim(p->>'notes'), ''))
    returning id into v_id;
  else
    update public.invoices set consumer_id = v_consumer, addressed_to = trim(p->>'addressed_to'),
      institution = nullif(trim(p->>'institution'), ''), phone = v_phone, city = nullif(trim(p->>'city'), ''),
      package_id = nullif(p->>'package_id', '')::uuid, participants = nullif(p->>'participants', '')::int,
      visit_date = (p->>'visit_date')::date, due_date = nullif(p->>'due_date', '')::date,
      discount = coalesce(nullif(p->>'discount', '')::numeric, 0), notes = nullif(trim(p->>'notes'), '')
    where id = v_id;
    delete from public.invoice_items where invoice_id = v_id;
  end if;

  for it in select * from jsonb_array_elements(p->'items') loop
    insert into public.invoice_items (invoice_id, kind, ref_id, description, qty, unit_price, sort_order)
    values (v_id, coalesce(nullif(it->>'kind', ''), 'custom'), nullif(it->>'ref_id', '')::uuid, trim(it->>'description'),
      (it->>'qty')::numeric, (it->>'unit_price')::numeric, n);
    n := n + 1;
  end loop;

  perform public.recompute_invoice(v_id);
  return v_id;
end $$;

create or replace function public.cancel_invoice(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare inv public.invoices;
begin
  perform public.assert_permission('sales.cancel');
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Alasan pembatalan wajib diisi' using errcode = '22023'; end if;
  select * into inv from public.invoices where id = p_id for update;
  if not found then raise exception 'Invoice tidak ditemukan' using errcode = 'P0002'; end if;
  if inv.created_by is distinct from public.current_user_id() and not public.is_super_admin() then
    raise exception 'Hanya pembuat invoice yang dapat membatalkannya' using errcode = '42501';
  end if;
  if inv.status = 'cancelled' then return; end if;
  if inv.paid_amount > 0 then raise exception 'Batalkan pembayarannya terlebih dahulu' using errcode = '22023'; end if;
  update public.invoices set cancelled_at = now(), cancelled_by = public.current_user_id(), cancel_reason = trim(p_reason) where id = p_id;
  perform public.recompute_invoice(p_id);
end $$;

-- ---------------------------------------------------------------------------
-- Pembayaran
-- ---------------------------------------------------------------------------
create or replace function public.confirm_payment(p_request uuid, p_invoice uuid, p_amount numeric, p_date date, p_method text,
  p_account uuid, p_proof text default null, p_note text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare inv public.invoices; v_id uuid;
begin
  perform public.assert_permission('payments.create');
  select id into v_id from public.payments where request_id = p_request;
  if v_id is not null then return v_id; end if;               -- konfirmasi ulang: tidak membuat kas ganda
  select * into inv from public.invoices where id = p_invoice for update;
  if not found then raise exception 'Invoice tidak ditemukan' using errcode = 'P0002'; end if;
  select id into v_id from public.payments where request_id = p_request;  -- cek ulang setelah kunci
  if v_id is not null then return v_id; end if;
  if inv.status = 'cancelled' then raise exception 'Invoice sudah dibatalkan' using errcode = '22023'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Nominal harus lebih dari 0' using errcode = '22023'; end if;
  if p_amount > inv.total - inv.paid_amount then
    raise exception 'Nominal melebihi sisa tagihan (%)', inv.total - inv.paid_amount using errcode = '22023';
  end if;
  if p_date is null or p_date > public.jakarta_today() then raise exception 'Tanggal bayar tidak valid' using errcode = '22023'; end if;
  if not exists (select 1 from public.cash_accounts where id = p_account and is_active) then
    raise exception 'Akun kas tidak valid' using errcode = '22023';
  end if;
  insert into public.payments (invoice_id, request_id, paid_at, amount, method, account_id, proof_path, note, confirmed_by)
  values (p_invoice, p_request, p_date, round(p_amount), p_method, p_account, nullif(p_proof, ''), nullif(trim(p_note), ''), public.current_user_id())
  returning id into v_id;
  insert into public.cash_transactions (account_id, tx_date, direction, amount, category, description, source_type, source_id, invoice_id)
  values (p_account, p_date, 'in', round(p_amount), 'Penjualan', 'Pembayaran invoice ' || inv.number || ' — ' || inv.addressed_to, 'payment', v_id, p_invoice);
  perform public.recompute_invoice(p_invoice);
  return v_id;
end $$;

create or replace function public.cancel_payment(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare pay public.payments; tx public.cash_transactions;
begin
  perform public.assert_permission('payments.cancel');
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Alasan pembatalan wajib diisi' using errcode = '22023'; end if;
  select * into pay from public.payments where id = p_id for update;
  if not found then raise exception 'Pembayaran tidak ditemukan' using errcode = 'P0002'; end if;
  if pay.status = 'cancelled' then return; end if;
  perform 1 from public.invoices where id = pay.invoice_id for update;
  update public.payments set status = 'cancelled', cancelled_at = now(), cancelled_by = public.current_user_id(), cancel_reason = trim(p_reason) where id = p_id;
  select * into tx from public.cash_transactions where source_type = 'payment' and source_id = p_id;
  insert into public.cash_transactions (account_id, tx_date, direction, amount, category, description, source_type, reversal_of, invoice_id)
  values (tx.account_id, public.jakarta_today(), 'out', tx.amount, tx.category, 'Pembatalan: ' || tx.description || ' (' || trim(p_reason) || ')', 'reversal', tx.id, tx.invoice_id);
  perform public.recompute_invoice(pay.invoice_id);
end $$;

-- ---------------------------------------------------------------------------
-- Kas manual & pembalik
-- ---------------------------------------------------------------------------
create or replace function public.add_cash_transaction(p_request uuid, p_account uuid, p_date date, p_direction text,
  p_amount numeric, p_category text, p_description text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform public.assert_permission('cash.create');
  select id into v_id from public.cash_transactions where request_id = p_request;
  if v_id is not null then return v_id; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Nominal harus lebih dari 0' using errcode = '22023'; end if;
  if p_date is null or p_date > public.jakarta_today() then raise exception 'Tanggal tidak valid' using errcode = '22023'; end if;
  if not exists (select 1 from public.cash_accounts where id = p_account and is_active) then raise exception 'Akun kas tidak valid' using errcode = '22023'; end if;
  insert into public.cash_transactions (account_id, tx_date, direction, amount, category, description, source_type, request_id)
  values (p_account, p_date, p_direction, round(p_amount), trim(p_category), trim(p_description), 'manual', p_request)
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.reverse_cash_transaction(p_id uuid, p_reason text) returns uuid
language plpgsql security definer set search_path = public as $$
declare tx public.cash_transactions; v_id uuid;
begin
  perform public.assert_permission('cash.cancel');
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Alasan pembatalan wajib diisi' using errcode = '22023'; end if;
  select * into tx from public.cash_transactions where id = p_id for update;
  if not found then raise exception 'Transaksi tidak ditemukan' using errcode = 'P0002'; end if;
  if tx.source_type <> 'manual' then
    raise exception 'Transaksi ini dibatalkan dari modul asalnya (pembayaran/pengeluaran/hutang-piutang)' using errcode = '22023';
  end if;
  select id into v_id from public.cash_transactions where reversal_of = p_id;
  if v_id is not null then return v_id; end if;
  insert into public.cash_transactions (account_id, tx_date, direction, amount, category, description, source_type, reversal_of)
  values (tx.account_id, public.jakarta_today(), case tx.direction when 'in' then 'out' else 'in' end, tx.amount, tx.category,
          'Pembatalan: ' || tx.description || ' (' || trim(p_reason) || ')', 'reversal', tx.id)
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.save_cash_account(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid := nullif(p->>'id', '')::uuid;
begin
  perform public.assert_permission('cash.create');
  if v_id is null then
    insert into public.cash_accounts (name, kind, opening_balance, opening_date, sort_order)
    values (trim(p->>'name'), coalesce(p->>'kind', 'tunai'), coalesce(nullif(p->>'opening_balance', '')::numeric, 0),
            coalesce(nullif(p->>'opening_date', '')::date, public.jakarta_today()), coalesce(nullif(p->>'sort_order', '')::int, 0))
    returning id into v_id;
  else
    update public.cash_accounts set name = trim(p->>'name'), kind = coalesce(p->>'kind', kind),
      opening_balance = coalesce(nullif(p->>'opening_balance', '')::numeric, opening_balance),
      opening_date = coalesce(nullif(p->>'opening_date', '')::date, opening_date),
      is_active = coalesce((p->>'is_active')::boolean, is_active)
    where id = v_id;
    if not found then raise exception 'Akun tidak ditemukan' using errcode = 'P0002'; end if;
  end if;
  return v_id;
end $$;

-- ---------------------------------------------------------------------------
-- Pengeluaran (boleh terkait invoice → laporan keuntungan kegiatan)
-- p: {request_id, expense_date, account_id, invoice_id?, category, description, proof_path?, items:[{description, qty, unit_price}]}
-- ---------------------------------------------------------------------------
create or replace function public.create_expense(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_req uuid := (p->>'request_id')::uuid; v_total numeric := 0; it jsonb; n int := 0;
  v_date date := (p->>'expense_date')::date; v_inv uuid := nullif(p->>'invoice_id', '')::uuid; v_acc uuid := (p->>'account_id')::uuid;
begin
  perform public.assert_permission('expenses.create');
  select id into v_id from public.expenses where request_id = v_req;
  if v_id is not null then return v_id; end if;
  if jsonb_typeof(p->'items') <> 'array' or jsonb_array_length(p->'items') = 0 then raise exception 'Isi minimal satu rincian biaya' using errcode = '22023'; end if;
  if jsonb_array_length(p->'items') > 50 then raise exception 'Maksimal 50 rincian' using errcode = '22023'; end if;
  if v_date is null or v_date > public.jakarta_today() then raise exception 'Tanggal tidak valid' using errcode = '22023'; end if;
  if not exists (select 1 from public.cash_accounts where id = v_acc and is_active) then raise exception 'Akun kas tidak valid' using errcode = '22023'; end if;
  if v_inv is not null and not exists (select 1 from public.invoices where id = v_inv and status <> 'cancelled') then
    raise exception 'Invoice tidak valid' using errcode = '22023';
  end if;
  select coalesce(sum(round((i->>'qty')::numeric * (i->>'unit_price')::numeric)), 0) into v_total from jsonb_array_elements(p->'items') i;
  if v_total <= 0 then raise exception 'Total pengeluaran harus lebih dari 0' using errcode = '22023'; end if;
  insert into public.expenses (request_id, expense_date, account_id, invoice_id, category, description, total, proof_path)
  values (v_req, v_date, v_acc, v_inv, trim(p->>'category'), trim(p->>'description'), v_total, nullif(p->>'proof_path', ''))
  returning id into v_id;
  for it in select * from jsonb_array_elements(p->'items') loop
    insert into public.expense_items (expense_id, description, qty, unit_price, sort_order)
    values (v_id, trim(it->>'description'), (it->>'qty')::numeric, (it->>'unit_price')::numeric, n);
    n := n + 1;
  end loop;
  insert into public.cash_transactions (account_id, tx_date, direction, amount, category, description, source_type, source_id, invoice_id)
  values (v_acc, v_date, 'out', v_total, trim(p->>'category'), trim(p->>'description'), 'expense', v_id, v_inv);
  return v_id;
end $$;

create or replace function public.cancel_expense(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare ex public.expenses; tx public.cash_transactions;
begin
  perform public.assert_permission('expenses.cancel');
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Alasan pembatalan wajib diisi' using errcode = '22023'; end if;
  select * into ex from public.expenses where id = p_id for update;
  if not found then raise exception 'Pengeluaran tidak ditemukan' using errcode = 'P0002'; end if;
  if ex.status = 'cancelled' then return; end if;
  update public.expenses set status = 'cancelled', cancelled_at = now(), cancelled_by = public.current_user_id(), cancel_reason = trim(p_reason) where id = p_id;
  select * into tx from public.cash_transactions where source_type = 'expense' and source_id = p_id;
  insert into public.cash_transactions (account_id, tx_date, direction, amount, category, description, source_type, reversal_of, invoice_id)
  values (tx.account_id, public.jakarta_today(), 'in', tx.amount, tx.category, 'Pembatalan: ' || tx.description || ' (' || trim(p_reason) || ')', 'reversal', tx.id, tx.invoice_id);
end $$;

-- ---------------------------------------------------------------------------
-- Hutang-piutang
-- ---------------------------------------------------------------------------
create or replace function public.save_debt(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid := nullif(p->>'id', '')::uuid; d public.debts;
begin
  if v_id is null then
    perform public.assert_permission('debts.create');
    insert into public.debts (kind, party, description, amount, issued_date, due_date, attachment_path)
    values (p->>'kind', trim(p->>'party'), nullif(trim(p->>'description'), ''), (p->>'amount')::numeric,
            (p->>'issued_date')::date, nullif(p->>'due_date', '')::date, nullif(p->>'attachment_path', ''))
    returning id into v_id;
  else
    perform public.assert_permission('debts.update');
    select * into d from public.debts where id = v_id for update;
    if not found then raise exception 'Data tidak ditemukan' using errcode = 'P0002'; end if;
    if d.status = 'cancelled' then raise exception 'Data sudah dibatalkan' using errcode = '22023'; end if;
    if (p->>'amount')::numeric < d.paid_amount then raise exception 'Nominal tidak boleh lebih kecil dari yang sudah dibayar' using errcode = '22023'; end if;
    update public.debts set party = trim(p->>'party'), description = nullif(trim(p->>'description'), ''),
      amount = (p->>'amount')::numeric, issued_date = (p->>'issued_date')::date, due_date = nullif(p->>'due_date', '')::date,
      attachment_path = coalesce(nullif(p->>'attachment_path', ''), attachment_path),
      status = case when d.paid_amount >= (p->>'amount')::numeric then 'paid' when d.paid_amount > 0 then 'partial' else 'open' end
    where id = v_id;
  end if;
  return v_id;
end $$;

create or replace function public.recompute_debt(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare d public.debts; paid numeric;
begin
  select * into d from public.debts where id = p_id for update;
  select coalesce(sum(amount), 0) into paid from public.debt_payments where debt_id = p_id and status = 'confirmed';
  update public.debts set paid_amount = paid,
    status = case when d.cancelled_at is not null then 'cancelled' when paid >= d.amount then 'paid' when paid > 0 then 'partial' else 'open' end
  where id = p_id;
end $$;

create or replace function public.pay_debt(p_request uuid, p_debt uuid, p_amount numeric, p_date date, p_account uuid, p_note text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare d public.debts; v_id uuid;
begin
  perform public.assert_permission('debts.update');
  select id into v_id from public.debt_payments where request_id = p_request;
  if v_id is not null then return v_id; end if;
  select * into d from public.debts where id = p_debt for update;
  if not found then raise exception 'Data tidak ditemukan' using errcode = 'P0002'; end if;
  select id into v_id from public.debt_payments where request_id = p_request;
  if v_id is not null then return v_id; end if;
  if d.status = 'cancelled' then raise exception 'Data sudah dibatalkan' using errcode = '22023'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > d.amount - d.paid_amount then
    raise exception 'Nominal tidak valid (sisa %)', d.amount - d.paid_amount using errcode = '22023';
  end if;
  if p_date is null or p_date > public.jakarta_today() then raise exception 'Tanggal tidak valid' using errcode = '22023'; end if;
  if not exists (select 1 from public.cash_accounts where id = p_account and is_active) then raise exception 'Akun kas tidak valid' using errcode = '22023'; end if;
  insert into public.debt_payments (debt_id, request_id, paid_at, amount, account_id, note)
  values (p_debt, p_request, p_date, round(p_amount), p_account, nullif(trim(p_note), '')) returning id into v_id;
  -- bayar hutang = kas keluar; terima pelunasan piutang = kas masuk
  insert into public.cash_transactions (account_id, tx_date, direction, amount, category, description, source_type, source_id)
  values (p_account, p_date, case d.kind when 'hutang' then 'out' else 'in' end, round(p_amount),
          case d.kind when 'hutang' then 'Pembayaran hutang' else 'Pelunasan piutang' end, d.party || coalesce(' — ' || d.description, ''), 'debt_payment', v_id);
  perform public.recompute_debt(p_debt);
  return v_id;
end $$;

create or replace function public.cancel_debt_payment(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare dp public.debt_payments; tx public.cash_transactions;
begin
  perform public.assert_permission('debts.cancel');
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Alasan pembatalan wajib diisi' using errcode = '22023'; end if;
  select * into dp from public.debt_payments where id = p_id for update;
  if not found then raise exception 'Pembayaran tidak ditemukan' using errcode = 'P0002'; end if;
  if dp.status = 'cancelled' then return; end if;
  update public.debt_payments set status = 'cancelled', cancelled_at = now(), cancelled_by = public.current_user_id(), cancel_reason = trim(p_reason) where id = p_id;
  select * into tx from public.cash_transactions where source_type = 'debt_payment' and source_id = p_id;
  insert into public.cash_transactions (account_id, tx_date, direction, amount, category, description, source_type, reversal_of)
  values (tx.account_id, public.jakarta_today(), case tx.direction when 'in' then 'out' else 'in' end, tx.amount, tx.category,
          'Pembatalan: ' || tx.description || ' (' || trim(p_reason) || ')', 'reversal', tx.id);
  perform public.recompute_debt(dp.debt_id);
end $$;

create or replace function public.cancel_debt(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare d public.debts;
begin
  perform public.assert_permission('debts.cancel');
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Alasan pembatalan wajib diisi' using errcode = '22023'; end if;
  select * into d from public.debts where id = p_id for update;
  if not found then raise exception 'Data tidak ditemukan' using errcode = 'P0002'; end if;
  if d.paid_amount > 0 then raise exception 'Batalkan pembayarannya terlebih dahulu' using errcode = '22023'; end if;
  update public.debts set status = 'cancelled', cancelled_at = now(), cancelled_by = public.current_user_id(), cancel_reason = trim(p_reason) where id = p_id;
end $$;

-- ---------------------------------------------------------------------------
-- Agenda: tulis langsung lewat RLS, dengan penjaga
-- ---------------------------------------------------------------------------
create or replace function public.tg_agenda_guard() returns trigger
language plpgsql as $$
begin
  if tg_op = 'UPDATE' then
    if new.invoice_id is distinct from old.invoice_id then raise exception 'Tautan invoice tidak dapat diubah' using errcode = '42501'; end if;
    if new.status = 'dibatalkan' and old.status <> 'dibatalkan' and not public.has_permission('agendas.cancel') then
      raise exception 'Anda tidak memiliki izin membatalkan agenda' using errcode = '42501';
    end if;
  elsif tg_op = 'INSERT' and new.invoice_id is not null and current_user in ('authenticated','anon') then
    raise exception 'Agenda kunjungan dari invoice dibuat otomatis' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists tg_guard on public.agendas;
create trigger tg_guard before insert or update on public.agendas for each row execute function public.tg_agenda_guard();
drop trigger if exists tg_no_delete on public.agendas;
create trigger tg_no_delete before delete on public.agendas for each row execute function public.tg_no_delete();

-- ---------------------------------------------------------------------------
-- RLS & hak akses tabel
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['consumers','cash_accounts','invoices','invoice_items','payments','cash_transactions',
                           'expenses','expense_items','debts','debt_payments','agendas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke insert, update, delete, truncate on public.%I from authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;
grant insert, update on public.consumers to authenticated;
grant insert, update on public.agendas to authenticated;
grant select on public.cash_balances to authenticated;
revoke all on public.cash_balances from anon;

drop policy if exists consumers_read on public.consumers;
create policy consumers_read on public.consumers for select using (public.has_permission('consumers.read') or public.has_permission('sales.read'));
drop policy if exists consumers_insert on public.consumers;
create policy consumers_insert on public.consumers for insert with check (public.has_permission('consumers.create'));
drop policy if exists consumers_update on public.consumers;
create policy consumers_update on public.consumers for update using (public.has_permission('consumers.update')) with check (public.has_permission('consumers.update'));

drop policy if exists cash_accounts_read on public.cash_accounts;
create policy cash_accounts_read on public.cash_accounts for select using (
  public.has_permission('cash.read') or public.has_permission('payments.create') or public.has_permission('expenses.create') or public.has_permission('debts.update'));
drop policy if exists cash_tx_read on public.cash_transactions;
create policy cash_tx_read on public.cash_transactions for select using (public.has_permission('cash.read'));

drop policy if exists invoices_read on public.invoices;
create policy invoices_read on public.invoices for select using (public.has_permission('sales.read'));
drop policy if exists invoice_items_read on public.invoice_items;
create policy invoice_items_read on public.invoice_items for select using (public.has_permission('sales.read'));
drop policy if exists payments_read on public.payments;
create policy payments_read on public.payments for select using (public.has_permission('payments.read') or public.has_permission('sales.read'));

drop policy if exists expenses_read on public.expenses;
create policy expenses_read on public.expenses for select using (public.has_permission('expenses.read'));
drop policy if exists expense_items_read on public.expense_items;
create policy expense_items_read on public.expense_items for select using (public.has_permission('expenses.read'));

drop policy if exists debts_read on public.debts;
create policy debts_read on public.debts for select using (public.has_permission('debts.read'));
drop policy if exists debt_payments_read on public.debt_payments;
create policy debt_payments_read on public.debt_payments for select using (public.has_permission('debts.read'));

drop policy if exists agendas_read on public.agendas;
create policy agendas_read on public.agendas for select using (public.has_permission('agendas.read'));
drop policy if exists agendas_insert on public.agendas;
create policy agendas_insert on public.agendas for insert with check (public.has_permission('agendas.create') and status <> 'dibatalkan');
drop policy if exists agendas_update on public.agendas;
create policy agendas_update on public.agendas for update using (public.has_permission('agendas.update')) with check (public.has_permission('agendas.update'));

-- Fungsi tulis: hanya untuk pengguna login (izin diperiksa di dalam fungsi)
do $$
declare f text;
begin
  foreach f in array array[
    'save_invoice(jsonb)', 'cancel_invoice(uuid, text)', 'recompute_invoice(uuid)',
    'confirm_payment(uuid, uuid, numeric, date, text, uuid, text, text)', 'cancel_payment(uuid, text)',
    'add_cash_transaction(uuid, uuid, date, text, numeric, text, text)', 'reverse_cash_transaction(uuid, text)', 'save_cash_account(jsonb)',
    'create_expense(jsonb)', 'cancel_expense(uuid, text)',
    'save_debt(jsonb)', 'recompute_debt(uuid)', 'pay_debt(uuid, uuid, numeric, date, uuid, text)', 'cancel_debt_payment(uuid, text)', 'cancel_debt(uuid, text)',
    'assert_permission(text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  -- dipanggil hanya dari fungsi lain
  revoke execute on function public.recompute_invoice(uuid) from authenticated;
  revoke execute on function public.recompute_debt(uuid) from authenticated;
end $$;

-- ---------------------------------------------------------------------------
-- Penyimpanan privat untuk bukti pembayaran / nota / lampiran
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('finance', 'finance', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','application/pdf'];

drop policy if exists finance_objects_read on storage.objects;
create policy finance_objects_read on storage.objects for select to authenticated using (
  bucket_id = 'finance' and (public.has_permission('payments.read') or public.has_permission('expenses.read')
    or public.has_permission('debts.read') or public.has_permission('cash.read')));
drop policy if exists finance_objects_insert on storage.objects;
create policy finance_objects_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'finance' and (public.has_permission('payments.create') or public.has_permission('expenses.create')
    or public.has_permission('debts.create') or public.has_permission('debts.update')));

-- ---------------------------------------------------------------------------
-- Activity log: label juga dari nomor dokumen, pihak, dan keterangan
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
  label := coalesce(label, rec->>'number', rec->>'title', rec->>'name', rec->>'party', rec->>'full_name', rec->>'label', rec->>'section_key', rec->>'description',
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
