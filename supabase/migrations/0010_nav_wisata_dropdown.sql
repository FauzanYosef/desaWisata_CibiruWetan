-- Menu dropdown "Wisata" di header: Paket Wisata, Estimasi Biaya, Destinasi, Pengalaman Wisata
-- menjadi submenu (parent_id) dari satu item induk. Aman dijalankan ulang.
insert into public.navigation_items (menu_id, label, url, sort_order, is_cta)
select m.id, 'Wisata', '/paket-wisata', 24, false
from public.navigation_menus m
where m.key = 'header'
  and not exists (
    select 1 from public.navigation_items n
    where n.menu_id = m.id and n.label = 'Wisata' and n.parent_id is null and not n.is_cta
  );

update public.navigation_items c
set parent_id = p.id,
    sort_order = case c.url when '/paket-wisata' then 25 when '/estimasi-biaya' then 26 when '/destinasi' then 27 else 28 end
from public.navigation_items p
join public.navigation_menus m on m.id = p.menu_id and m.key = 'header'
where p.label = 'Wisata' and p.parent_id is null and not p.is_cta
  and c.menu_id = p.menu_id and c.id <> p.id and not c.is_cta
  and c.url in ('/paket-wisata', '/estimasi-biaya', '/destinasi', '/pengalaman');
