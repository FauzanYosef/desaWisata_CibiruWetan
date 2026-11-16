'use client'
import { useId, useMemo, useState, useSyncExternalStore } from 'react'
import { Calculator, Check, Gift, Info, MessageCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { cn, formatDate, formatRupiah, whatsappLink } from '@/lib/utils'
import { findTier, type Estimator } from '@/features/estimator/schema'

interface FormState { name: string; origin: string; audience: string; theme: string; pkg: string; date: string; participants: string; addons: string[] }
const EMPTY: FormState = { name: '', origin: '', audience: '', theme: '', pkg: '', date: '', participants: '', addons: [] }
const subscribeHash = (cb: () => void) => { window.addEventListener('hashchange', cb); return () => window.removeEventListener('hashchange', cb) }
const rp = (n: number) => formatRupiah(n) ?? 'Rp0'

export function CostEstimator({ calculators, phone }: { calculators: Estimator[]; phone?: string | null }) {
  // tab awal bisa dipilih lewat tautan, mis. /estimasi-biaya#live-in-homestay
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash.slice(1), () => '')
  const active = calculators.some((c) => c.slug === hash) ? hash : calculators[0]?.slug
  // simpan isian per kalkulator supaya tidak hilang saat berpindah tab
  const [forms, setForms] = useState<Record<string, FormState>>({})

  const select = (slug: string) => { history.replaceState(null, '', `#${slug}`); window.dispatchEvent(new HashChangeEvent('hashchange')) }
  const calc = calculators.find((c) => c.slug === active) ?? calculators[0]
  if (!calc) return null
  const form = forms[calc.slug] ?? EMPTY
  const update = (patch: Partial<FormState>) => setForms((s) => ({ ...s, [calc.slug]: { ...(s[calc.slug] ?? EMPTY), ...patch } }))

  return (
    <div>
      {calculators.length > 1 && (
        <div role="tablist" aria-label="Jenis paket" className="mb-10 flex flex-wrap gap-2">
          {calculators.map((c) => (
            <button key={c.slug} role="tab" type="button" aria-selected={c.slug === calc.slug} onClick={() => select(c.slug)}
              className={cn('min-h-11 rounded-full px-5 text-sm font-semibold transition-colors', c.slug === calc.slug ? 'bg-forest text-white shadow-soft' : 'bg-white text-forest hover:bg-sand-200')}>
              {c.title}
            </button>
          ))}
        </div>
      )}
      <EstimatorForm key={calc.slug} calc={calc} form={form} update={update} phone={phone} />
    </div>
  )
}

function EstimatorForm({ calc, form, update, phone }: { calc: Estimator; form: FormState; update: (p: Partial<FormState>) => void; phone?: string | null }) {
  const id = useId()
  const [touched, setTouched] = useState(false)
  const n = Number.parseInt(form.participants, 10)
  const tierResult = findTier(calc, n)
  const pkg = calc.packages.find((p) => p.label === form.pkg)
  const addons = calc.addons.filter((a) => form.addons.includes(a.label))
  const sortedTiers = useMemo(() => [...calc.tiers].sort((a, b) => a.min - b.min), [calc.tiers])
  const minN = sortedTiers[0]?.min ?? 1
  const maxN = sortedTiers[sortedTiers.length - 1]?.max ?? 1

  const perPax = tierResult.tier ? tierResult.tier.price + (pkg?.price ?? 0) + addons.reduce((s, a) => s + a.price, 0) : null
  const total = perPax != null ? perPax * n : null

  const missing = [
    !form.name.trim() && 'nama penanggung jawab',
    !tierResult.tier && 'jumlah peserta yang valid',
    calc.packages.length > 0 && !pkg && (calc.packageLabel || 'paket').toLowerCase(),
  ].filter(Boolean) as string[]

  const details = [
    `Nama: ${form.name.trim() || '-'}`,
    form.origin.trim() && `Asal: ${form.origin.trim()}`,
    form.audience && `Instansi: ${form.audience}`,
    form.theme && `${calc.themeLabel || 'Tema'}: ${form.theme}`,
    pkg && `${calc.packageLabel || 'Paket'}: ${pkg.label}`,
    form.date && `Rencana kunjungan: ${formatDate(form.date)}`,
    Number.isFinite(n) && n > 0 && `Jumlah peserta: ${n} orang`,
    addons.length > 0 && `${calc.addonsLabel || 'Tambahan'}: ${addons.map((a) => a.label).join(', ')}`,
    perPax != null && total != null && `Estimasi: ${rp(perPax)}/orang · total ${rp(total)}`,
  ].filter((l): l is string => typeof l === 'string' && l !== '')
  const message = [`Halo, saya ingin konsultasi *${calc.title}* (estimasi dari website).`, '', ...details, '', 'Mohon info ketersediaan dan rincian biayanya. Terima kasih.'].join('\n')
  const href = whatsappLink(phone, message)

  const participantHint = (() => {
    if (tierResult.reason === 'below') return `Minimal ${tierResult.min} peserta untuk paket ini.`
    if (tierResult.reason === 'above') return `Lebih dari ${tierResult.max} peserta? Hubungi tim kami untuk penawaran khusus.`
    if (tierResult.reason === 'gap') return 'Jumlah ini belum punya tarif. Hubungi tim kami.'
    if (tierResult.tier) return `Tarif ${tierResult.tier.min}–${tierResult.tier.max} peserta: ${rp(tierResult.tier.price)}/orang`
    return `Untuk ${minN}–${maxN} peserta.`
  })()

  return (
    <div className="grid gap-10 lg:grid-cols-12">
      <form className="space-y-8 lg:col-span-7" onSubmit={(e) => e.preventDefault()} noValidate>
        <div>
          <h2 className="font-display text-3xl text-forest">{calc.title}</h2>
          {calc.description && <p className="mt-2 text-ink-soft">{calc.description}</p>}
        </div>

        <fieldset className="grid gap-5 rounded-[var(--radius-card)] bg-white p-6 shadow-soft sm:grid-cols-2 sm:p-8">
          <legend className="sr-only">Data rombongan</legend>
          <div className="sm:col-span-2">
            <Label htmlFor={`${id}-name`}>Nama penanggung jawab rombongan *</Label>
            <Input id={`${id}-name`} value={form.name} onChange={(e) => update({ name: e.target.value })} autoComplete="name" maxLength={120}
              aria-invalid={touched && !form.name.trim()} />
          </div>
          <div>
            <Label htmlFor={`${id}-origin`}>Asal (kota/kabupaten)</Label>
            <Input id={`${id}-origin`} value={form.origin} onChange={(e) => update({ origin: e.target.value })} maxLength={160} placeholder="mis. Kota Bandung" />
          </div>
          {calc.audiences.length > 0 && (
            <div>
              <Label htmlFor={`${id}-aud`}>Instansi / lembaga</Label>
              <Select id={`${id}-aud`} value={form.audience} onChange={(e) => update({ audience: e.target.value })}>
                <option value="">Pilih…</option>
                {calc.audiences.map((a) => <option key={a} value={a}>{a}</option>)}
              </Select>
            </div>
          )}
          {calc.themes.length > 0 && (
            <div>
              <Label htmlFor={`${id}-theme`}>{calc.themeLabel || 'Tema'}</Label>
              <Select id={`${id}-theme`} value={form.theme} onChange={(e) => update({ theme: e.target.value })}>
                <option value="">Pilih…</option>
                {calc.themes.map((t) => <option key={t} value={t}>{t}</option>)}
              </Select>
            </div>
          )}
          <div>
            <Label htmlFor={`${id}-date`}>Rencana tanggal kunjungan</Label>
            <Input id={`${id}-date`} type="date" value={form.date} onChange={(e) => update({ date: e.target.value })} />
          </div>
          <div>
            <Label htmlFor={`${id}-n`}>Jumlah peserta *</Label>
            <Input id={`${id}-n`} type="number" inputMode="numeric" min={minN} max={maxN} value={form.participants}
              onChange={(e) => update({ participants: e.target.value })} placeholder={`${minN}–${maxN}`}
              aria-invalid={(touched || form.participants !== '') && !tierResult.tier} aria-describedby={`${id}-n-hint`} />
            <p id={`${id}-n-hint`} className={cn('mt-1.5 text-xs', tierResult.tier || tierResult.reason === 'empty' ? 'text-ink-soft' : 'text-amber-700')}>{participantHint}</p>
          </div>
        </fieldset>

        {calc.packages.length > 0 && (
          <fieldset>
            <legend className="mb-3 font-display text-xl text-forest">{calc.packageLabel || 'Paket'} *</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {calc.packages.map((p) => {
                const on = form.pkg === p.label
                return (
                  <label key={p.label} className={cn('flex cursor-pointer items-start gap-3 rounded-2xl border bg-white p-4 transition-colors', on ? 'border-forest ring-2 ring-forest/20' : 'border-line hover:border-forest/40')}>
                    <input type="radio" name={`${id}-pkg`} className="mt-1 accent-forest" checked={on} onChange={() => update({ pkg: p.label })} />
                    <span><span className="block font-semibold">{p.label}</span>{p.price > 0 && <span className="text-sm text-ink-soft">+ {rp(p.price)}/orang</span>}</span>
                  </label>
                )
              })}
            </div>
          </fieldset>
        )}

        {calc.addons.length > 0 && (
          <fieldset>
            <legend className="mb-3 font-display text-xl text-forest">{calc.addonsLabel || 'Tambahan'} <span className="font-sans text-sm font-normal text-ink-soft">(opsional, per orang)</span></legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {calc.addons.map((a) => {
                const on = form.addons.includes(a.label)
                return (
                  <label key={a.label} className={cn('flex cursor-pointer items-start gap-3 rounded-2xl border bg-white p-4 transition-colors', on ? 'border-forest ring-2 ring-forest/20' : 'border-line hover:border-forest/40')}>
                    <input type="checkbox" className="mt-1 accent-forest" checked={on}
                      onChange={() => update({ addons: on ? form.addons.filter((x) => x !== a.label) : [...form.addons, a.label] })} />
                    <span><span className="block font-semibold">{a.label}</span><span className="text-sm text-ink-soft">+ {rp(a.price)}</span></span>
                  </label>
                )
              })}
            </div>
          </fieldset>
        )}

        {(calc.includes.length > 0 || calc.bonuses.length > 0) && (
          <section aria-labelledby={`${id}-inc`} className="rounded-[var(--radius-card)] bg-white p-6 shadow-soft sm:p-8">
            <h3 id={`${id}-inc`} className="font-display text-xl text-forest">Harga sudah termasuk</h3>
            {calc.includesLabel && <p className="mt-1 text-sm text-ink-soft">{calc.includesLabel}</p>}
            {calc.includes.length > 0 && (
              <ul className="mt-4 grid gap-x-6 gap-y-2.5 text-sm sm:grid-cols-2">
                {calc.includes.map((f) => <li key={f} className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-leaf" aria-hidden />{f}</li>)}
              </ul>
            )}
            {calc.bonuses.length > 0 && (
              <>
                <h4 className="mt-6 text-xs font-bold uppercase tracking-wider text-ink-soft">Gratis</h4>
                <ul className="mt-3 grid gap-x-6 gap-y-2.5 text-sm sm:grid-cols-2">
                  {calc.bonuses.map((f) => <li key={f} className="flex gap-2.5"><Gift className="mt-0.5 size-4 shrink-0 text-leaf" aria-hidden />{f}</li>)}
                </ul>
              </>
            )}
          </section>
        )}
      </form>

      <aside className="lg:col-span-5" id={`${id}-summary`}>
        <div className="sticky top-28 space-y-5 rounded-[var(--radius-card)] bg-white p-7 shadow-soft" aria-live="polite">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-ink-soft"><Calculator className="size-4 text-leaf" />Ringkasan estimasi</p>
          <dl className="space-y-2.5 text-sm">
            <Row label={tierResult.tier ? `Tarif dasar (${tierResult.tier.min}–${tierResult.tier.max} peserta)` : 'Tarif dasar'} value={tierResult.tier ? rp(tierResult.tier.price) : '—'} />
            {pkg && pkg.price > 0 && <Row label={pkg.label} value={`+ ${rp(pkg.price)}`} />}
            {addons.map((a) => <Row key={a.label} label={a.label} value={`+ ${rp(a.price)}`} />)}
          </dl>
          <div className="border-t border-line pt-4">
            <p className="text-xs uppercase tracking-wider text-ink-soft">Per orang</p>
            <p className="font-display text-4xl text-forest">{perPax != null ? rp(perPax) : '—'}</p>
            {total != null && <p className="mt-1 text-ink-soft">Total {n} peserta: <strong className="text-ink">{rp(total)}</strong></p>}
          </div>
          {href ? (
            missing.length === 0 ? (
              <Button asChild size="lg" className="w-full"><a href={href} target="_blank" rel="noopener noreferrer"><MessageCircle />Kirim ke WhatsApp pengelola</a></Button>
            ) : (
              <>
                <Button type="button" size="lg" className="w-full" onClick={() => setTouched(true)} aria-describedby={`${id}-missing`}><MessageCircle />Kirim ke WhatsApp pengelola</Button>
                {touched && <p id={`${id}-missing`} className="text-sm text-amber-700">Lengkapi dulu: {missing.join(', ')}.</p>}
              </>
            )
          ) : <p className="text-sm text-amber-700">Nomor WhatsApp pengelola belum diatur.</p>}
          {calc.note && <p className="flex gap-2 rounded-2xl bg-sand-200 p-4 text-sm"><Info className="mt-0.5 size-4 shrink-0 text-forest" />{calc.note}</p>}
          <ul className="space-y-1.5 text-xs text-ink-soft">
            <li className="flex gap-2"><Check className="size-3.5 shrink-0 text-leaf" />Tanpa pembayaran daring — tim kami menghubungi Anda.</li>
          </ul>
        </div>
      </aside>

      {/* Di layar kecil ringkasan ada di bawah formulir — tampilkan total di bilah bawah. */}
      <a href={`#${id}-summary`} className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-line bg-white/95 px-4 py-3 shadow-[0_-8px_24px_rgba(0,0,0,0.06)] backdrop-blur lg:hidden">
        <span><span className="block text-[11px] uppercase tracking-wider text-ink-soft">Estimasi per orang</span><span className="font-display text-xl text-forest">{perPax != null ? rp(perPax) : '—'}</span></span>
        <span className="text-right text-sm">{total != null ? <>Total <strong>{rp(total)}</strong></> : <span className="text-ink-soft">Isi jumlah peserta</span>}<span className="block text-xs font-semibold text-leaf">Lihat ringkasan ↓</span></span>
      </a>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between gap-4"><dt className="text-ink-soft">{label}</dt><dd className="shrink-0 font-semibold">{value}</dd></div>
}
