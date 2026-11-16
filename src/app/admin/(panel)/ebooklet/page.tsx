import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { can } from '@/lib/permissions'
import { PageHeader } from '@/components/admin/page-header'
import { EbookletEditor } from '@/components/admin/ebooklet-editor'
import { EBOOKLET_SETTING_KEY, parseEbooklet } from '@/features/ebooklet/schema'

export default async function EbookletAdmin() {
  const user = await requirePermission('settings', 'read')
  const supabase = await createClient()
  const { data } = await supabase.from('website_settings').select('value').eq('key', EBOOKLET_SETTING_KEY).maybeSingle()
  return (
    <>
      <PageHeader title="E-Booklet" description="Halaman e-booklet berupa gambar (urut dari sampul). Pengunjung membacanya sebagai flipbook di /e-booklet."
        crumbs={[{ label: 'E-Booklet' }]} actions={<a href="/e-booklet" target="_blank" className="text-sm font-semibold text-leaf hover:underline">Lihat halaman →</a>} />
      <EbookletEditor initial={parseEbooklet(data?.value)} canEdit={can(user.permissions, 'settings', 'update')} />
    </>
  )
}
