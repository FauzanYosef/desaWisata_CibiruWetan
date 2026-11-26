'use client'
import { useRouter } from 'next/navigation'
import { useRef, useState, useTransition } from 'react'
import { Hash, Save } from 'lucide-react'
import { toast } from 'sonner'
import { saveSequence, setCounter } from '@/features/numbering/actions'
import { NUMBER_TOKENS, RESET_LABELS, formatError, numberScope, renderNumber, type ResetPeriod } from '@/features/numbering/format'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'

export interface SequenceRow {
  key: string; label: string; description: string | null; format: string; padding: number; reset_period: ResetPeriod
  counters: { scope: string; last: number }[]
}

export function NumberingManager({ rows, today, canUpdate }: { rows: SequenceRow[]; today: string; canUpdate: boolean }) {
  return (
    <div className="space-y-6">
      {!canUpdate && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">Anda hanya dapat melihat pengaturan penomoran.</p>}
      <div className="grid gap-6 xl:grid-cols-2">{rows.map((r) => <SequenceCard key={r.key} row={r} today={today} canUpdate={canUpdate} />)}</div>
      <section className="rounded-2xl border border-line bg-white p-6">
        <h2 className="mb-3 font-semibold text-forest">Token yang bisa dipakai</h2>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {NUMBER_TOKENS.map((t) => <div key={t.token} className="flex gap-3"><dt><code className="rounded bg-forest-50 px-1.5 py-0.5 font-mono text-forest">{t.token}</code></dt><dd className="text-ink-soft">{t.label}</dd></div>)}
        </dl>
        <p className="mt-4 text-sm text-ink-soft">Di luar token hanya boleh huruf, angka, spasi, dan tanda <code>. / _ -</code>. Mengubah format tidak mengubah nomor dokumen yang sudah terbit.</p>
      </section>
    </div>
  )
}

function SequenceCard({ row, today, canUpdate }: { row: SequenceRow; today: string; canUpdate: boolean }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [format, setFormat] = useState(row.format)
  const [padding, setPadding] = useState(row.padding)
  const [reset, setReset] = useState<ResetPeriod>(row.reset_period)
  const needsCode = format.includes('{KODE}')
  const [code, setCode] = useState('A')
  const formatRef = useRef<HTMLInputElement>(null)

  const err = formatError(format)
  const scope = numberScope(reset, today, needsCode ? code : null)
  const last = row.counters.find((c) => c.scope === scope)?.last ?? 0
  const [lastInput, setLastInput] = useState<string>('')
  const next = err ? '—' : renderNumber(format, last + 1, padding, today, needsCode ? code : null)
  const dirty = format !== row.format || padding !== row.padding || reset !== row.reset_period

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, msg: string) => start(async () => {
    const r = await fn()
    if (r.ok) { toast.success(msg); router.refresh() } else toast.error(r.error)
  })
  const insertToken = (t: string) => {
    const el = formatRef.current
    const at = el?.selectionStart ?? format.length
    const end = el?.selectionEnd ?? at
    setFormat(format.slice(0, at) + t + format.slice(end))
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(at + t.length, at + t.length) })
  }
  const id = (s: string) => `${row.key}-${s}`

  return (
    <section className="rounded-2xl border border-line bg-white p-6" aria-labelledby={id('title')}>
      <div className="mb-5 flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-forest-50 text-forest"><Hash className="size-5" /></span>
        <div><h2 id={id('title')} className="font-semibold text-forest">{row.label}</h2>{row.description && <p className="text-sm text-ink-soft">{row.description}</p>}</div>
      </div>

      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => saveSequence({ key: row.key, label: row.label, format, padding, reset_period: reset }), 'Format disimpan') }}>
        <div>
          <Label htmlFor={id('format')}>Format nomor</Label>
          <Input ref={formatRef} id={id('format')} value={format} onChange={(e) => setFormat(e.target.value)} disabled={!canUpdate} className="font-mono" aria-invalid={!!err} aria-describedby={id('format-help')} maxLength={60} />
          {canUpdate && <div className="mt-2 flex flex-wrap gap-1.5">{NUMBER_TOKENS.map((t) => <button key={t.token} type="button" onClick={() => insertToken(t.token)} title={t.label} className="rounded-full border border-line px-2.5 py-1 font-mono text-xs text-forest hover:bg-forest-50">{t.token}</button>)}</div>}
          <p id={id('format-help')} className={err ? 'mt-2 text-sm text-red-700' : 'sr-only'} role={err ? 'alert' : undefined}>{err ?? 'Format valid'}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><Label htmlFor={id('pad')}>Jumlah digit nomor urut</Label><Input id={id('pad')} type="number" min={1} max={8} value={padding} onChange={(e) => setPadding(Math.min(8, Math.max(1, Number(e.target.value) || 1)))} disabled={!canUpdate} /></div>
          <div><Label htmlFor={id('reset')}>Nomor urut mulai dari 1 lagi</Label><Select id={id('reset')} value={reset} onChange={(e) => setReset(e.target.value as ResetPeriod)} disabled={!canUpdate}>{Object.entries(RESET_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
        </div>
        {needsCode && <div className="sm:w-1/2"><Label htmlFor={id('code')}>Contoh kode</Label><Input id={id('code')} value={code} onChange={(e) => setCode(e.target.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 10))} /></div>}

        <div className="rounded-xl bg-ivory px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Nomor berikutnya</p>
          <p className="mt-1 break-all font-mono text-xl text-forest" aria-live="polite">{next}</p>
          <p className="mt-1 text-xs text-ink-soft">Nomor terakhir periode ini: {last || 'belum ada'}</p>
        </div>
        {canUpdate && <Button type="submit" disabled={!dirty || !!err || pending}><Save />Simpan format</Button>}
      </form>

      {canUpdate && (
        <form className="mt-5 border-t border-line pt-5" onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await setCounter({ key: row.key, last: lastInput, code: needsCode ? code : undefined }); if (r.ok) setLastInput(''); return r }, 'Nomor terakhir diatur') }}>
          <Label htmlFor={id('last')}>Lanjutkan dari buku manual: nomor terakhir yang sudah dipakai{needsCode ? ` (kode ${code || '…'})` : ''}</Label>
          <div className="flex flex-wrap gap-2">
            <Input id={id('last')} type="number" min={0} max={99999999} inputMode="numeric" value={lastInput} onChange={(e) => setLastInput(e.target.value)} className="w-40" placeholder={String(last)} required />
            <Button type="submit" variant="secondary" disabled={pending || lastInput === '' || (needsCode && !code)}>Atur</Button>
          </div>
          <p className="mt-2 text-xs text-ink-soft">Hanya untuk periode berjalan. Perubahan tercatat di Audit Log.</p>
        </form>
      )}
    </section>
  )
}
