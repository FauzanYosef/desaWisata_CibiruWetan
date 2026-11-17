'use client'
import { useActionState, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Eye, EyeOff, LogIn } from 'lucide-react'
import { signIn } from '@/features/auth/actions'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, {})
  const next = useSearchParams().get('next') ?? ''
  const [show, setShow] = useState(false)
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="next" value={next} />
      <div><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" autoComplete="username" placeholder="Masukkan email" required /></div>
      <div>
        <Label htmlFor="password">Kata sandi</Label>
        <div className="relative">
          <Input id="password" name="password" type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="Masukkan kata sandi" required minLength={6} className="pr-12" />
          <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'} aria-pressed={show} aria-controls="password"
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-ink-soft transition-colors hover:text-forest focus-visible:text-forest">
            {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        </div>
      </div>
      {state.error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{state.error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={pending}><LogIn />{pending ? 'Memeriksa…' : 'Masuk'}</Button>
    </form>
  )
}
