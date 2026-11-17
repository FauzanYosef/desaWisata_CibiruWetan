'use client'
import { useState } from 'react'
import { Copy, Eye, EyeOff, Wand2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { generatePassword, PASSWORD_MIN } from '@/features/users/schema'

/** Isian kata sandi untuk admin: lihat/sembunyikan, buat otomatis, dan salin. */
export function PasswordField({ id, name, value, onChange, required }: { id: string; name?: string; value: string; onChange: (v: string) => void; required?: boolean }) {
  const [show, setShow] = useState(false)
  const generate = () => { onChange(generatePassword()); setShow(true) }
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); toast.success('Kata sandi disalin') } catch { toast.error('Tidak bisa menyalin; salin manual.') }
  }
  return (
    <div className="space-y-2">
      <div className="relative">
        <Input id={id} name={name} type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} autoComplete="new-password"
          minLength={PASSWORD_MIN} maxLength={72} required={required} placeholder={`Minimal ${PASSWORD_MIN} karakter`} className="pr-12 font-mono" />
        <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'} aria-pressed={show} aria-controls={id}
          className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-ink-soft hover:text-forest">
          {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="secondary" onClick={generate}><Wand2 />Buat otomatis</Button>
        {value && <Button type="button" size="sm" variant="ghost" onClick={copy}><Copy />Salin</Button>}
      </div>
    </div>
  )
}
