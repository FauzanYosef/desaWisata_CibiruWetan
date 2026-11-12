import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Container } from '@/components/public/section'
import { PageHero } from '@/components/public/page-hero'
import { RichContent } from '@/components/shared/rich-content'
import { getPage } from '@/lib/data/public'
import { buildMetadata } from '@/lib/seo'

export const revalidate = 60
type Props = { params: Promise<{ slug: string }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getPage((await params).slug)
  return p ? buildMetadata({ title: p.seo_title || p.title, description: p.seo_description, image: p.og_image_url, path: `/halaman/${p.slug}` }) : {}
}
export default async function CmsPage({ params }: Props) {
  const p = await getPage((await params).slug)
  if (!p) notFound()
  return (
    <>
      <PageHero title={p.title} crumbs={[{ label: 'Beranda', href: '/' }, { label: p.title }]} />
      <Container className="max-w-3xl py-14"><RichContent html={p.content} /></Container>
    </>
  )
}
