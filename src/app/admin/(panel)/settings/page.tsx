import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { can } from '@/lib/permissions'
import { PageHeader } from '@/components/admin/page-header'
import { SettingsForm, type SettingRow } from '@/components/admin/settings-form'

export default async function SettingsPage() {
  const user = await requirePermission('settings', 'read')
  const supabase = await createClient()
  const { data } = await supabase.from('website_settings').select('key,label,group_name,value').order('group_name').order('key')
  return (
    <>
      <PageHeader title="Pengaturan Website" description="Identitas situs, kontak, media sosial, dan titik tengah peta. Perubahan langsung tampil di website." crumbs={[{ label: 'Pengaturan Website' }]} />
      <SettingsForm rows={(data as SettingRow[]) ?? []} canEdit={can(user.permissions, 'settings', 'update')} />
    </>
  )
}
