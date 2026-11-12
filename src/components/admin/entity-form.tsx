'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Controller, FormProvider, useFieldArray, useForm, useFormContext, type FieldValues, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { ArrowDown, ArrowUp, ExternalLink, Eye, Plus, Save, Trash2, Wand2, X } from 'lucide-react'
import type { ChildSpec, Field, ModuleConfig, Option } from '@/features/cms/types'
import { hasStatus } from '@/features/cms/modules'
import { saveEntity } from '@/features/cms/actions'
import { buildSchema } from '@/lib/validations/cms'
import { cn, slugify } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input, Label, Select, Textarea } from '@/components/ui/input'
import { ImageField } from './image-field'
import { RichTextEditor } from './rich-text-editor'

type Rel = Record<string, Option[]>

// ISO (UTC) → nilai <input type="datetime-local"> dalam WIB
const toLocal = (iso?: string | null) => {
  if (!iso) return ''
  const d = new Date(new Date(iso).getTime() + 7 * 3600_000)
  return d.toISOString().slice(0, 16)
}

function defaultFor(f: Field, row?: Record<string, unknown>) {
  const v = row?.[f.name]
  switch (f.type) {
    case 'boolean': return typeof v === 'boolean' ? v : f.name === 'is_visible' || f.name === 'is_active'
    case 'stringlist': return Array.isArray(v) ? v : []
    case 'multirelation': return Array.isArray(v) ? v : []
    case 'datetime': return toLocal(v as string | null)
    case 'number': case 'money': return v ?? ''
    default: return (v as string | null) ?? ''
  }
}

function StringList({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [draft, setDraft] = useState('')
  const add = () => { const t = draft.trim(); if (t && !value.includes(t)) onChange([...value, t]); setDraft('') }
  return (
    <div>
      <ul className="mb-2 flex flex-wrap gap-2">{value.map((v) => <li key={v}><Badge variant="sage" className="gap-1.5 py-1 pl-3 pr-1.5 text-sm">{v}<button type="button" aria-label={`Hapus ${v}`} onClick={() => onChange(value.filter((x) => x !== v))} className="rounded-full p-0.5 hover:bg-forest/10"><X className="size-3.5" /></button></Badge></li>)}</ul>
      <div className="flex gap-2"><Input value={draft} placeholder="Ketik lalu tekan Enter" onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} /><Button type="button" variant="secondary" onClick={add}>Tambah</Button></div>
    </div>
  )
}

function MultiSelect({ options, value, onChange }: { options: Option[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.length === 0 && <p className="text-sm text-ink-soft">Belum ada pilihan.</p>}
      {options.map((o) => {
        const on = value.includes(o.value)
        return <button key={o.value} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== o.value) : [...value, o.value])} className={cn('min-h-9 rounded-full border px-3.5 text-sm font-medium', on ? 'border-forest bg-forest text-white' : 'border-line bg-white hover:bg-forest-50')}>{o.label}</button>
      })}
    </div>
  )
}

function FieldControl({ field, name, rel, folder }: { field: Field; name: string; rel: Rel; folder: string }) {
  const { register, control, watch, setValue, formState: { errors } } = useFormContext()
  const err = name.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], errors) as { message?: string } | undefined
  const invalid = !!err?.message
  const id = `f-${name.replace(/\./g, '-')}`
  const common = { id, 'aria-invalid': invalid || undefined, 'aria-describedby': invalid ? `${id}-err` : undefined }

  let control_: React.ReactNode
  switch (field.type) {
    case 'textarea': control_ = <Textarea rows={4} placeholder={field.placeholder} {...common} {...register(name)} />; break
    case 'number': case 'money': control_ = <Input type="number" step="any" inputMode="decimal" placeholder={field.placeholder} {...common} {...register(name)} />; break
    case 'datetime': control_ = <Input type="datetime-local" {...common} {...register(name)} />; break
    case 'url': control_ = <Input type="url" placeholder="https://…" {...common} {...register(name)} />; break
    case 'phone': control_ = <Input type="tel" placeholder="08xxxxxxxxxx / 628xxxxxxxxxx" {...common} {...register(name)} />; break
    case 'select': control_ = <Select {...common} {...register(name)}><option value="">— pilih —</option>{field.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>; break
    case 'relation': control_ = <Select {...common} {...register(name)}><option value="">— tidak ada —</option>{(rel[field.name] ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>; break
    case 'slug':
      control_ = (
        <div className="flex gap-2"><Input placeholder="otomatis dari judul" {...common} {...register(name)} />
          <Button type="button" variant="secondary" size="icon" aria-label="Buat slug dari judul" title="Buat dari judul" onClick={() => { const t = watch('name') || watch('title') || watch('label') || ''; setValue(name, slugify(String(t)), { shouldDirty: true }) }}><Wand2 /></Button></div>
      ); break
    case 'boolean':
      control_ = <Controller control={control} name={name} render={({ field: c }) => <label className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" checked={!!c.value} onChange={(e) => c.onChange(e.target.checked)} className="size-5 accent-[#174C3C]" /><span className="text-sm">{field.label}</span></label>} />; break
    case 'image': control_ = <Controller control={control} name={name} render={({ field: c }) => <ImageField id={id} value={c.value} onChange={c.onChange} folder={folder} compact />} />; break
    case 'richtext': control_ = <Controller control={control} name={name} render={({ field: c }) => <RichTextEditor value={c.value} onChange={c.onChange} invalid={invalid} />} />; break
    case 'stringlist': control_ = <Controller control={control} name={name} render={({ field: c }) => <StringList value={c.value ?? []} onChange={c.onChange} />} />; break
    case 'multirelation': control_ = <Controller control={control} name={name} render={({ field: c }) => <MultiSelect options={rel[field.name] ?? []} value={c.value ?? []} onChange={c.onChange} />} />; break
    default: control_ = <Input placeholder={field.placeholder} {...common} {...register(name)} />
  }
  return (
    <div>
      {field.type !== 'boolean' && <Label htmlFor={id}>{field.label}{field.required && <span className="text-red-700"> *</span>}</Label>}
      {control_}
      {field.help && !invalid && <p className="mt-1 text-xs text-ink-soft">{field.help}</p>}
      {invalid && <p id={`${id}-err`} role="alert" className="mt-1 text-xs text-red-700">{err?.message}</p>}
    </div>
  )
}

function Repeater({ spec, rel, folder }: { spec: ChildSpec; rel: Rel; folder: string }) {
  const { control } = useFormContext()
  const { fields, append, remove, move } = useFieldArray({ control, name: spec.name })
  const blank = Object.fromEntries((spec.fields ?? []).map((f) => [f.name, f.type === 'number' ? (f.name === 'day_number' ? 1 : '') : f.type === 'select' ? f.options?.[0]?.value ?? '' : '']))
  return (
    <section className="rounded-2xl border border-line bg-white p-5">
      <h3 className="mb-4 font-semibold text-forest">{spec.label}</h3>
      {fields.length === 0 && <p className="mb-4 text-sm text-ink-soft">Belum ada item.</p>}
      <ul className="space-y-4">
        {fields.map((row, i) => (
          <li key={row.id} className="rounded-xl bg-ivory p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {spec.fields?.map((f) => <div key={f.name} className={f.type === 'image' ? 'sm:col-span-2' : ''}><FieldControl field={f} name={`${spec.name}.${i}.${f.name}`} rel={rel} folder={folder} /></div>)}
            </div>
            <div className="mt-3 flex gap-1">
              <Button type="button" size="icon" variant="ghost" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label="Naikkan"><ArrowUp /></Button>
              <Button type="button" size="icon" variant="ghost" onClick={() => move(i, i + 1)} disabled={i === fields.length - 1} aria-label="Turunkan"><ArrowDown /></Button>
              <Button type="button" size="icon" variant="ghost" onClick={() => remove(i)} aria-label="Hapus item" className="ml-auto text-red-700"><Trash2 /></Button>
            </div>
          </li>
        ))}
      </ul>
      <Button type="button" variant="secondary" size="sm" className="mt-4" onClick={() => append(blank)}><Plus />{spec.addLabel ?? 'Tambah'}</Button>
    </section>
  )
}

export function EntityForm({ module: m, id, initial, relations, canPublish, userId }: {
  module: ModuleConfig; id?: string; initial?: Record<string, unknown>; relations: Rel; canPublish: boolean; userId: string
}) {
  const router = useRouter()
  const [pending, start] = useTransition()
  void userId
  const defaults: Record<string, unknown> = {}
  for (const f of m.fields) defaults[f.name] = defaultFor(f, initial)
  if (hasStatus(m)) defaults.status = (initial?.status as string) ?? 'draft'
  for (const c of m.children ?? []) {
    const cur = initial?.[c.name]
    defaults[c.name] = Array.isArray(cur) ? cur : []
  }
  const methods = useForm<FieldValues>({ resolver: zodResolver(buildSchema(m)) as unknown as Resolver<FieldValues>, defaultValues: defaults })
  const { handleSubmit, setError, register, formState: { isDirty } } = methods
  const folder = m.key.replace(/[^a-z]/g, '')

  const onSubmit = (values: FieldValues) =>
    start(async () => {
      const res = await saveEntity(m.key, id ?? null, values)
      if (res.ok) {
        toast.success(res.message ?? 'Tersimpan')
        if (!id && res.data) router.replace(`/admin/${m.key}/${(res.data as { id: string }).id}`)
        else { methods.reset(values); router.refresh() }
      } else {
        toast.error(res.error)
        if (res.fieldErrors) for (const [k, msg] of Object.entries(res.fieldErrors)) setError(k, { message: msg })
      }
    })
  const onInvalid = () => toast.error('Periksa kembali isian yang bertanda merah.')

  const main = m.fields.filter((f) => (f.area ?? 'main') === 'main')
  const side = m.fields.filter((f) => f.area === 'side')
  const seoFields = m.fields.filter((f) => f.area === 'seo')
  const statusOptions = [{ v: 'draft', l: 'Draft' }, { v: 'review', l: 'Menunggu review' }, ...(canPublish ? [{ v: 'published', l: 'Terbit' }, { v: 'archived', l: 'Diarsipkan' }] : [])]
  const currentStatus = initial?.status as string | undefined

  return (
    <FormProvider {...methods}>
      <form onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <section className="grid gap-5 rounded-2xl border border-line bg-white p-6 sm:grid-cols-2">
            {main.map((f) => <div key={f.name} className={f.half ? '' : 'sm:col-span-2'}><FieldControl field={f} name={f.name} rel={relations} folder={folder} /></div>)}
          </section>
          {m.children?.filter((c) => c.kind === 'rows').map((c) => <Repeater key={c.name} spec={c} rel={relations} folder={folder} />)}
          {seoFields.length > 0 && (
            <details className="rounded-2xl border border-line bg-white p-6">
              <summary className="cursor-pointer font-semibold text-forest">SEO & Open Graph</summary>
              <div className="mt-5 space-y-5">{seoFields.map((f) => <FieldControl key={f.name} field={f} name={f.name} rel={relations} folder={folder} />)}</div>
            </details>
          )}
        </div>

        <aside className="space-y-6">
          <div className="sticky top-24 space-y-6">
            <section className="space-y-4 rounded-2xl border border-line bg-white p-5">
              {hasStatus(m) && (
                <div>
                  <Label htmlFor="status">Status</Label>
                  <Select id="status" {...register('status')}>{statusOptions.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</Select>
                  {!canPublish && <p className="mt-1 text-xs text-ink-soft">Role Anda dapat menyimpan draft dan mengirim untuk review.</p>}
                  {currentStatus && <p className="mt-2 text-xs text-ink-soft">Status tersimpan: <Badge variant={currentStatus as 'draft'}>{currentStatus}</Badge></p>}
                </div>
              )}
              <Button type="submit" size="lg" className="w-full" disabled={pending}><Save />{pending ? 'Menyimpan…' : id ? 'Simpan perubahan' : 'Simpan'}</Button>
              {id && hasStatus(m) && <Button asChild variant="outline" className="w-full"><Link href={`/admin/preview/${m.key}/${id}`} target="_blank"><Eye />Pratinjau</Link></Button>}
              {id && m.publicPath && currentStatus === 'published' && initial?.slug ? <Button asChild variant="ghost" className="w-full"><a href={m.publicPath.replace('{slug}', String(initial.slug))} target="_blank"><ExternalLink />Lihat di website</a></Button> : null}
              {isDirty && <p className="text-center text-xs text-amber-700">Ada perubahan yang belum disimpan.</p>}
            </section>
            {side.length > 0 && <section className="space-y-5 rounded-2xl border border-line bg-white p-5">{side.map((f) => <FieldControl key={f.name} field={f} name={f.name} rel={relations} folder={folder} />)}</section>}
          </div>
        </aside>
      </form>
    </FormProvider>
  )
}
