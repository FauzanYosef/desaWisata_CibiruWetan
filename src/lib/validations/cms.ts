import { z } from 'zod'
import type { Field, ModuleConfig } from '@/features/cms/types'
import { hasStatus } from '@/features/cms/modules'
import { safeUrl } from '@/lib/utils'

const emptyToNull = (v: unknown) => (v === '' || v === undefined ? null : v)
const required = 'Wajib diisi'

function fieldSchema(f: Field): z.ZodType {
  switch (f.type) {
    case 'boolean':
      return z.boolean().default(false)
    case 'number':
    case 'money': {
      let n = z.number({ error: 'Harus berupa angka' })
      if (f.min != null) n = n.min(f.min, `Minimal ${f.min}`)
      if (f.max != null) n = n.max(f.max, `Maksimal ${f.max}`)
      const coerce = (v: unknown) => (v === '' || v == null ? null : typeof v === 'string' ? Number(v.replace(',', '.')) : v)
      return f.required ? z.preprocess(coerce, n) : z.preprocess(coerce, n.nullable())
    }
    case 'stringlist':
      return z.array(z.string().trim().min(1).max(200)).max(50).default([])
    case 'multirelation':
      return z.array(z.uuid()).default([])
    default: {
      let s = z.string().trim()
      if (f.max) s = s.max(f.max, `Maksimal ${f.max} karakter`)
      if (f.type === 'slug') s = s.regex(/^[a-z0-9-]*$/, 'Hanya huruf kecil, angka, dan tanda hubung')
      if (f.required) return s.min(1, required)
      let nullable: z.ZodType = s.nullable()
      if (f.type === 'url' || f.type === 'image') {
        nullable = s.nullable().refine((v) => v == null || safeUrl(v) !== null, 'URL tidak valid (gunakan http/https)')
      }
      return z.preprocess(emptyToNull, nullable)
    }
  }
}

export const STATUS_VALUES = ['draft', 'review', 'published', 'archived'] as const

export function buildSchema(m: ModuleConfig) {
  const shape: Record<string, z.ZodType> = {}
  for (const f of m.fields) shape[f.name] = fieldSchema(f)
  if (hasStatus(m)) shape.status = z.enum(STATUS_VALUES)
  for (const c of m.children ?? []) {
    if (c.kind === 'rows') {
      const rowShape: Record<string, z.ZodType> = {}
      for (const f of c.fields ?? []) rowShape[f.name] = fieldSchema(f)
      shape[c.name] = z.array(z.object(rowShape)).max(100).default([])
    } else if (!shape[c.name]) {
      shape[c.name] = z.array(z.uuid()).default([])
    }
  }
  return z.object(shape)
}

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(120),
  email: z.preprocess(emptyToNull, z.email('Email tidak valid').max(200).nullable()),
  phone: z.preprocess(emptyToNull, z.string().trim().max(40).nullable()),
  subject: z.preprocess(emptyToNull, z.string().trim().max(200).nullable()),
  message: z.string().trim().min(5, 'Pesan minimal 5 karakter').max(4000),
  kind: z.enum(['kontak', 'inquiry_paket']).default('kontak'),
  reference_label: z.preprocess(emptyToNull, z.string().trim().max(200).nullable()),
  website: z.string().max(0).optional(), // honeypot
})
export type ContactInput = z.input<typeof contactSchema>

export const loginSchema = z.object({
  email: z.email('Email tidak valid'),
  password: z.string().min(6, 'Kata sandi minimal 6 karakter'),
})
