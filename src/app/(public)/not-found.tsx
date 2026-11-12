import Link from 'next/link'
import { Container } from '@/components/public/section'
import { Button } from '@/components/ui/button'

export default function NotFound() {
  return (
    <Container className="flex min-h-[70vh] flex-col items-center justify-center py-40 text-center">
      <p className="text-xs font-bold uppercase tracking-[0.25em] text-leaf">Error 404</p>
      <h1 className="mt-3 font-display text-6xl text-forest">Halaman tidak ditemukan</h1>
      <p className="mt-4 max-w-md text-ink-soft">Tautan yang Anda buka mungkin sudah dipindahkan atau konten belum diterbitkan.</p>
      <Button asChild size="lg" className="mt-8"><Link href="/">Kembali ke Beranda</Link></Button>
    </Container>
  )
}
