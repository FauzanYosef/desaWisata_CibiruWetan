import Link from 'next/link'
import { ShieldAlert } from 'lucide-react'
import { EmptyState } from '@/components/shared/states'
import { Button } from '@/components/ui/button'

export default function Forbidden() {
  return <EmptyState icon={<ShieldAlert className="size-6" />} title="Akses ditolak" description="Role Anda tidak memiliki izin untuk membuka halaman ini. Hubungi Super Admin bila Anda membutuhkannya." action={<Button asChild><Link href="/admin/dashboard">Kembali ke Dashboard</Link></Button>} />
}
