'use client'
import { useActionState } from 'react'
import { useSearchParams } from 'next/navigation'
import { LogIn } from 'lucide-react'
import { signIn } from '@/features/auth/actions'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, {})
  const next = useSearchParams().get('next') ?? ''
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="next" value={next} />
      <div><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" autoComplete="username" placeholder="Masukkan email" required /></div>
      <div><Label htmlFor="password">Kata sandi</Label><Input id="password" name="password" type="password" autoComplete="current-password" placeholder="Masukkan kata sandi" required minLength={6} /></div>
      {state.error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{state.error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={pending}><LogIn />{pending ? 'Memeriksa…' : 'Masuk'}</Button>
    </form>
  )
}
