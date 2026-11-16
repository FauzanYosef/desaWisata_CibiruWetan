-- Pindahkan "Paket Wisata" dan "Estimasi Biaya" dari footer ke menu utama (header),
-- tepat setelah "Tentang Desa", seperti urutan menu di situs lama. Aman dijalankan ulang.
update public.navigation_items i
set menu_id = (select id from public.navigation_menus where key = 'header'),
    sort_order = case i.url when '/paket-wisata' then 24 else 26 end,
    updated_at = now()
where i.url in ('/paket-wisata', '/estimasi-biaya')
  and i.menu_id = (select id from public.navigation_menus where key = 'footer')
  and not exists (
    select 1 from public.navigation_items h
    where h.url = i.url and h.menu_id = (select id from public.navigation_menus where key = 'header')
  );
