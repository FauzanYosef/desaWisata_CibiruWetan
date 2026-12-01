/** Tabel yang ikut dicadangkan (data operasional SMDW + konten website + konfigurasi). */
export const BACKUP_GROUPS: { title: string; tables: string[] }[] = [
  { title: 'Penjualan & keuangan', tables: ['consumers', 'invoices', 'invoice_items', 'payments', 'cash_accounts', 'cash_transactions', 'expenses', 'expense_items', 'debts', 'debt_payments'] },
  { title: 'Aset & pembelian', tables: ['asset_categories', 'assets', 'purchase_requests', 'purchase_approvals'] },
  { title: 'Kesekretariatan', tables: ['incoming_letters', 'dispositions', 'outgoing_letters', 'outgoing_letter_reviews', 'document_archives', 'agendas', 'meetings', 'members', 'member_history', 'guestbook_entries'] },
  { title: 'Konten website', tables: ['village_profiles', 'organizational_structures', 'tourism_packages', 'package_itineraries', 'destinations', 'destination_images', 'tourism_experiences', 'umkm', 'umkm_products', 'culinary_places', 'homestays', 'public_facilities', 'events', 'event_registrations', 'articles', 'categories', 'tags', 'article_tags', 'galleries', 'gallery_items', 'media', 'testimonials', 'partners', 'pages', 'page_sections', 'contact_messages'] },
  { title: 'Konfigurasi', tables: ['website_settings', 'navigation_menus', 'navigation_items', 'roles', 'permissions', 'role_permissions', 'number_sequences', 'number_counters'] },
]
export const BACKUP_TABLES = BACKUP_GROUPS.flatMap((g) => g.tables)
