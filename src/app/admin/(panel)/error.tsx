'use client'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/shared/states'

export default function AdminError({ reset }: { error: Error; reset: () => void }) {
  return <EmptyState title="Terjadi kesalahan" description="Halaman gagal dimuat. Periksa koneksi lalu coba lagi." action={<Button onClick={reset}>Coba lagi</Button>} />
}
