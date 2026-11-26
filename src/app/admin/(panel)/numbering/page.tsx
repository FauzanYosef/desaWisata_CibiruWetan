import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { can } from '@/lib/permissions'
import { jakartaDay } from '@/lib/utils'
import { PageHeader } from '@/components/admin/page-header'
import { NumberingManager, type SequenceRow } from '@/components/admin/numbering-manager'

export default async function NumberingPage() {
  const user = await requirePermission('numbering', 'read')
  const supabase = await createClient()
  const [seq, counters] = await Promise.all([
    supabase.from('number_sequences').select('key,label,description,format,padding,reset_period').order('key'),
    supabase.from('number_counters').select('sequence_key,scope,last_value'),
  ])
  const ORDER = ['invoice', 'purchase', 'asset', 'incoming_letter', 'outgoing_letter']
  const sorted = [...(seq.data ?? [])].sort((a, b) => (ORDER.indexOf(a.key) + 1 || 99) - (ORDER.indexOf(b.key) + 1 || 99))
  const rows: SequenceRow[] = sorted.map((s) => ({
    ...s,
    counters: (counters.data ?? []).filter((c) => c.sequence_key === s.key).map((c) => ({ scope: c.scope, last: c.last_value })),
  })) as SequenceRow[]
  return (
    <>
      <PageHeader title="Penomoran Dokumen" crumbs={[{ label: 'Penomoran Dokumen' }]}
        description="Atur format nomor invoice, surat, aset, dan pengajuan. Nomor dibuat otomatis oleh database, selalu urut dan tidak pernah dobel walau banyak pengguna menyimpan bersamaan." />
      <NumberingManager rows={rows} today={jakartaDay(new Date())} canUpdate={can(user.permissions, 'numbering', 'update')} />
    </>
  )
}
