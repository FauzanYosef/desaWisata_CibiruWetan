import { cn } from '@/lib/utils'
import { fmtCell } from '@/features/reports/format'
import type { Report } from '@/features/reports/types'

const num = (t?: string) => t === 'money' || t === 'number'

/** Tampilan laporan — dipakai di layar dan halaman cetak/PDF. */
export function ReportView({ report, print }: { report: Report; print?: boolean }) {
  return (
    <div className={cn('space-y-6', print && 'space-y-7')}>
      {report.sections.map((s) => (
        <section key={s.title} className={cn(print ? 'break-inside-avoid-page' : 'rounded-2xl border border-line bg-white p-5 sm:p-6')}>
          <h2 className={cn('font-semibold text-forest', print ? 'border-b-2 border-forest pb-1 text-base' : 'text-lg')}>{s.title}</h2>
          {s.note && <p className="mt-1 text-xs text-ink-soft">{s.note}</p>}
          {s.stats && s.stats.length > 0 && (
            <dl className={cn('mt-4 grid gap-3', print ? 'grid-cols-4' : 'grid-cols-2 lg:grid-cols-4')}>
              {s.stats.map((st) => (
                <div key={st.label} className={cn('rounded-xl p-3', print ? 'border border-line' : 'bg-ivory')}>
                  <dt className="text-xs text-ink-soft">{st.label}</dt>
                  <dd className={cn('font-display text-forest', print ? 'text-lg' : 'text-2xl')}>{fmtCell(st.value, st.type)}</dd>
                </div>
              ))}
            </dl>
          )}
          {s.columns && (
            !s.rows?.length ? <p className="mt-4 text-sm text-ink-soft">{s.empty ?? 'Tidak ada data.'}</p> : (
              <div className={cn('mt-4', !print && 'overflow-x-auto')}>
                <table className={cn('w-full text-left', print ? 'text-[11px]' : 'min-w-[560px] text-sm')}>
                  <thead><tr className={cn(print ? 'bg-forest text-white' : 'border-b border-line text-xs uppercase tracking-wider text-ink-soft')}>
                    {s.columns.map((c) => <th key={c.key} className={cn('px-2 py-2 font-semibold', num(c.type) && 'text-right')}>{c.label}</th>)}
                  </tr></thead>
                  <tbody className="divide-y divide-line">
                    {s.rows.map((r, i) => <tr key={i}>{s.columns!.map((c) => <td key={c.key} className={cn('px-2 py-1.5 align-top', num(c.type) && 'whitespace-nowrap text-right tabular-nums', c.type === 'date' && 'whitespace-nowrap')}>{fmtCell(r[c.key], c.type)}</td>)}</tr>)}
                  </tbody>
                  {s.totals && <tfoot><tr className="border-t-2 border-forest font-bold text-forest">
                    {s.columns.map((c) => <td key={c.key} className={cn('px-2 py-2', num(c.type) && 'whitespace-nowrap text-right tabular-nums')}>{s.totals![c.key] === undefined ? '' : fmtCell(s.totals![c.key], c.type)}</td>)}
                  </tr></tfoot>}
                </table>
              </div>
            )
          )}
        </section>
      ))}
    </div>
  )
}
