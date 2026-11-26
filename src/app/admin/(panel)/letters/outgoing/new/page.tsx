import { requirePermission } from '@/lib/auth/session'
import { PageHeader } from '@/components/admin/page-header'
import { OutgoingForm } from '@/components/admin/office/outgoing-tools'
import { blankOutgoing } from '@/features/office/schema'

export default async function NewOutgoingPage() {
  await requirePermission('outgoing_letters', 'create')
  return (
    <>
      <PageHeader title="Buat surat keluar" crumbs={[{ label: 'Surat Keluar', href: '/admin/letters/outgoing' }, { label: 'Buat surat' }]}
        description="Simpan sebagai draft, lalu ajukan ke Pimpinan. Nomor surat dibuat saat surat disetujui." />
      <OutgoingForm initial={blankOutgoing()} />
    </>
  )
}
