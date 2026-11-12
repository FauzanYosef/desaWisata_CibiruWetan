-- Uji RLS/RBAC. Jalankan pada database KOSONG setelah migrasi 0001-0003:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_test.sql
-- Seluruh pengujian dibungkus transaksi dan di-rollback.
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1','super@test'),('00000000-0000-0000-0000-0000000000a2','editor@test'),
  ('00000000-0000-0000-0000-0000000000a3','contrib@test'),('00000000-0000-0000-0000-0000000000a4','nobody@test');
update public.profiles set role_id=(select id from roles where key='super_admin') where email='super@test';
update public.profiles set role_id=(select id from roles where key='editor') where email='editor@test';
update public.profiles set role_id=(select id from roles where key='contributor') where email='contrib@test';
update public.profiles set role_id=null where email='nobody@test';

create or replace function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(uid,''), true);
end $$;
create or replace function pg_temp.assert(cond boolean, msg text) returns void language plpgsql as $$
begin if not cond then raise exception 'GAGAL: %', msg; end if; raise notice 'OK: %', msg; end $$;

-- Super admin membuat 2 destinasi: satu terbit, satu draft
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
set local role authenticated;
insert into destinations (name, status) values ('Terbit', 'published'), ('Draft Rahasia', 'draft');
reset role;

-- Anonim
select pg_temp.as_user(null);
set local role anon;
select pg_temp.assert((select count(*) from destinations)=1, 'anon hanya melihat konten terbit');
do $$ begin begin perform 1 from activity_logs; raise exception 'GAGAL: anon membaca log'; exception when insufficient_privilege then raise notice 'OK: anon ditolak membaca log'; end; end $$;
do $$ begin
  begin insert into destinations (name,status) values ('x','published'); raise exception 'seharusnya gagal';
  exception when insufficient_privilege or others then
    if sqlerrm = 'seharusnya gagal' then raise exception 'GAGAL: anon bisa insert destinasi'; end if; end;
end $$;
insert into contact_messages (name, message) values ('Budi', 'Halo, tanya paket');
select pg_temp.assert(true, 'anon dapat mengirim pesan kontak');
do $$ begin perform 1 from contact_messages; if found then raise exception 'GAGAL: anon bisa baca pesan'; end if; end $$;
reset role;

-- Contributor
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a3');
set local role authenticated;
insert into destinations (name, status) values ('Draft Kontributor', 'review');
select pg_temp.assert((select count(*) from destinations)=3, 'contributor melihat semua (read permission)');
do $$ begin
  begin insert into destinations (name,status) values ('Coba Terbit','published'); raise exception 'seharusnya gagal';
  exception when others then if sqlerrm='seharusnya gagal' then raise exception 'GAGAL: contributor bisa menerbitkan'; end if; end;
end $$;
do $$ begin
  update destinations set status='published' where name='Draft Kontributor';
  raise exception 'GAGAL: contributor bisa mem-publish miliknya';
exception when others then if sqlerrm like 'GAGAL%' then raise; end if; end $$;
update destinations set name='Draft Kontributor v2' where name='Draft Kontributor';
select pg_temp.assert((select count(*) from destinations where name='Draft Kontributor v2')=1, 'contributor mengedit draft sendiri');
update destinations set name='Hack' where name='Terbit';
select pg_temp.assert((select count(*) from destinations where name='Hack')=0, 'contributor tidak bisa mengedit konten orang lain');
do $$ begin
  begin update destinations set deleted_at=now() where name='Draft Kontributor v2'; raise exception 'GAGAL: contributor soft delete';
  exception when insufficient_privilege then raise notice 'OK: contributor tidak bisa soft delete'; end;
end $$;
do $$ begin
  update profiles set role_id=(select id from roles where key='super_admin') where id='00000000-0000-0000-0000-0000000000a3';
  raise exception 'GAGAL: eskalasi role berhasil';
exception when others then if sqlerrm like 'GAGAL%' then raise; end if; end $$;
reset role;

-- Editor: bisa publish, tidak bisa hapus, tidak bisa kelola pengguna
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
set local role authenticated;
update destinations set status='published' where name='Draft Kontributor v2';
select pg_temp.assert((select status from destinations where name='Draft Kontributor v2')='published', 'editor menerbitkan konten');
do $$ begin
  begin update destinations set deleted_at=now() where name='Terbit'; raise exception 'GAGAL: editor soft delete';
  exception when insufficient_privilege then raise notice 'OK: editor tidak dapat soft delete'; end;
end $$;
select pg_temp.assert((select count(*) from profiles)=1, 'editor hanya melihat profil sendiri');
reset role;

-- Pengguna tanpa role
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a4');
set local role authenticated;
select pg_temp.assert((select count(*) from destinations)=2, 'tanpa role = setara pengunjung (konten terbit saja)');
select pg_temp.assert(public.has_permission('destinations.read')=false, 'tanpa role tidak punya permission');
reset role;

-- Super admin
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
set local role authenticated;
update destinations set deleted_at=now() where name='Terbit';
select pg_temp.assert((select count(*) from destinations where deleted_at is not null)=1, 'super admin soft delete');
select pg_temp.assert((select count(*) from activity_logs)>=4, 'activity log tercatat');
select pg_temp.assert((select count(*) from profiles)=4, 'super admin melihat semua profil');
reset role;
rollback;
