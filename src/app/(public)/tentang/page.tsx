import { Container, Section, SectionHeading } from '@/components/public/section'
import { PageHero } from '@/components/public/page-hero'
import { SmartImage } from '@/components/shared/smart-image'
import { RichContent } from '@/components/shared/rich-content'
import { EmptyState } from '@/components/shared/states'
import { Badge } from '@/components/ui/badge'
import { Reveal } from '@/components/public/reveal'
import { getVillageProfile } from '@/lib/data/public'
import { buildMetadata } from '@/lib/seo'
import { isPlaceholder } from '@/lib/utils'

export const revalidate = 60
export const metadata = buildMetadata({ title: 'Tentang Desa', description: 'Sejarah, profil, visi dan misi, kondisi geografis, demografi, potensi, dan struktur pengelola Desa Wisata Cibiru Wetan.', path: '/tentang' })

export default async function AboutPage() {
  const { sections, organization } = await getVillageProfile()
  return (
    <>
      <PageHero eyebrow="Profil Desa" title="Tentang Cibiru Wetan" description="Mengenal desa, masyarakat, dan potensi yang menjadi dasar pengembangan desa wisata." crumbs={[{ label: 'Beranda', href: '/' }, { label: 'Tentang Desa' }]} />
      <Container className="py-20">
        {sections.length === 0 && <EmptyState title="Profil desa belum diisi" description="Pengelola dapat mengisinya dari Dashboard → Profil Desa." />}
        <div className="grid gap-12 lg:grid-cols-12">
          {sections.length > 0 && (
            <nav aria-label="Daftar bagian" className="hidden lg:col-span-3 lg:block">
              <ul className="sticky top-28 space-y-1 border-l border-line">
                {sections.map((s) => <li key={s.id}><a href={`#${s.section_key}`} className="-ml-px block border-l-2 border-transparent py-2 pl-4 text-sm font-medium text-ink-soft hover:border-leaf hover:text-forest">{s.title}</a></li>)}
              </ul>
            </nav>
          )}
          <div className="space-y-20 lg:col-span-9">
            {sections.map((s) => (
              <Reveal key={s.id}>
                <section id={s.section_key} className="scroll-mt-28">
                  <h2 className="font-display text-4xl text-forest sm:text-5xl">{s.title}</h2>
                  {s.image_url && <div className="relative mt-6 aspect-[16/8] overflow-hidden rounded-[var(--radius-card)] bg-sand"><SmartImage src={s.image_url} alt="" fill sizes="(min-width:1024px) 70vw, 100vw" className="object-cover" /></div>}
                  <RichContent html={s.content} className="mt-6" />
                  {(s.is_demo || isPlaceholder(s.content)) && <Badge variant="demo" className="mt-4">Konten placeholder — lengkapi dari dashboard</Badge>}
                </section>
              </Reveal>
            ))}
          </div>
        </div>
      </Container>
      {organization.length > 0 && (
        <Section tone="sand" id="struktur">
          <SectionHeading eyebrow="Struktur" title="Pengelola Desa Wisata" description="Susunan pengurus yang mengelola kegiatan desa wisata." />
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {organization.map((o) => (
              <li key={o.id} className="rounded-[var(--radius-card)] bg-white p-6 text-center shadow-soft">
                <div className="relative mx-auto size-24 overflow-hidden rounded-full bg-sage-100"><SmartImage src={o.photo_url} alt={o.name} fill sizes="96px" className="object-cover" /></div>
                <p className="mt-4 font-display text-xl text-forest">{o.name}</p>
                <p className="text-sm font-semibold text-leaf">{o.position}</p>
                {o.bio && <p className="mt-2 text-sm text-ink-soft">{o.bio}</p>}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  )
}
