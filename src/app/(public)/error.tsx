'use client'
import { Container } from '@/components/public/section'
import { Button } from '@/components/ui/button'

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <Container className="flex min-h-[70vh] flex-col items-center justify-center py-40 text-center">
      <h1 className="font-display text-5xl text-forest">Terjadi kesalahan</h1>
      <p className="mt-4 max-w-md text-ink-soft">Maaf, halaman ini gagal dimuat. Silakan coba lagi.</p>
      <Button size="lg" className="mt-8" onClick={reset}>Muat ulang</Button>
    </Container>
  )
}
