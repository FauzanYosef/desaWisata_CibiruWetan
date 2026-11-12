'use client'
import { useState, useTransition } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { CheckCircle2, Send } from 'lucide-react'
import { contactSchema, type ContactInput } from '@/lib/validations/cms'
import { submitContactMessage } from '@/features/contact/actions'
import { Button } from '@/components/ui/button'
import { Input, Label, Textarea } from '@/components/ui/input'

export function ContactForm({ kind = 'kontak', referenceLabel, defaultMessage, compact }: { kind?: 'kontak' | 'inquiry_paket'; referenceLabel?: string; defaultMessage?: string; compact?: boolean }) {
  const [done, setDone] = useState(false)
  const [pending, start] = useTransition()
  const { register, handleSubmit, setError, reset, formState: { errors } } = useForm<ContactInput>({
    resolver: zodResolver(contactSchema),
    defaultValues: { kind, reference_label: referenceLabel ?? '', message: defaultMessage ?? '', website: '' },
  })

  const onSubmit = (values: ContactInput) =>
    start(async () => {
      const res = await submitContactMessage(values)
      if (res.ok) { setDone(true); reset(); toast.success('Pesan terkirim. Terima kasih!'); return }
      if (res.fieldErrors) for (const [k, m] of Object.entries(res.fieldErrors)) setError(k as keyof ContactInput, { message: m })
      toast.error(res.error)
    })

  if (done) {
    return (
      <div role="status" className="flex flex-col items-center rounded-3xl bg-forest-50 px-6 py-14 text-center">
        <CheckCircle2 className="mb-4 size-12 text-leaf" />
        <p className="font-display text-2xl text-forest">Pesan Anda sudah kami terima</p>
        <p className="mt-2 text-ink-soft">Pengelola akan menghubungi Anda secepatnya.</p>
        <Button variant="outline" className="mt-6" onClick={() => setDone(false)}>Kirim pesan lain</Button>
      </div>
    )
  }
  const err = (k: keyof ContactInput) => errors[k]?.message as string | undefined
  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <input type="text" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" {...register('website')} />
      <div className={compact ? 'space-y-4' : 'grid gap-4 sm:grid-cols-2'}>
        <div><Label htmlFor="c-name">Nama lengkap *</Label><Input id="c-name" autoComplete="name" aria-invalid={!!errors.name} {...register('name')} /><p className="mt-1 text-xs text-red-700">{err('name')}</p></div>
        <div><Label htmlFor="c-phone">WhatsApp / telepon</Label><Input id="c-phone" type="tel" autoComplete="tel" {...register('phone')} /></div>
      </div>
      <div><Label htmlFor="c-email">Email</Label><Input id="c-email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register('email')} /><p className="mt-1 text-xs text-red-700">{err('email')}</p></div>
      {kind === 'kontak' && <div><Label htmlFor="c-subject">Subjek</Label><Input id="c-subject" {...register('subject')} /></div>}
      <div><Label htmlFor="c-message">Pesan *</Label><Textarea id="c-message" rows={5} aria-invalid={!!errors.message} {...register('message')} /><p className="mt-1 text-xs text-red-700">{err('message')}</p></div>
      <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto"><Send />{pending ? 'Mengirim…' : kind === 'inquiry_paket' ? 'Kirim Inquiry' : 'Kirim Pesan'}</Button>
    </form>
  )
}
