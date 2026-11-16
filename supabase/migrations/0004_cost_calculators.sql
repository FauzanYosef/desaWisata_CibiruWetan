-- Kalkulator estimasi biaya (halaman /estimasi-biaya).
-- Tarif disimpan sebagai jsonb di website_settings dan diedit dari Dashboard → Estimasi Biaya.
-- Nilai awal sengaja `null`: aplikasi memakai tarif bawaan (src/features/estimator/schema.ts)
-- sampai admin menyimpan perubahan pertama. Aman dijalankan ulang.

insert into public.website_settings (key, group_name, label, value, is_public)
values ('cost_calculators', 'kalkulator', 'Kalkulator estimasi biaya', 'null'::jsonb, true)
on conflict (key) do nothing;

-- Tautan di footer (bisa dipindah ke header dari Dashboard → Menu Navigasi).
insert into public.navigation_items (menu_id, label, url, sort_order, is_cta)
select m.id, 'Estimasi Biaya', '/estimasi-biaya', 15, false
from public.navigation_menus m
where m.key = 'footer'
  and not exists (select 1 from public.navigation_items n where n.menu_id = m.id and n.url = '/estimasi-biaya');
