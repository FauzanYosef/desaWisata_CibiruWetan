import Image from 'next/image'
import { notFound } from 'next/navigation'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { getSettings } from '@/lib/data/public'
import { brandAssets } from '@/lib/brand'
import { formatDate } from '@/lib/utils'
import type { MeetingAction, MeetingAttendee } from '@/features/office/schema'
import { PrintButton } from '../../invoice/[id]/print-button'

export const metadata = { title: 'Cetak notulen', robots: { index: false } }

export default async function PrintMeetingPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission('meetings', 'read')
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const supabase = await createClient()
  const [{ data: m }, settings] = await Promise.all([supabase.from('meetings').select('*').eq('id', id).maybeSingle(), getSettings()])
  if (!m) notFound()
  const { logo } = brandAssets(settings)
  const site = ((settings as Record<string, unknown>).site_name as string) || 'Desa Wisata Cibiru Wetan'
  const att = (m.attendees ?? []) as MeetingAttendee[]; const acts = (m.actions ?? []) as MeetingAction[]
  const row = (k: string, v: React.ReactNode) => <tr><td className="w-40 py-0.5 pr-2 align-top text-ink-soft">{k}</td><td className="py-0.5">{v}</td></tr>
  return (
    <div className="min-h-screen bg-stone-200 py-8 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-[210mm] justify-end px-4 print:hidden"><PrintButton /></div>
      <article className="mx-auto min-h-[297mm] max-w-[210mm] bg-white p-[16mm] text-[13px] text-ink shadow-lift print:min-h-0 print:p-0 print:shadow-none">
        <header className="flex items-center gap-4 border-b-2 border-forest pb-4">
          <Image src={logo} alt={site} width={446} height={120} className="h-12 w-auto" />
          <div><h1 className="font-display text-3xl text-forest">Notulen Rapat</h1><p className="text-ink-soft">{site}</p></div>
        </header>
        <table className="mt-5"><tbody>
          {row('Nama rapat', <span className="font-semibold">{m.title}</span>)}
          {row('Hari, tanggal', formatDate(m.held_at, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}
          {row('Waktu', `${formatDate(m.held_at, { hour: '2-digit', minute: '2-digit' })} WIB`)}
          {row('Tempat', m.location || '—')}
          {row('Pimpinan rapat', m.chair || '—')}
          {row('Kehadiran', `${att.filter((a) => a.present).length} dari ${att.length} orang`)}
        </tbody></table>
        <h2 className="mt-6 text-xs font-bold uppercase tracking-wider text-ink-soft">Pokok bahasan</h2><p className="mt-1 whitespace-pre-line">{m.topics || '—'}</p>
        <h2 className="mt-6 text-xs font-bold uppercase tracking-wider text-ink-soft">Keputusan</h2><p className="mt-1 whitespace-pre-line">{m.decisions || '—'}</p>
        {acts.length > 0 && <>
          <h2 className="mt-6 text-xs font-bold uppercase tracking-wider text-ink-soft">Tindak lanjut</h2>
          <table className="mt-2 w-full border-collapse"><thead><tr className="bg-forest text-left text-xs uppercase text-white"><th className="px-2 py-1.5">No</th><th className="px-2 py-1.5">Tindak lanjut</th><th className="px-2 py-1.5">Penanggung jawab</th><th className="px-2 py-1.5">Tenggat</th></tr></thead>
            <tbody>{acts.map((a, i) => <tr key={i} className="border-b border-line"><td className="px-2 py-1.5">{i + 1}</td><td className="px-2 py-1.5">{a.task}</td><td className="px-2 py-1.5">{a.pic || '—'}</td><td className="px-2 py-1.5">{a.due ? formatDate(a.due, { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}</td></tr>)}</tbody></table>
        </>}
        <h2 className="mt-6 text-xs font-bold uppercase tracking-wider text-ink-soft">Daftar hadir</h2>
        <table className="mt-2 w-full border-collapse"><thead><tr className="border-b-2 border-forest text-left text-xs uppercase"><th className="px-2 py-1.5">No</th><th className="px-2 py-1.5">Nama</th><th className="px-2 py-1.5">Jabatan</th><th className="w-40 px-2 py-1.5">Tanda tangan</th></tr></thead>
          <tbody>{att.filter((a) => a.present).map((a, i) => <tr key={i} className="h-9 border-b border-line"><td className="px-2">{i + 1}</td><td className="px-2">{a.name}</td><td className="px-2">{a.role || ''}</td><td className="px-2" /></tr>)}</tbody></table>
        <div className="ml-auto mt-12 w-56 text-center"><p>Notulis,</p><div className="h-20" /><p className="border-t border-ink pt-1">Sekretaris</p></div>
      </article>
    </div>
  )
}
