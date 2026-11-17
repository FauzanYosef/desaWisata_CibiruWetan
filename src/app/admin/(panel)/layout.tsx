import { Toaster } from 'sonner'
import { requireUser } from '@/lib/auth/session'
import { AdminShell } from '@/components/admin/sidebar'
import { getSettings } from '@/lib/data/public'
import { brandAssets } from '@/lib/brand'

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser() // pemeriksaan sesi di server pada setiap render halaman admin
  const brand = brandAssets(await getSettings())
  return (
    <AdminShell logoWhite={brand.logoWhite} user={{ name: user.fullName || user.email, email: user.email, role: user.roleName || 'Tanpa role', permissions: user.permissions }}>
      {children}
      <Toaster position="top-right" richColors closeButton />
    </AdminShell>
  )
}
