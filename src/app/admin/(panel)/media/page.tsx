import { requirePermission } from '@/lib/auth/session'
import { can } from '@/lib/permissions'
import { PageHeader } from '@/components/admin/page-header'
import { MediaManager } from '@/components/admin/media-manager'

export default async function MediaPage() {
  const user = await requirePermission('media', 'read')
  return (
    <>
      <PageHeader title="Galeri Media" description="Unggah dan kelola gambar. Gambar dikompresi otomatis (WebP, maks. 2000 px) sebelum diunggah." crumbs={[{ label: 'Galeri Media' }]} />
      <MediaManager canCreate={can(user.permissions, 'media', 'create')} canUpdate={can(user.permissions, 'media', 'update')} canDelete={can(user.permissions, 'media', 'delete')} />
    </>
  )
}
