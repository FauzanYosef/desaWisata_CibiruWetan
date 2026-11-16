import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { can } from '@/lib/permissions'
import { PageHeader } from '@/components/admin/page-header'
import { EstimatorEditor } from '@/components/admin/estimator-editor'
import { ESTIMATOR_SETTING_KEY, parseEstimators } from '@/features/estimator/schema'

export default async function EstimatorAdmin() {
  const user = await requirePermission('settings', 'read')
  const supabase = await createClient()
  const { data } = await supabase.from('website_settings').select('value').eq('key', ESTIMATOR_SETTING_KEY).maybeSingle()
  const usingDefaults = data?.value == null
  return (
    <>
      <PageHeader title="Estimasi Biaya" description="Tarif kalkulator di halaman /estimasi-biaya: jenis instansi, tarif per jumlah peserta, paket, dan tambahan. Harga dalam rupiah per orang."
        crumbs={[{ label: 'Estimasi Biaya' }]} actions={<a href="/estimasi-biaya" target="_blank" className="text-sm font-semibold text-leaf hover:underline">Lihat halaman →</a>} />
      {usingDefaults && <p className="mb-6 rounded-2xl bg-sand-200 p-4 text-sm">Saat ini memakai tarif bawaan (disalin dari situs lama). Simpan sekali untuk menyimpannya ke database.</p>}
      <EstimatorEditor initial={parseEstimators(data?.value)} canEdit={can(user.permissions, 'settings', 'update')} />
    </>
  )
}
