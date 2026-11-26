import Image from 'next/image'
import { notFound } from 'next/navigation'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { getSettings } from '@/lib/data/public'
import { brandAssets } from '@/lib/brand'
import { formatDate } from '@/lib/utils'
import { PrintButton } from '../../invoice/[id]/print-button'

export const metadata = { title: 'Cetak surat', robots: { index: false } }

/** Surat keluar format A4 dengan kop. Draft dicetak dengan tanda "DRAFT". */
export default async function PrintLetterPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission('outgoing_letters', 'read')
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const supabase = await createClient()
  const [{ data: l }, settings] = await Promise.all([supabase.from('outgoing_letters').select('*').eq('id', id).maybeSingle(), getSettings()])
  if (!l) notFound()
  const { logo } = brandAssets(settings)
  const s = settings as Record<string, unknown>
  const str = (k: string) => (typeof s[k] === 'string' ? (s[k] as string) : '')
  const site = str('site_name') || 'Desa Wisata Cibiru Wetan'
  const final = !!l.number && l.status !== 'dibatalkan'
  const paragraphs = (l.body ?? '').split(/\n{2,}/).map((p: string) => p.trim()).filter(Boolean)

  return (
    <div className="min-h-screen bg-stone-200 py-8 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-[210mm] items-center justify-between gap-3 px-4 print:hidden">
        <p className="text-sm text-stone-700">{final ? '' : 'Pratinjau — nomor surat muncul setelah disetujui Pimpinan.'}</p><PrintButton />
      </div>
      <article className="relative mx-auto min-h-[297mm] max-w-[210mm] bg-white px-[20mm] py-[16mm] font-serif text-[14px] leading-relaxed text-ink shadow-lift print:min-h-0 print:p-0 print:shadow-none">
        {!final && <p aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center text-[110px] font-black uppercase tracking-widest text-stone-400/15 [transform:rotate(-24deg)]">{l.status === 'dibatalkan' ? 'Batal' : 'Draft'}</p>}
        <header className="flex items-center gap-5 border-b-[3px] border-double border-forest pb-4 font-sans">
          <Image src={logo} alt={site} width={446} height={120} className="h-14 w-auto" />
          <div className="flex-1 text-center">
            <p className="text-lg font-bold uppercase tracking-wide text-forest">{site}</p>
            <p className="text-xs text-ink-soft">{[str('contact_address'), str('contact_whatsapp') && `WA ${str('contact_whatsapp')}`, str('contact_email')].filter(Boolean).join(' · ')}</p>
          </div>
        </header>
        <div className="mt-6 flex justify-between gap-6">
          <table className="text-left"><tbody>
            <tr><td className="pr-3 align-top">Nomor</td><td className="pr-2 align-top">:</td><td>{l.number ?? '……/DW-CW/……/……'}</td></tr>
            <tr><td className="pr-3 align-top">Lampiran</td><td className="pr-2 align-top">:</td><td>{l.attachment_note || '-'}</td></tr>
            <tr><td className="pr-3 align-top">Perihal</td><td className="pr-2 align-top">:</td><td className="font-semibold">{l.subject}</td></tr>
          </tbody></table>
          <p className="whitespace-nowrap">{l.letter_date ? formatDate(l.letter_date) : '…………… 20……'}</p>
        </div>
        <div className="mt-8"><p>Kepada Yth.</p><p className="font-semibold">{l.recipient}</p>{l.recipient_address && <p>{l.recipient_address}</p>}</div>
        <div className="mt-8 space-y-4 text-justify">{paragraphs.map((p: string, i: number) => <p key={i} className="whitespace-pre-line">{p}</p>)}</div>
        <div className="ml-auto mt-12 w-64 text-center">
          <p>{l.signer_title || 'Ketua'},</p>
          <div className="h-24" />
          <p className="font-semibold underline underline-offset-4">{l.signer_name || '(………………………)'}</p>
        </div>
      </article>
    </div>
  )
}
