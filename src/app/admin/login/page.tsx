'use client'
import { Suspense, useActionState } from 'react'
import { useSearchParams } from 'next/navigation'
import Image from 'next/image'
import { LogIn } from 'lucide-react'
import { signIn } from '@/features/auth/actions'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'

function LoginForm() {
  const [state, action, pending] = useActionState(signIn, {})
  const next = useSearchParams().get('next') ?? ''
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="next" value={next} />
      <div><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" autoComplete="username" required /></div>
      <div><Label htmlFor="password">Kata sandi</Label><Input id="password" name="password" type="password" autoComplete="current-password" required minLength={6} /></div>
      {state.error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{state.error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={pending}><LogIn />{pending ? 'Memeriksa…' : 'Masuk'}</Button>
    </form>
  )
}

export default function LoginPage() {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden bg-forest lg:block">
        <div className="absolute inset-0 bg-[url('/demo/hero-sawah.svg')] bg-cover bg-center opacity-40" />
        <div className="relative flex h-full flex-col justify-end p-14 text-white">
          <Image src="/brand/logo-white.png" alt="" width={446} height={120} sizes="260px" className="mb-10 h-16 w-auto" />
          <p className="font-display text-6xl leading-none">Dashboard<br />Desa Wisata<br />Cibiru Wetan</p>
          <p className="mt-6 max-w-sm text-white/75">Kelola seluruh konten website tanpa menyentuh kode.</p>
        </div>
      </div>
      <div className="flex items-center justify-center bg-ivory p-6">
        <div className="w-full max-w-sm">
          <Image src="/brand/logo-color.png" alt="Desa Wisata Cibiru Wetan" width={446} height={120} preload sizes="220px" className="mb-8 h-14 w-auto" />
          <h1 className="font-display text-4xl text-forest">Masuk</h1>
          <p className="mb-8 mt-2 text-ink-soft">Khusus pengelola yang telah diberi akses.</p>
          <Suspense><LoginForm /></Suspense>
        </div>
      </div>
    </div>
  )
}
