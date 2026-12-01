import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { can } from '@/lib/permissions'
import type { Cell, Report, ReportKey, Section } from './types'
import { REPORTS } from './types'
import { ASSET_CONDITIONS, DISPOSITION_STATUS, INCOMING_STATUS, OUTGOING_STATUS, PURCHASE_STATUS, ARCHIVE_CATEGORIES, LETTER_NATURE } from '@/features/office/schema'
import { AGENDA_KINDS, AGENDA_STATUS, DEBT_KINDS, DEBT_STATUS, INVOICE_STATUS } from '@/features/finance/schema'

type SB = Awaited<ReturnType<typeof createClient>>
type Row = Record<string, unknown>

/** Ambil semua baris (melewati batas 1.000 baris PostgREST), maks. 20.000. */
async function all<T = Row>(make: () => { range: (a: number, b: number) => PromiseLike<{ data: unknown; error: unknown }> }): Promise<T[]> {
  const out: T[] = []
  for (let off = 0; off < 20_000; off += 1000) {
    const { data, error } = await make().range(off, off + 999)
    if (error || !Array.isArray(data)) break
    out.push(...(data as T[]))
    if (data.length < 1000) break
  }
  return out
}

const n = (v: unknown) => Number(v ?? 0) || 0
const day = (iso: unknown) => (typeof iso === 'string' ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date(iso)) : null)
/** Relasi PostgREST bisa berupa objek atau array */
const one = (v: unknown) => ((Array.isArray(v) ? v[0] : v) ?? null) as Row | null
const label = (map: Record<string, { label: string } | string>, k: unknown) => { const v = map[String(k)]; return typeof v === 'string' ? v : v?.label ?? String(k ?? '') }
function groupSum<T, F extends string>(items: T[], key: (t: T) => string, fields: Record<F, (t: T) => number>): ({ key: string } & Record<F, number>)[] {
  const m = new Map<string, Record<string, number>>()
  for (const it of items) {
    const k = key(it) || '—'
    const acc = m.get(k) ?? Object.fromEntries(Object.keys(fields).map((f) => [f, 0]))
    for (const [f, fn] of Object.entries(fields) as [string, (t: T) => number][]) acc[f] += fn(it)
    m.set(k, acc)
  }
  return [...m.entries()].map(([k, v]) => ({ key: k, ...v })) as ({ key: string } & Record<F, number>)[]
}
const sumBy = <T,>(rows: T[], f: (r: T) => number) => rows.reduce((s, r) => s + f(r), 0)

export async function buildReport(key: ReportKey, from: string, to: string, perms: readonly string[]): Promise<Report> {
  const supabase = await createClient()
  const meta = REPORTS.find((r) => r.key === key)!
  const tsFrom = `${from}T00:00:00+07:00`; const tsTo = `${to}T23:59:59.999+07:00`
  const ctx = { supabase, from, to, tsFrom, tsTo, perms }
  const sections = await ({ keuangan, penjualan, kunjungan, aset, sekretariat } as const)[key](ctx)
  return { key, title: meta.title, from, to, generatedAt: new Date().toISOString(), sections }
}

interface Ctx { supabase: SB; from: string; to: string; tsFrom: string; tsTo: string; perms: readonly string[] }

// ============================================================== Keuangan
async function keuangan({ supabase, from, to }: Ctx): Promise<Section[]> {
  const [accounts, before, period, invoices, debts] = await Promise.all([
    supabase.from('cash_accounts').select('id,name,opening_balance,sort_order').order('sort_order'),
    all<Row>(() => supabase.from('cash_transactions').select('account_id,direction,amount').lt('tx_date', from)),
    all<Row>(() => supabase.from('cash_transactions').select('tx_date,account_id,direction,amount,category,description,source_type,created_at').gte('tx_date', from).lte('tx_date', to).order('tx_date').order('created_at')),
    all<Row>(() => supabase.from('invoices').select('id,number,visit_date,addressed_to,institution,total,paid_amount,status').gte('visit_date', from).lte('visit_date', to).neq('status', 'cancelled').order('visit_date')),
    supabase.from('debts').select('kind,party,issued_date,due_date,amount,paid_amount,status').in('status', ['open', 'partial']).order('due_date', { nullsFirst: false }),
  ])
  const accs = (accounts.data ?? []) as Row[]
  const accName = new Map(accs.map((a) => [a.id as string, a.name as string]))
  const signed = (r: Row) => (r.direction === 'in' ? n(r.amount) : -n(r.amount))
  const perAcc = accs.map((a) => {
    const open = n(a.opening_balance) + sumBy(before.filter((r) => r.account_id === a.id), signed)
    const tx = period.filter((r) => r.account_id === a.id)
    const masuk = sumBy(tx.filter((r) => r.direction === 'in'), (r) => n(r.amount))
    const keluar = sumBy(tx.filter((r) => r.direction === 'out'), (r) => n(r.amount))
    return { akun: a.name as string, awal: open, masuk, keluar, akhir: open + masuk - keluar }
  })
  const tot = { awal: sumBy(perAcc, (r) => r.awal), masuk: sumBy(perAcc, (r) => r.masuk), keluar: sumBy(perAcc, (r) => r.keluar), akhir: sumBy(perAcc, (r) => r.akhir) }

  // keuntungan per kegiatan: biaya = pengeluaran terposting yang ditautkan ke invoice
  const ids = invoices.map((i) => i.id as string)
  const exps = ids.length ? await all<Row>(() => supabase.from('expenses').select('invoice_id,total').in('invoice_id', ids).eq('status', 'posted')) : []
  const cost = new Map<string, number>(); for (const e of exps) cost.set(e.invoice_id as string, (cost.get(e.invoice_id as string) ?? 0) + n(e.total))
  const profitRows = invoices.map((i) => ({
    no: i.number as string, tanggal: i.visit_date as string, konsumen: [i.institution, i.addressed_to].filter(Boolean).join(' · '),
    pendapatan: n(i.total), biaya: cost.get(i.id as string) ?? 0, untung: n(i.total) - (cost.get(i.id as string) ?? 0), status: label(INVOICE_STATUS, i.status),
  }))
  const debtRows = ((debts.data ?? []) as Row[]).map((d) => ({
    jenis: label(DEBT_KINDS, d.kind), pihak: d.party as string, tanggal: d.issued_date as string, jatuh_tempo: (d.due_date as string) ?? null,
    nominal: n(d.amount), dibayar: n(d.paid_amount), sisa: n(d.amount) - n(d.paid_amount), status: label(DEBT_STATUS, d.status),
  }))
  const cats = groupSum(period, (r) => r.category as string, { masuk: (r) => (r.direction === 'in' ? n(r.amount) : 0), keluar: (r) => (r.direction === 'out' ? n(r.amount) : 0) })
    .sort((a, b) => b.masuk + b.keluar - (a.masuk + a.keluar))

  return [
    {
      title: 'Ringkasan kas',
      note: 'Saldo akhir = saldo awal + kas masuk − kas keluar, dihitung dari buku kas. Pembatalan tercatat sebagai transaksi pembalik.',
      stats: [{ label: 'Saldo awal periode', value: tot.awal, type: 'money' }, { label: 'Kas masuk', value: tot.masuk, type: 'money' }, { label: 'Kas keluar', value: tot.keluar, type: 'money' }, { label: 'Saldo akhir', value: tot.akhir, type: 'money' }],
      columns: [{ key: 'akun', label: 'Akun' }, { key: 'awal', label: 'Saldo awal', type: 'money' }, { key: 'masuk', label: 'Masuk', type: 'money' }, { key: 'keluar', label: 'Keluar', type: 'money' }, { key: 'akhir', label: 'Saldo akhir', type: 'money' }],
      rows: perAcc, totals: { akun: 'Total', ...tot },
    },
    {
      title: 'Rekap per kategori', columns: [{ key: 'key', label: 'Kategori' }, { key: 'masuk', label: 'Masuk', type: 'money' }, { key: 'keluar', label: 'Keluar', type: 'money' }],
      rows: cats, totals: { key: 'Total', masuk: tot.masuk, keluar: tot.keluar }, empty: 'Tidak ada transaksi kas pada periode ini.',
    },
    {
      title: 'Keuntungan per kegiatan',
      note: 'Kegiatan = invoice dengan tanggal kunjungan dalam periode. Keuntungan adalah angka laporan, tidak diposting sebagai kas.',
      columns: [{ key: 'no', label: 'Invoice' }, { key: 'tanggal', label: 'Kunjungan', type: 'date' }, { key: 'konsumen', label: 'Konsumen' }, { key: 'pendapatan', label: 'Pendapatan', type: 'money' }, { key: 'biaya', label: 'Biaya', type: 'money' }, { key: 'untung', label: 'Keuntungan', type: 'money' }, { key: 'status', label: 'Pembayaran' }],
      rows: profitRows, totals: { no: 'Total', pendapatan: sumBy(profitRows, (r) => r.pendapatan), biaya: sumBy(profitRows, (r) => r.biaya), untung: sumBy(profitRows, (r) => r.untung) },
      empty: 'Tidak ada kegiatan pada periode ini.',
    },
    {
      title: 'Buku kas (arus kas)',
      columns: [{ key: 'tanggal', label: 'Tanggal', type: 'date' }, { key: 'akun', label: 'Akun' }, { key: 'kategori', label: 'Kategori' }, { key: 'keterangan', label: 'Keterangan' }, { key: 'masuk', label: 'Masuk', type: 'money' }, { key: 'keluar', label: 'Keluar', type: 'money' }],
      rows: period.map((r) => ({ tanggal: r.tx_date as string, akun: accName.get(r.account_id as string) ?? '—', kategori: r.category as string, keterangan: r.description as string, masuk: r.direction === 'in' ? n(r.amount) : null, keluar: r.direction === 'out' ? n(r.amount) : null })),
      totals: { tanggal: 'Total', masuk: tot.masuk, keluar: tot.keluar }, empty: 'Tidak ada transaksi kas pada periode ini.',
    },
    {
      title: 'Hutang & piutang belum lunas', note: 'Posisi saat laporan dibuat (tidak dibatasi periode).',
      stats: [{ label: 'Sisa hutang', value: sumBy(debtRows.filter((d) => d.jenis === 'Hutang'), (d) => d.sisa), type: 'money' }, { label: 'Sisa piutang', value: sumBy(debtRows.filter((d) => d.jenis === 'Piutang'), (d) => d.sisa), type: 'money' }],
      columns: [{ key: 'jenis', label: 'Jenis' }, { key: 'pihak', label: 'Pihak' }, { key: 'tanggal', label: 'Tanggal', type: 'date' }, { key: 'jatuh_tempo', label: 'Jatuh tempo', type: 'date' }, { key: 'nominal', label: 'Nominal', type: 'money' }, { key: 'dibayar', label: 'Dibayar', type: 'money' }, { key: 'sisa', label: 'Sisa', type: 'money' }],
      rows: debtRows, empty: 'Tidak ada hutang atau piutang terbuka.',
    },
  ]
}

// ============================================================== Penjualan
async function penjualan({ supabase, from, to }: Ctx): Promise<Section[]> {
  const inv = await all<Row>(() => supabase.from('invoices').select('id,number,issue_date,visit_date,addressed_to,institution,city,participants,total,paid_amount,status').gte('issue_date', from).lte('issue_date', to).order('issue_date').order('number'))
  const live = inv.filter((i) => i.status !== 'cancelled')
  const ids = live.map((i) => i.id as string)
  const items = ids.length ? await all<Row>(() => supabase.from('invoice_items').select('invoice_id,kind,description,qty,amount').in('invoice_id', ids)) : []
  const byStatus = (['unpaid', 'partial', 'paid', 'cancelled'] as const).map((s) => { const rows = inv.filter((i) => i.status === s); return { status: label(INVOICE_STATUS, s), jumlah: rows.length, nilai: sumBy(rows, (r) => n(r.total)) } })
  const cities = groupSum(live, (i) => ((i.city as string) || '').trim() || 'Tidak diisi', { invoice: () => 1, peserta: (i) => n(i.participants), nilai: (i) => n(i.total) }).sort((a, b) => b.nilai - a.nilai)
  const best = groupSum(items.filter((i) => i.kind !== 'custom'), (i) => `${i.description}|${i.kind === 'package' ? 'Paket' : 'Produk'}`, { qty: (i) => n(i.qty), nilai: (i) => n(i.amount) })
    .map((r) => ({ item: r.key.split('|')[0], jenis: r.key.split('|')[1], qty: r.qty, nilai: r.nilai })).sort((a, b) => b.nilai - a.nilai)
  const top = groupSum(live, (i) => (i.institution as string) || (i.addressed_to as string), { invoice: () => 1, nilai: (i) => n(i.total) }).sort((a, b) => b.nilai - a.nilai).slice(0, 15)
  const total = sumBy(live, (i) => n(i.total)); const paid = sumBy(live, (i) => n(i.paid_amount))
  return [
    {
      title: 'Ringkasan penjualan', note: 'Berdasarkan tanggal invoice. Invoice dibatalkan tidak dihitung dalam nilai.',
      stats: [{ label: 'Invoice', value: live.length, type: 'number' }, { label: 'Nilai penjualan', value: total, type: 'money' }, { label: 'Sudah dibayar', value: paid, type: 'money' }, { label: 'Sisa tagihan', value: total - paid, type: 'money' }, { label: 'Peserta', value: sumBy(live, (i) => n(i.participants)), type: 'number' }],
      columns: [{ key: 'status', label: 'Status' }, { key: 'jumlah', label: 'Jumlah', type: 'number' }, { key: 'nilai', label: 'Nilai', type: 'money' }], rows: byStatus,
    },
    {
      title: 'Daftar invoice',
      columns: [{ key: 'no', label: 'Invoice' }, { key: 'tanggal', label: 'Tanggal', type: 'date' }, { key: 'kunjungan', label: 'Kunjungan', type: 'date' }, { key: 'konsumen', label: 'Konsumen' }, { key: 'kota', label: 'Kota' }, { key: 'peserta', label: 'Peserta', type: 'number' }, { key: 'total', label: 'Total', type: 'money' }, { key: 'dibayar', label: 'Dibayar', type: 'money' }, { key: 'status', label: 'Status' }],
      rows: inv.map((i) => ({ no: i.number as string, tanggal: i.issue_date as string, kunjungan: i.visit_date as string, konsumen: [i.institution, i.addressed_to].filter(Boolean).join(' · '), kota: (i.city as string) ?? null, peserta: (i.participants as number) ?? null, total: n(i.total), dibayar: n(i.paid_amount), status: label(INVOICE_STATUS, i.status) })),
      totals: { no: 'Total (tanpa batal)', peserta: sumBy(live, (i) => n(i.participants)), total, dibayar: paid }, empty: 'Tidak ada invoice pada periode ini.',
    },
    { title: 'Konsumen per kota', columns: [{ key: 'key', label: 'Kota' }, { key: 'invoice', label: 'Invoice', type: 'number' }, { key: 'peserta', label: 'Peserta', type: 'number' }, { key: 'nilai', label: 'Nilai', type: 'money' }], rows: cities, empty: 'Belum ada data.' },
    { title: 'Paket & produk terlaris', note: 'Rincian yang dipilih dari katalog paket/produk; rincian ketik bebas tidak dihitung.', columns: [{ key: 'item', label: 'Item' }, { key: 'jenis', label: 'Jenis' }, { key: 'qty', label: 'Qty', type: 'number' }, { key: 'nilai', label: 'Nilai', type: 'money' }], rows: best, empty: 'Belum ada paket/produk terjual.' },
    { title: 'Konsumen teratas', columns: [{ key: 'key', label: 'Konsumen' }, { key: 'invoice', label: 'Invoice', type: 'number' }, { key: 'nilai', label: 'Nilai', type: 'money' }], rows: top, empty: 'Belum ada data.' },
  ]
}

// ============================================================== Kunjungan
async function kunjungan({ supabase, from, to, tsFrom, tsTo, perms }: Ctx): Promise<Section[]> {
  const [guests, inv, regs] = await Promise.all([
    can(perms, 'guestbook', 'read') ? all<Row>(() => supabase.from('guestbook_entries').select('visit_date,name,institution,city,visitors,purpose').gte('visit_date', from).lte('visit_date', to).order('visit_date')) : Promise.resolve(null),
    can(perms, 'sales', 'read') ? all<Row>(() => supabase.from('invoices').select('number,visit_date,addressed_to,institution,city,participants,status').gte('visit_date', from).lte('visit_date', to).neq('status', 'cancelled').order('visit_date')) : Promise.resolve(null),
    can(perms, 'events', 'read') ? all<Row>(() => supabase.from('event_registrations').select('participants,origin,state,events!inner(title,starts_at)').neq('state', 'dibatalkan').gte('events.starts_at', tsFrom).lte('events.starts_at', tsTo)) : Promise.resolve(null),
  ])
  const g = guests ?? []; const iv = inv ?? []; const rg = regs ?? []
  const month = (d: string | null) => (d ? d.slice(0, 7) : '—')
  const months = new Map<string, { buku_tamu: number; invoice: number; pendaftar: number }>()
  const bump = (m: string, k: 'buku_tamu' | 'invoice' | 'pendaftar', v: number) => { const x = months.get(m) ?? { buku_tamu: 0, invoice: 0, pendaftar: 0 }; x[k] += v; months.set(m, x) }
  for (const r of g) bump(month(r.visit_date as string), 'buku_tamu', n(r.visitors))
  for (const r of iv) bump(month(r.visit_date as string), 'invoice', n(r.participants))
  for (const r of rg) bump(month(day(one(r.events)?.starts_at)), 'pendaftar', n(r.participants))
  const fmtMonth = (m: string) => (m === '—' ? m : new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${m}-01T00:00:00Z`)))
  const monthRows = [...months.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([m, v]) => ({ bulan: fmtMonth(m), ...v, total: v.buku_tamu + v.invoice + v.pendaftar }))
  const origin = groupSum([
    ...g.map((r) => ({ kota: (r.city as string) || '', orang: n(r.visitors) })),
    ...iv.map((r) => ({ kota: (r.city as string) || '', orang: n(r.participants) })),
    ...rg.map((r) => ({ kota: (r.origin as string) || '', orang: n(r.participants) })),
  ], (r) => r.kota.trim() || 'Tidak diisi', { rombongan: () => 1, orang: (r) => r.orang }).sort((a, b) => b.orang - a.orang)
  const tG = sumBy(g, (r) => n(r.visitors)); const tI = sumBy(iv, (r) => n(r.participants)); const tR = sumBy(rg, (r) => n(r.participants))
  const missing = [!guests && 'Buku Tamu', !inv && 'invoice', !regs && 'pendaftar agenda'].filter(Boolean)
  const sections: Section[] = [
    {
      title: 'Ringkasan kunjungan',
      note: `Sumber: buku tamu, peserta invoice (tanggal kunjungan), dan pendaftar agenda kegiatan. Satu rombongan bisa tercatat di lebih dari satu sumber.${missing.length ? ` Tidak termasuk (tanpa izin): ${missing.join(', ')}.` : ''}`,
      stats: [{ label: 'Pengunjung buku tamu', value: tG, type: 'number' }, { label: 'Peserta invoice', value: tI, type: 'number' }, { label: 'Pendaftar agenda', value: tR, type: 'number' }, { label: 'Total tercatat', value: tG + tI + tR, type: 'number' }],
      columns: [{ key: 'bulan', label: 'Bulan' }, { key: 'buku_tamu', label: 'Buku tamu', type: 'number' }, { key: 'invoice', label: 'Invoice', type: 'number' }, { key: 'pendaftar', label: 'Pendaftar agenda', type: 'number' }, { key: 'total', label: 'Total', type: 'number' }],
      rows: monthRows, totals: { bulan: 'Total', buku_tamu: tG, invoice: tI, pendaftar: tR, total: tG + tI + tR }, empty: 'Belum ada kunjungan pada periode ini.',
    },
    { title: 'Asal pengunjung', columns: [{ key: 'key', label: 'Kota / asal' }, { key: 'rombongan', label: 'Catatan', type: 'number' }, { key: 'orang', label: 'Orang', type: 'number' }], rows: origin, empty: 'Belum ada data.' },
  ]
  if (guests) sections.push({ title: 'Buku tamu', columns: [{ key: 'tanggal', label: 'Tanggal', type: 'date' }, { key: 'nama', label: 'Tamu' }, { key: 'instansi', label: 'Instansi' }, { key: 'kota', label: 'Kota' }, { key: 'orang', label: 'Orang', type: 'number' }, { key: 'keperluan', label: 'Keperluan' }],
    rows: g.map((r) => ({ tanggal: r.visit_date as string, nama: r.name as string, instansi: (r.institution as string) ?? null, kota: (r.city as string) ?? null, orang: n(r.visitors), keperluan: (r.purpose as string) ?? null })), totals: { tanggal: 'Total', orang: tG }, empty: 'Tidak ada catatan buku tamu.' })
  if (inv) sections.push({ title: 'Kunjungan dari invoice', columns: [{ key: 'tanggal', label: 'Kunjungan', type: 'date' }, { key: 'no', label: 'Invoice' }, { key: 'rombongan', label: 'Rombongan' }, { key: 'kota', label: 'Kota' }, { key: 'peserta', label: 'Peserta', type: 'number' }, { key: 'status', label: 'Pembayaran' }],
    rows: iv.map((r) => ({ tanggal: r.visit_date as string, no: r.number as string, rombongan: [r.institution, r.addressed_to].filter(Boolean).join(' · '), kota: (r.city as string) ?? null, peserta: (r.participants as number) ?? null, status: label(INVOICE_STATUS, r.status) })), totals: { tanggal: 'Total', peserta: tI }, empty: 'Tidak ada kunjungan dari invoice.' })
  if (regs) {
    const ev = groupSum(rg, (r) => { const e = one(r.events); return `${e?.title}|${day(e?.starts_at)}` }, { pendaftar: () => 1, peserta: (r) => n(r.participants) })
      .map((r) => ({ kegiatan: r.key.split('|')[0], tanggal: r.key.split('|')[1], pendaftar: r.pendaftar, peserta: r.peserta }))
    sections.push({ title: 'Pendaftar agenda kegiatan', columns: [{ key: 'kegiatan', label: 'Kegiatan' }, { key: 'tanggal', label: 'Tanggal', type: 'date' }, { key: 'pendaftar', label: 'Pendaftar', type: 'number' }, { key: 'peserta', label: 'Peserta', type: 'number' }], rows: ev, totals: { kegiatan: 'Total', pendaftar: rg.length, peserta: tR }, empty: 'Tidak ada pendaftar.' })
  }
  return sections
}

// ============================================================== Aset
async function aset({ supabase, tsFrom, tsTo, perms }: Ctx): Promise<Section[]> {
  const [assets, cats, purchases] = await Promise.all([
    all<Row>(() => supabase.from('assets').select('number,name,category_id,year,acquisition_cost,condition,location,status').order('number')),
    supabase.from('asset_categories').select('id,code,name'),
    can(perms, 'purchases', 'read') ? all<Row>(() => supabase.from('purchase_requests').select('number,created_at,item_name,qty,est_price,paid_amount,status').gte('created_at', tsFrom).lte('created_at', tsTo).order('created_at')) : Promise.resolve(null),
  ])
  const catName = new Map(((cats.data ?? []) as Row[]).map((c) => [c.id as string, `${c.code} — ${c.name}`]))
  const active = assets.filter((a) => a.status === 'aktif')
  const by = (f: (a: Row) => string) => groupSum(active, f, { jumlah: () => 1, nilai: (a) => n(a.acquisition_cost) }).sort((a, b) => b.nilai - a.nilai)
  const total = sumBy(active, (a) => n(a.acquisition_cost))
  const sections: Section[] = [
    {
      title: 'Ringkasan aset', note: 'Posisi saat laporan dibuat.',
      stats: [{ label: 'Aset aktif', value: active.length, type: 'number' }, { label: 'Nilai perolehan', value: total, type: 'money' }, { label: 'Rusak / hilang', value: active.filter((a) => a.condition !== 'baik').length, type: 'number' }, { label: 'Dihapuskan', value: assets.length - active.length, type: 'number' }],
      columns: [{ key: 'key', label: 'Kategori' }, { key: 'jumlah', label: 'Jumlah', type: 'number' }, { key: 'nilai', label: 'Nilai perolehan', type: 'money' }], rows: by((a) => catName.get(a.category_id as string) ?? '—'),
      totals: { key: 'Total', jumlah: active.length, nilai: total }, empty: 'Belum ada aset.',
    },
    { title: 'Per kondisi', columns: [{ key: 'key', label: 'Kondisi' }, { key: 'jumlah', label: 'Jumlah', type: 'number' }, { key: 'nilai', label: 'Nilai', type: 'money' }], rows: by((a) => label(ASSET_CONDITIONS, a.condition)), empty: 'Belum ada aset.' },
    { title: 'Per lokasi', columns: [{ key: 'key', label: 'Lokasi' }, { key: 'jumlah', label: 'Jumlah', type: 'number' }, { key: 'nilai', label: 'Nilai', type: 'money' }], rows: by((a) => ((a.location as string) || '').trim() || 'Tidak diisi'), empty: 'Belum ada aset.' },
    {
      title: 'Daftar aset',
      columns: [{ key: 'kode', label: 'Kode' }, { key: 'nama', label: 'Aset' }, { key: 'kategori', label: 'Kategori' }, { key: 'tahun', label: 'Tahun', type: 'number' }, { key: 'nilai', label: 'Harga perolehan', type: 'money' }, { key: 'kondisi', label: 'Kondisi' }, { key: 'lokasi', label: 'Lokasi' }, { key: 'status', label: 'Status' }],
      rows: assets.map((a) => ({ kode: a.number as string, nama: a.name as string, kategori: catName.get(a.category_id as string) ?? '—', tahun: (a.year as number) ?? null, nilai: n(a.acquisition_cost), kondisi: label(ASSET_CONDITIONS, a.condition), lokasi: (a.location as string) ?? null, status: a.status === 'aktif' ? 'Aktif' : 'Dihapuskan' })),
      empty: 'Belum ada aset.',
    },
  ]
  if (purchases) sections.push({
    title: 'Pengajuan pembelian (periode)',
    columns: [{ key: 'no', label: 'No.' }, { key: 'tanggal', label: 'Diajukan', type: 'date' }, { key: 'barang', label: 'Barang' }, { key: 'qty', label: 'Qty', type: 'number' }, { key: 'perkiraan', label: 'Perkiraan', type: 'money' }, { key: 'dibayar', label: 'Dibayar', type: 'money' }, { key: 'status', label: 'Status' }],
    rows: purchases.map((p) => ({ no: p.number as string, tanggal: day(p.created_at), barang: p.item_name as string, qty: n(p.qty), perkiraan: n(p.est_price), dibayar: p.paid_amount == null ? null : n(p.paid_amount), status: label(PURCHASE_STATUS, p.status) })),
    totals: { no: 'Total', perkiraan: sumBy(purchases, (p) => n(p.est_price)), dibayar: sumBy(purchases, (p) => n(p.paid_amount)) }, empty: 'Tidak ada pengajuan pada periode ini.',
  })
  return sections
}

// ============================================================== Sekretariat
async function sekretariat({ supabase, from, to, tsFrom, tsTo, perms }: Ctx): Promise<Section[]> {
  const ok = (m: string) => can(perms, m, 'read')
  const [inc, out, disp, ag, mt, mem, arc] = await Promise.all([
    all<Row>(() => supabase.from('incoming_letters').select('number,received_date,letter_number,sender,subject,nature,status').is('deleted_at', null).gte('received_date', from).lte('received_date', to).order('received_date')),
    ok('outgoing_letters') ? all<Row>(() => supabase.from('outgoing_letters').select('number,letter_date,created_at,recipient,subject,status').gte('created_at', tsFrom).lte('created_at', tsTo).order('created_at')) : Promise.resolve(null),
    all<Row>(() => supabase.from('dispositions').select('instruction,assignee_name,assignee_id,due_date,status,created_at,incoming_letters(number,subject)').neq('status', 'selesai').order('due_date', { nullsFirst: false })),
    ok('agendas') ? all<Row>(() => supabase.from('agendas').select('title,kind,starts_at,location,status').gte('starts_at', tsFrom).lte('starts_at', tsTo).order('starts_at')) : Promise.resolve(null),
    ok('meetings') ? all<Row>(() => supabase.from('meetings').select('title,held_at,location,chair,attendees,actions').gte('held_at', tsFrom).lte('held_at', tsTo).order('held_at')) : Promise.resolve(null),
    ok('members') ? all<Row>(() => supabase.from('members').select('full_name,position,phone,joined_at').eq('status', 'aktif').order('sort_order').order('full_name')) : Promise.resolve(null),
    ok('archives') ? all<Row>(() => supabase.from('document_archives').select('doc_number,title,category,issued_date,valid_until').is('deleted_at', null).order('category').order('issued_date', { ascending: false })) : Promise.resolve(null),
  ])
  const { data: dir } = await supabase.rpc('staff_directory')
  const who = new Map(((dir ?? []) as Row[]).map((s) => [s.id as string, s.full_name as string]))
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())
  const in30 = new Date(Date.parse(`${today}T00:00:00Z`) + 30 * 86_400_000).toISOString().slice(0, 10)
  const arr = (v: unknown) => (Array.isArray(v) ? v as Row[] : [])
  const s: Section[] = [{
    title: 'Ringkasan sekretariat',
    stats: [
      { label: 'Surat masuk', value: inc.length, type: 'number' },
      ...(out ? [{ label: 'Surat keluar', value: out.filter((o) => o.status !== 'dibatalkan').length, type: 'number' as const }] : []),
      { label: 'Disposisi tertunda', value: disp.length, type: 'number' },
      ...(ag ? [{ label: 'Agenda', value: ag.length, type: 'number' as const }] : []),
      ...(mt ? [{ label: 'Rapat (notulen)', value: mt.length, type: 'number' as const }] : []),
      ...(mem ? [{ label: 'Pengurus aktif', value: mem.length, type: 'number' as const }] : []),
      ...(arc ? [{ label: 'Arsip habis ≤ 30 hari', value: arc.filter((a) => a.valid_until && (a.valid_until as string) <= in30).length, type: 'number' as const }] : []),
    ],
  }, {
    title: 'Surat masuk',
    columns: [{ key: 'no', label: 'No. agenda' }, { key: 'tanggal', label: 'Diterima', type: 'date' }, { key: 'nomor', label: 'Nomor surat' }, { key: 'asal', label: 'Asal' }, { key: 'perihal', label: 'Perihal' }, { key: 'sifat', label: 'Sifat' }, { key: 'status', label: 'Status' }],
    rows: inc.map((l) => ({ no: l.number as string, tanggal: l.received_date as string, nomor: (l.letter_number as string) ?? null, asal: l.sender as string, perihal: l.subject as string, sifat: label(LETTER_NATURE, l.nature), status: label(INCOMING_STATUS, l.status) })),
    empty: 'Tidak ada surat masuk pada periode ini.',
  }]
  if (out) s.push({ title: 'Surat keluar', columns: [{ key: 'no', label: 'Nomor' }, { key: 'tanggal', label: 'Tanggal', type: 'date' }, { key: 'tujuan', label: 'Tujuan' }, { key: 'perihal', label: 'Perihal' }, { key: 'status', label: 'Status' }],
    rows: out.map((o) => ({ no: (o.number as string) ?? '(belum bernomor)', tanggal: (o.letter_date as string) ?? day(o.created_at), tujuan: o.recipient as string, perihal: o.subject as string, status: label(OUTGOING_STATUS, o.status) })), empty: 'Tidak ada surat keluar pada periode ini.' })
  s.push({ title: 'Disposisi tertunda', note: 'Semua disposisi yang belum selesai (tidak dibatasi periode).',
    columns: [{ key: 'surat', label: 'Surat' }, { key: 'instruksi', label: 'Instruksi' }, { key: 'penerima', label: 'Penerima' }, { key: 'tenggat', label: 'Tenggat', type: 'date' }, { key: 'status', label: 'Status' }],
    rows: disp.map((d) => { const l = one(d.incoming_letters); return { surat: l ? `${l.number} — ${l.subject}` : '—', instruksi: d.instruction as string, penerima: d.assignee_id ? who.get(d.assignee_id as string) ?? '—' : (d.assignee_name as string), tenggat: (d.due_date as string) ?? null, status: label(DISPOSITION_STATUS, d.status) } }),
    empty: 'Tidak ada disposisi tertunda.' })
  if (ag) s.push({ title: 'Agenda organisasi', columns: [{ key: 'tanggal', label: 'Tanggal', type: 'date' }, { key: 'judul', label: 'Agenda' }, { key: 'jenis', label: 'Jenis' }, { key: 'tempat', label: 'Tempat' }, { key: 'status', label: 'Status' }],
    rows: ag.map((a) => ({ tanggal: day(a.starts_at), judul: a.title as string, jenis: label(AGENDA_KINDS, a.kind), tempat: (a.location as string) ?? null, status: label(AGENDA_STATUS, a.status) })), empty: 'Tidak ada agenda pada periode ini.' })
  if (mt) s.push({ title: 'Rapat & notulen', columns: [{ key: 'tanggal', label: 'Tanggal', type: 'date' }, { key: 'rapat', label: 'Rapat' }, { key: 'tempat', label: 'Tempat' }, { key: 'pimpinan', label: 'Pimpinan rapat' }, { key: 'hadir', label: 'Hadir', type: 'number' }, { key: 'terbuka', label: 'Tindak lanjut terbuka', type: 'number' }],
    rows: mt.map((m) => ({ tanggal: day(m.held_at), rapat: m.title as string, tempat: (m.location as string) ?? null, pimpinan: (m.chair as string) ?? null, hadir: arr(m.attendees).filter((a) => a.present).length, terbuka: arr(m.actions).filter((a) => !a.done).length })), empty: 'Tidak ada rapat pada periode ini.' })
  if (mem) s.push({ title: 'Pengurus aktif', columns: [{ key: 'nama', label: 'Nama' }, { key: 'jabatan', label: 'Jabatan' }, { key: 'hp', label: 'Nomor HP' }, { key: 'sejak', label: 'Sejak', type: 'date' }],
    rows: mem.map((m) => ({ nama: m.full_name as string, jabatan: m.position as string, hp: (m.phone as string) ?? null, sejak: (m.joined_at as string) ?? null })), empty: 'Belum ada data pengurus.' })
  if (arc) s.push({ title: 'Arsip dokumen', note: 'Seluruh arsip yang dapat Anda akses.', columns: [{ key: 'judul', label: 'Dokumen' }, { key: 'nomor', label: 'Nomor' }, { key: 'kategori', label: 'Kategori' }, { key: 'terbit', label: 'Terbit', type: 'date' }, { key: 'berlaku', label: 'Berlaku sampai', type: 'date' }],
    rows: arc.map((a) => ({ judul: a.title as string, nomor: (a.doc_number as string) ?? null, kategori: label(ARCHIVE_CATEGORIES as unknown as Record<string, string>, a.category), terbit: (a.issued_date as string) ?? null, berlaku: (a.valid_until as string) ?? null })), empty: 'Belum ada arsip.' })
  return s
}

/** Nilai sel untuk tampilan/teks */
export type { Cell }
