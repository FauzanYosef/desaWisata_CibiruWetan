import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { getCatalog } from '@/lib/data/finance'
import { jakartaDay } from '@/lib/utils'
import { PageHeader } from '@/components/admin/page-header'
import { InvoiceForm } from '@/components/admin/finance/invoice-form'

export default async function NewInvoicePage() {
  await requirePermission('sales', 'create')
  const supabase = await createClient()
  const [catalog, consumers] = await Promise.all([
    getCatalog(),
    supabase.from('consumers').select('name,institution,phone,city').not('phone', 'is', null).order('updated_at', { ascending: false }).limit(1000),
  ])
  return (
    <>
      <PageHeader title="Buat invoice" crumbs={[{ label: 'Penjualan & Invoice', href: '/admin/sales' }, { label: 'Buat invoice' }]}
        description="Nomor invoice dibuat otomatis saat disimpan. Konsumen dengan nomor HP yang sama tidak dicatat ganda." />
      <InvoiceForm today={jakartaDay(new Date())} catalog={catalog} consumers={consumers.data ?? []} />
    </>
  )
}
