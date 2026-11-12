import { notFound } from 'next/navigation'
import { getModule } from '@/features/cms/modules'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { relationOptions } from '@/features/cms/queries'
import { can } from '@/lib/permissions'
import { PageHeader } from '@/components/admin/page-header'
import { EntityForm } from '@/components/admin/entity-form'

export default async function NewPage({ params }: { params: Promise<{ module: string }> }) {
  const m = getModule((await params).module)
  if (!m) notFound()
  const user = await requirePermission(m.permission, 'create')
  const supabase = await createClient()
  const relations = await relationOptions(supabase, m)
  return (
    <>
      <PageHeader title={`Tambah ${m.singular}`} crumbs={[{ label: m.label, href: `/admin/${m.key}` }, { label: 'Baru' }]} />
      <EntityForm module={m} relations={relations} canPublish={can(user.permissions, m.permission, 'publish')} userId={user.id} />
    </>
  )
}
