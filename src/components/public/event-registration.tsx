'use client'
import { useState, useTransition } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { CheckCircle2, UserPlus } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input, Label, Textarea } from '@/components/ui/input'
import { registrationSchema, type RegistrationInput } from '@/features/events/registration'
import { registerForEvent } from '@/features/events/actions'

/** Tombol + dialog pendaftaran agenda. `left` = sisa kuota (null = tanpa batas). */
export function EventRegistration({ eventId, title, dateLabel, left }: { eventId: string; title: string; dateLabel: string; left: number | null }) {
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState(false)
  const [pending, start] = useTransition()
  const { register, handleSubmit, setError, reset, formState: { errors } } = useForm<RegistrationInput>({
    resolver: zodResolver(registrationSchema),
    defaultValues: { event_id: eventId, name: '', phone: '', email: '', origin: '', participants: 1, note: '', website: '' },
  })
  const full = left === 0

  const onSubmit = (values: RegistrationInput) => start(async () => {
    const res = await registerForEvent(values)
    if (res.ok) { setDone(true); reset(); toast.success('Pendaftaran terkirim. Terima kasih!'); return }
    if (res.fieldErrors) for (const [k, m] of Object.entries(res.fieldErrors)) setError(k as keyof RegistrationInput, { message: m })
    toast.error(res.error)
  })
  const err = (k: keyof RegistrationInput) => errors[k]?.message as string | undefined

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setDone(false) }}>
      <DialogTrigger asChild>
        <Button size="sm" disabled={full}><UserPlus />{full ? 'Kuota penuh' : 'Daftar'}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="font-display text-2xl text-forest">Daftar Agenda</DialogTitle>
        <DialogDescription className="mb-5 mt-1 text-sm text-ink-soft">
          {title} · {dateLabel}{left != null && ` · sisa ${left} tempat`}
        </DialogDescription>
        {done ? (
          <div role="status" className="flex flex-col items-center rounded-3xl bg-forest-50 px-6 py-10 text-center">
            <CheckCircle2 className="mb-3 size-11 text-leaf" />
            <p className="font-display text-xl text-forest">Pendaftaran Anda sudah kami terima</p>
            <p className="mt-2 text-sm text-ink-soft">Pengelola akan menghubungi Anda untuk konfirmasi.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <input type="hidden" {...register('event_id')} />
            <div className="hidden" aria-hidden><label>Website<input tabIndex={-1} autoComplete="off" {...register('website')} /></label></div>
            <Field id="reg-name" label="Nama lengkap / penanggung jawab *" error={err('name')}><Input id="reg-name" autoComplete="name" {...register('name')} aria-invalid={!!err('name')} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="reg-phone" label="WhatsApp / telepon *" error={err('phone')}><Input id="reg-phone" type="tel" inputMode="tel" autoComplete="tel" {...register('phone')} aria-invalid={!!err('phone')} /></Field>
              <Field id="reg-n" label="Jumlah peserta *" error={err('participants')}><Input id="reg-n" type="number" min={1} max={left ?? 500} inputMode="numeric" {...register('participants')} aria-invalid={!!err('participants')} /></Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="reg-email" label="Email" error={err('email')}><Input id="reg-email" type="email" autoComplete="email" {...register('email')} aria-invalid={!!err('email')} /></Field>
              <Field id="reg-origin" label="Asal / instansi" error={err('origin')}><Input id="reg-origin" {...register('origin')} /></Field>
            </div>
            <Field id="reg-note" label="Catatan" error={err('note')}><Textarea id="reg-note" rows={3} {...register('note')} /></Field>
            <Button type="submit" size="lg" className="w-full" disabled={pending}><UserPlus />{pending ? 'Mengirim…' : 'Kirim Pendaftaran'}</Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && <p className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  )
}
