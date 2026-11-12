import { notFound } from 'next/navigation'
import { z } from 'zod'
import { getModule } from '@/features/cms/modules'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { RichContent } from '@/components/shared/rich-content'
import { Badge } from '@/components/ui/badge'
import { Container } from '@/components/public/section'
import { PageHero } from '@/components/public/page-hero'

/** Pratinjau draft sebelum terbit. Memakai sesi pengguna (RLS) sehingga hanya yang berhak yang bisa melihat. */
export default async function PreviewPage({ params }: { params: Promise<{ module: string; id: string }> }) {
  const { module: key, id } = await params
  const m = getModule(key)
  if (!m || !z.uuid().safeParse(id).success) notFound()
  await requirePermission(m.permission, 'read')
  const supabase = await createClient()
  const { data } = await supabase.from(m.table).select('*').eq('id', id).maybeSingle()
  if (!data) notFound()
  const row = data as Record<string, unknown>
  const image = (row.cover_image_url ?? row.image_url ?? row.logo_url ?? row.photo_url) as string | undefined
  const rich = m.fields.filter((f) => f.type === 'richtext')
  const plain = m.fields.filter((f) => !['richtext', 'image', 'slug', 'multirelation'].includes(f.type) && f.area !== 'seo' && row[f.name] != null && row[f.name] !== '' && f.name !== m.titleField)
  return (
    <div className="-m-4 sm:-m-8">
      <div className="bg-amber-100 px-6 py-3 text-center text-sm font-semibold text-amber-900">Mode pratinjau — status: <Badge variant={String(row.status) as 'draft'}>{String(row.status ?? '—')}</Badge> · halaman ini tidak tampil untuk publik</div>
      <PageHero eyebrow={m.singular} title={String(row[m.titleField] ?? '')} description={String(row.short_description ?? row.excerpt ?? '') || undefined} image={image} />
      <Container className="max-w-3xl py-12">
        {rich.map((f) => <RichContent key={f.name} html={row[f.name] as string} className="mb-8" />)}
        {plain.length > 0 && <dl className="grid gap-4 rounded-2xl bg-white p-6 shadow-soft sm:grid-cols-2">{plain.map((f) => <div key={f.name}><dt className="text-xs font-bold uppercase tracking-wider text-ink-soft">{f.label}</dt><dd>{Array.isArray(row[f.name]) ? (row[f.name] as string[]).join(', ') : String(row[f.name])}</dd></div>)}</dl>}
      </Container>
    </div>
  )
}
