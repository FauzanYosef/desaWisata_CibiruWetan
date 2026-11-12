import { notFound } from 'next/navigation'
import { z } from 'zod'
import { getModule } from '@/features/cms/modules'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { loadEntity, relationOptions } from '@/features/cms/queries'
import { can } from '@/lib/permissions'
import { PageHeader } from '@/components/admin/page-header'
import { EntityForm } from '@/components/admin/entity-form'

export default async function EditPage({ params }: { params: Promise<{ module: string; id: string }> }) {
  const { module: key, id } = await params
  const m = getModule(key)
  if (!m || !z.uuid().safeParse(id).success) notFound()
  const user = await requirePermission(m.permission, 'read')
  const supabase = await createClient()
  const [row, relations] = await Promise.all([loadEntity(supabase, m, id), relationOptions(supabase, m)])
  if (!row) notFound()
  const canEdit = can(user.permissions, m.permission, 'update') || (row.created_by === user.id && can(user.permissions, m.permission, 'create') && ['draft', 'review'].includes(String(row.status)))
  return (
    <>
      <PageHeader title={String(row[m.titleField] ?? m.singular)} crumbs={[{ label: m.label, href: `/admin/${m.key}` }, { label: 'Ubah' }]} />
      {!canEdit && <p role="status" className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">Anda hanya memiliki akses baca untuk data ini. Perubahan akan ditolak oleh server.</p>}
      <EntityForm module={m} id={id} initial={row} relations={relations} canPublish={can(user.permissions, m.permission, 'publish')} userId={user.id} />
    </>
  )
}
