-- Logo & favicon bisa diganti dari Dashboard → Pengaturan Website (grup "Logo & Favicon").
-- Nilai kosong = memakai logo bawaan di /public/brand. Aman dijalankan ulang.
insert into public.website_settings (key, group_name, label, value, is_public) values
  ('brand_logo',       'branding', 'Logo lengkap berwarna (header, login) — kosongkan untuk logo bawaan', '""'::jsonb, true),
  ('brand_logo_white', 'branding', 'Logo lengkap putih (header di atas foto, footer, sidebar admin) — kosongkan untuk logo bawaan', '""'::jsonb, true)
on conflict (key) do nothing;

-- logo_url (sebelumnya tidak dipakai di tampilan) menjadi ikon/favicon; dikosongkan agar memakai ikon bawaan yang persegi.
update public.website_settings
set group_name = 'branding',
    label = 'Ikon / favicon (gambar persegi, mis. PNG 512×512) — kosongkan untuk ikon bawaan',
    value = case when group_name = 'branding' then value else '""'::jsonb end
where key = 'logo_url';
