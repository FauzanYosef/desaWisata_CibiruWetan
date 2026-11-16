'use client'
import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface CalendarEvent { id: string; title: string; days: string[] }

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
const monthLabel = (y: number, m: number) => new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m, 1)))
const key = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`

/**
 * Kalender bulanan agenda. `today` dan `initial` (YYYY-MM-DD, WIB) dihitung di server supaya
 * tampilan awal sama di server dan browser. Klik tanggal → gulir ke kartu agenda (#agenda-<id>).
 */
export function EventCalendar({ events, today, initial }: { events: CalendarEvent[]; today: string; initial: string }) {
  const [ym, setYm] = useState(() => ({ y: Number(initial.slice(0, 4)), m: Number(initial.slice(5, 7)) - 1 }))
  const [picked, setPicked] = useState<string | null>(null)

  const byDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>()
    for (const e of events) for (const d of e.days) map.set(d, [...(map.get(d) ?? []), e])
    return map
  }, [events])

  const { y, m } = ym
  const firstWeekday = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7 // Senin = 0
  const daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
  const cells: (number | null)[] = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)]
  while (cells.length % 7) cells.push(null)
  const shift = (d: number) => { setPicked(null); setYm(({ y, m }) => { const t = new Date(Date.UTC(y, m + d, 1)); return { y: t.getUTCFullYear(), m: t.getUTCMonth() } }) }
  const monthEvents = events.filter((e) => e.days.some((d) => d.startsWith(key(y, m, 1).slice(0, 7))))
  const shown = picked ? byDay.get(picked) ?? [] : monthEvents

  const go = (id: string) => {
    const el = document.getElementById(`agenda-${id}`)
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    el.classList.add('ring-2', 'ring-leaf')
    window.setTimeout(() => el.classList.remove('ring-2', 'ring-leaf'), 1800)
  }

  return (
    <div className="grid gap-8 rounded-[var(--radius-card)] bg-white p-5 shadow-soft sm:p-8 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-2xl capitalize text-forest" aria-live="polite">{monthLabel(y, m)}</h2>
          <div className="flex gap-1">
            <button type="button" onClick={() => shift(-1)} aria-label="Bulan sebelumnya" className="flex size-10 items-center justify-center rounded-full hover:bg-forest-50"><ChevronLeft className="size-5" /></button>
            <button type="button" onClick={() => shift(1)} aria-label="Bulan berikutnya" className="flex size-10 items-center justify-center rounded-full hover:bg-forest-50"><ChevronRight className="size-5" /></button>
          </div>
        </div>
        <div role="grid" aria-label={`Kalender ${monthLabel(y, m)}`} className="grid grid-cols-7 gap-1 text-center text-sm">
          {WEEKDAYS.map((w) => <div key={w} role="columnheader" className="py-2 text-xs font-bold uppercase tracking-wider text-ink-soft">{w}</div>)}
          {cells.map((d, i) => {
            if (!d) return <div key={`x${i}`} role="gridcell" />
            const k = key(y, m, d)
            const has = byDay.get(k)
            const isToday = k === today
            const on = picked === k
            return (
              <div key={k} role="gridcell">
                <button type="button" disabled={!has} onClick={() => setPicked(on ? null : k)} aria-pressed={on}
                  aria-label={`${d} ${monthLabel(y, m)}${has ? `, ${has.length} agenda` : ''}`}
                  className={cn('relative mx-auto flex aspect-square w-full max-w-12 flex-col items-center justify-center rounded-xl transition-colors',
                    has ? 'bg-forest-50 font-semibold text-forest hover:bg-forest hover:text-white' : 'text-ink-soft',
                    on && 'bg-forest text-white', isToday && !on && 'ring-2 ring-sage')}>
                  {d}
                  {has && <span className={cn('absolute bottom-1.5 size-1.5 rounded-full', on ? 'bg-white' : 'bg-leaf')} aria-hidden />}
                </button>
              </div>
            )
          })}
        </div>
      </div>
      <div className="lg:col-span-5">
        <p className="mb-3 text-xs font-bold uppercase tracking-wider text-ink-soft">{picked ? `Agenda ${picked.split('-').reverse().join('/')}` : 'Agenda bulan ini'}</p>
        {shown.length ? (
          <ul className="space-y-2">
            {shown.map((e) => (
              <li key={e.id}>
                <button type="button" onClick={() => go(e.id)} className="w-full rounded-xl border border-line px-4 py-3 text-left transition hover:border-forest hover:bg-forest-50">
                  <span className="block font-semibold text-forest">{e.title}</span>
                  <span className="text-xs text-ink-soft">{e.days.length > 1 ? `${e.days[0].split('-').reverse().join('/')} – ${e.days[e.days.length - 1].split('-').reverse().join('/')}` : e.days[0].split('-').reverse().join('/')}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="rounded-xl bg-sand-200 p-4 text-sm text-ink-soft">Tidak ada agenda di bulan ini. Gunakan panah untuk melihat bulan lain.</p>}
      </div>
    </div>
  )
}
