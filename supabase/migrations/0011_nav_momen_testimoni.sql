-- Menu dropdown "Momen" di header: Galeri + Testimoni (halaman baru /testimoni).
-- Section Testimoni di beranda mendapat tautan "Semua Testimoni". Aman dijalankan ulang.
insert into public.navigation_items (menu_id, label, url, sort_order, is_cta)
select m.id, 'Momen', '/galeri', 70, false
from public.navigation_menus m
where m.key = 'header'
  and not exists (select 1 from public.navigation_items n where n.menu_id = m.id and n.label = 'Momen' and n.parent_id is null);

insert into public.navigation_items (menu_id, parent_id, label, url, sort_order, is_cta)
select p.menu_id, p.id, 'Testimoni', '/testimoni', 72, false
from public.navigation_items p
join public.navigation_menus m on m.id = p.menu_id and m.key = 'header'
where p.label = 'Momen' and p.parent_id is null
  and not exists (select 1 from public.navigation_items n where n.menu_id = p.menu_id and n.url = '/testimoni');

update public.navigation_items c
set parent_id = p.id, sort_order = 71
from public.navigation_items p
join public.navigation_menus m on m.id = p.menu_id and m.key = 'header'
where p.label = 'Momen' and p.parent_id is null
  and c.menu_id = p.menu_id and c.id <> p.id and c.url = '/galeri' and c.label = 'Galeri';

update public.page_sections
set cta_label = coalesce(cta_label, 'Semua Testimoni'), cta_url = coalesce(cta_url, '/testimoni')
where section_key = 'testimonials';
