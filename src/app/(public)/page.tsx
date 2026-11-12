import type { Metadata } from 'next'
import { getHomePageMeta, getHomeSections, getSettings } from '@/lib/data/public'
import { SECTION_COMPONENTS } from '@/components/public/home/sections'
import { EmptyState } from '@/components/shared/states'
import { Container } from '@/components/public/section'
import { buildMetadata } from '@/lib/seo'

export const revalidate = 60

export async function generateMetadata(): Promise<Metadata> {
  const meta = await getHomePageMeta()
  return buildMetadata({ title: meta?.seo_title, description: meta?.seo_description, image: meta?.og_image_url, path: '/' })
}

export default async function HomePage() {
  const [sections, settings] = await Promise.all([getHomeSections(), getSettings()])
  const visible = sections.filter((s) => s.is_visible)
  if (!visible.length) {
    return (
      <Container className="py-40">
        <EmptyState title="Beranda belum diatur" description="Basis data belum terhubung atau seed belum dijalankan. Lihat README.md → Setup Database." />
      </Container>
    )
  }
  return (
    <>
      {visible.map((s) => {
        const C = SECTION_COMPONENTS[s.section_key]
        return C ? <C key={s.id} s={s} settings={settings} /> : null
      })}
    </>
  )
}
