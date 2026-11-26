import { Paperclip } from 'lucide-react'
import { officeFile } from '@/features/office/schema'

/** Tautan ke berkas privat (dibuka lewat URL bertanda tangan berumur pendek). */
export function FileLink({ path, label = 'Lampiran', finance }: { path: string | null | undefined; label?: string; finance?: boolean }) {
  if (!path) return null
  const href = finance ? `/api/finance-file?path=${encodeURIComponent(path)}` : officeFile(path)
  return (
    <a href={href} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-sm font-semibold text-leaf hover:underline">
      <Paperclip className="size-3.5" />{label}
    </a>
  )
}
