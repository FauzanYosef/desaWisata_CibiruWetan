import 'server-only'
import { createClient } from '@/lib/supabase/server'
import type { CatalogItem } from '@/components/admin/finance/common'

/** Paket wisata & produk UMKM yang terbit, untuk dipilih di rincian invoice. */
export async function getCatalog(): Promise<CatalogItem[]> {
  const supabase = await createClient()
  const [pk, pr] = await Promise.all([
    supabase.from('tourism_packages').select('id,name,price').is('deleted_at', null).eq('status', 'published').order('name'),
    supabase.from('umkm_products').select('id,name,price').is('deleted_at', null).eq('status', 'published').order('name').limit(300),
  ])
  return [
    ...(pk.data ?? []).map((x) => ({ kind: 'package' as const, id: x.id, name: x.name, price: x.price == null ? null : Number(x.price) })),
    ...(pr.data ?? []).map((x) => ({ kind: 'product' as const, id: x.id, name: x.name, price: x.price == null ? null : Number(x.price) })),
  ]
}

export async function getActiveAccounts() {
  const supabase = await createClient()
  const { data } = await supabase.from('cash_accounts').select('id,name,kind').eq('is_active', true).order('sort_order')
  return data ?? []
}

export const num = (v: unknown) => Number(v ?? 0)
