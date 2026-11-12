import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CalendarDays, User } from 'lucide-react'
import { Container, Section, SectionHeading } from '@/components/public/section'
import { PageHero } from '@/components/public/page-hero'
import { ContentCard } from '@/components/public/content-card'
import { RichContent } from '@/components/shared/rich-content'
import { JsonLd } from '@/components/shared/json-ld'
import { Badge } from '@/components/ui/badge'
import { getArticle, getRelatedArticles, getSlugs } from '@/lib/data/public'
import { articleLd, breadcrumbLd, buildMetadata } from '@/lib/seo'
import { formatDate } from '@/lib/utils'

export const revalidate = 60
type Props = { params: Promise<{ slug: string }> }
export async function generateStaticParams() { return (await getSlugs('articles')).map((s) => ({ slug: s.slug })) }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await getArticle((await params).slug)
  return a ? buildMetadata({ title: a.seo_title || a.title, description: a.seo_description || a.excerpt, image: a.og_image_url || a.cover_image_url, path: `/berita/${a.slug}`, type: 'article' }) : {}
}

export default async function ArticlePage({ params }: Props) {
  const a = await getArticle((await params).slug)
  if (!a) notFound()
  const related = await getRelatedArticles(a.id, a.categories?.id)
  const tags: { name: string; slug: string }[] = (a.article_tags ?? []).map((t: { tags: { name: string; slug: string } }) => t.tags).filter(Boolean)
  return (
    <>
      <JsonLd data={articleLd(a)} />
      <JsonLd data={breadcrumbLd([{ name: 'Beranda', path: '/' }, { name: 'Berita', path: '/berita' }, { name: a.title, path: `/berita/${a.slug}` }])} />
      <PageHero eyebrow={a.categories?.name ?? 'Berita'} title={a.title} image={a.cover_image_url} crumbs={[{ label: 'Beranda', href: '/' }, { label: 'Berita', href: '/berita' }, { label: a.title }]} />
      <Container className="max-w-3xl py-14">
        <p className="mb-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line pb-6 text-sm text-ink-soft">
          {a.author_name && <span className="flex items-center gap-2"><User className="size-4 text-leaf" />{a.author_name}</span>}
          <span className="flex items-center gap-2"><CalendarDays className="size-4 text-leaf" /><time dateTime={a.published_at}>{formatDate(a.published_at)}</time></span>
          {a.is_demo && <Badge variant="demo">Konten demo</Badge>}
        </p>
        {a.excerpt && <p className="mb-8 font-display text-2xl leading-snug text-forest">{a.excerpt}</p>}
        <RichContent html={a.content} />
        {tags.length > 0 && <ul className="mt-10 flex flex-wrap gap-2">{tags.map((t) => <li key={t.slug}><Badge variant="sand">#{t.name}</Badge></li>)}</ul>}
      </Container>
      {related.length > 0 && (
        <Section tone="sand">
          <SectionHeading title="Artikel Terkait" />
          <div className="grid gap-6 md:grid-cols-3">{related.map((r) => <ContentCard key={r.id} href={`/berita/${r.slug}`} title={r.title} description={r.excerpt} image={r.cover_image_url} meta={formatDate(r.published_at)} isDemo={r.is_demo} />)}</div>
        </Section>
      )}
    </>
  )
}
