'use client'
import { useRef, useState } from 'react'
import { ImageIcon, Library, Loader2, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { MediaPicker } from './media-picker'
import { uploadImage } from './upload'

/** Unggah (dengan kompresi), pilih dari pustaka, atau tempel URL. */
export function ImageField({ value, onChange, folder = 'umum', id, compact }: { value?: string | null; onChange: (v: string | null) => void; folder?: string; id?: string; compact?: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [lib, setLib] = useState(false)

  const onFile = async (files: FileList | null) => {
    const f = files?.[0]
    if (!f) return
    setBusy(true)
    try { const r = await uploadImage(f, folder); onChange(r.url); toast.success('Gambar terunggah') }
    catch (e) { toast.error((e as Error).message) }
    finally { setBusy(false); if (inputRef.current) inputRef.current.value = '' }
  }

  return (
    <div className="space-y-2">
      <div className={`relative overflow-hidden rounded-xl border border-dashed border-line bg-white ${compact ? 'aspect-[16/9]' : 'aspect-[16/10]'}`}>
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="Pratinjau gambar" className="size-full object-cover" />
        ) : <div className="flex size-full flex-col items-center justify-center gap-1 text-ink-soft"><ImageIcon className="size-7" /><span className="text-xs">Belum ada gambar</span></div>}
        {busy && <div className="absolute inset-0 flex items-center justify-center bg-white/70"><Loader2 className="animate-spin text-forest" /></div>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="secondary" onClick={() => inputRef.current?.click()} disabled={busy}><Upload />Unggah</Button>
        <Button type="button" size="sm" variant="secondary" onClick={() => setLib(true)}><Library />Pustaka</Button>
        {value && <Button type="button" size="sm" variant="ghost" onClick={() => onChange(null)} aria-label="Hapus gambar"><Trash2 /></Button>}
      </div>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" hidden onChange={(e) => onFile(e.target.files)} />
      <Input id={id} placeholder="atau tempel URL gambar" value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} className="h-9 text-xs" />
      <MediaPicker open={lib} onOpenChange={setLib} onPick={(m) => onChange(m.url)} />
    </div>
  )
}
