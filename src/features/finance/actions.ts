'use server'

import { revalidatePath } from 'next/cache'
import type { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { AuthError, assertPermission, getCurrentUser } from '@/lib/auth/session'
import type { PermissionAction } from '@/lib/permissions'
import {
  accountSchema, agendaSchema, cashSchema, consumerSchema, debtPaymentSchema, debtSchema, expenseSchema, invoiceSchema, paymentSchema, reasonSchema,
} from './schema'

export type Res<T = undefined> = { ok: true; data?: T } | { ok: false; error: string }

/** Pesan dari fungsi database (sudah berbahasa Indonesia & aman ditampilkan) untuk kode yang kita bangkitkan sendiri. */
function dbError(e: { code?: string; message?: string } | null): string {
  if (!e) return 'Terjadi kesalahan.'
  if (e.code === '42501') return e.message?.startsWith('permission denied') ? 'Anda tidak memiliki izin untuk tindakan ini.' : e.message || 'Tidak berizin.'
  if (e.code === '22023' || e.code === 'P0002') return e.message || 'Data tidak valid.'
  if (e.code === '23514' || e.code === '22P02' || e.code === '22007' || e.code === '22008') return 'Data tidak valid. Periksa kembali isian.'
  console.error('[finance]', e.code, e.message)
  return 'Gagal menyimpan. Coba lagi.'
}
function firstIssue(err: z.ZodError) { return err.issues[0]?.message ?? 'Data tidak valid.' }
function done(paths: string[]) { for (const p of paths) revalidatePath(p) }

async function run<T>(perm: [string, PermissionAction], fn: () => Promise<Res<T>>): Promise<Res<T>> {
  try { await assertPermission(...perm); return await fn() } catch (e) {
    if (e instanceof AuthError) return { ok: false, error: e.message }
    console.error('[finance]', e)
    return { ok: false, error: 'Terjadi kesalahan.' }
  }
}

const FIN = ['/admin/sales', '/admin/payments', '/admin/cash', '/admin/expenses', '/admin/agendas', '/admin/consumers', '/admin/dashboard']

// ---------------------------------------------------------------- invoice
export async function saveInvoice(input: unknown): Promise<Res<string>> {
  const p = invoiceSchema.safeParse(input)
  if (!p.success) return { ok: false, error: firstIssue(p.error) }
  return run(['sales', p.data.id ? 'update' : 'create'], async () => {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('save_invoice', { p: p.data })
    if (error) return { ok: false, error: dbError(error) }
    done([...FIN, `/admin/sales/${data}`])
    return { ok: true, data: data as string }
  })
}

export async function cancelInvoice(id: string, reason: string): Promise<Res> {
  const r = reasonSchema.safeParse(reason)
  if (!r.success) return { ok: false, error: firstIssue(r.error) }
  return run(['sales', 'cancel'], async () => {
    const supabase = await createClient()
    const { error } = await supabase.rpc('cancel_invoice', { p_id: id, p_reason: r.data })
    if (error) return { ok: false, error: dbError(error) }
    done([...FIN, `/admin/sales/${id}`])
    return { ok: true }
  })
}

// ---------------------------------------------------------------- pembayaran
export async function confirmPayment(input: unknown): Promise<Res<string>> {
  const p = paymentSchema.safeParse(input)
  if (!p.success) return { ok: false, error: firstIssue(p.error) }
  return run(['payments', 'create'], async () => {
    const d = p.data
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('confirm_payment', {
      p_request: d.request_id, p_invoice: d.invoice_id, p_amount: d.amount, p_date: d.paid_at, p_method: d.method,
      p_account: d.account_id, p_proof: d.proof_path || null, p_note: d.note || null,
    })
    if (error) return { ok: false, error: dbError(error) }
    done([...FIN, `/admin/sales/${d.invoice_id}`])
    return { ok: true, data: data as string }
  })
}

export async function cancelPayment(id: string, reason: string, invoiceId?: string): Promise<Res> {
  const r = reasonSchema.safeParse(reason)
  if (!r.success) return { ok: false, error: firstIssue(r.error) }
  return run(['payments', 'cancel'], async () => {
    const supabase = await createClient()
    const { error } = await supabase.rpc('cancel_payment', { p_id: id, p_reason: r.data })
    if (error) return { ok: false, error: dbError(error) }
    done([...FIN, ...(invoiceId ? [`/admin/sales/${invoiceId}`] : [])])
    return { ok: true }
  })
}

// ---------------------------------------------------------------- kas
export async function addCashTransaction(input: unknown): Promise<Res> {
  const p = cashSchema.safeParse(input)
  if (!p.success) return { ok: false, error: firstIssue(p.error) }
  return run(['cash', 'create'], async () => {
    const d = p.data
    const supabase = await createClient()
    const { error } = await supabase.rpc('add_cash_transaction', {
      p_request: d.request_id, p_account: d.account_id, p_date: d.tx_date, p_direction: d.direction, p_amount: d.amount, p_category: d.category, p_description: d.description,
    })
    if (error) return { ok: false, error: dbError(error) }
    done(FIN)
    return { ok: true }
  })
}

export async function reverseCashTransaction(id: string, reason: string): Promise<Res> {
  const r = reasonSchema.safeParse(reason)
  if (!r.success) return { ok: false, error: firstIssue(r.error) }
  return run(['cash', 'cancel'], async () => {
    const supabase = await createClient()
    const { error } = await supabase.rpc('reverse_cash_transaction', { p_id: id, p_reason: r.data })
    if (error) return { ok: false, error: dbError(error) }
    done(FIN)
    return { ok: true }
  })
}

export async function saveCashAccount(input: unknown): Promise<Res> {
  const p = accountSchema.safeParse(input)
  if (!p.success) return { ok: false, error: firstIssue(p.error) }
  return run(['cash', 'create'], async () => {
    const supabase = await createClient()
    const { error } = await supabase.rpc('save_cash_account', { p: p.data })
    if (error) return { ok: false, error: error.code === '23505' ? 'Nama akun sudah dipakai.' : dbError(error) }
    done(FIN)
    return { ok: true }
  })
}

// ---------------------------------------------------------------- pengeluaran
export async function createExpense(input: unknown): Promise<Res> {
  const p = expenseSchema.safeParse(input)
  if (!p.success) return { ok: false, error: firstIssue(p.error) }
  return run(['expenses', 'create'], async () => {
    const supabase = await createClient()
    const { error } = await supabase.rpc('create_expense', { p: p.data })
    if (error) return { ok: false, error: dbError(error) }
    done([...FIN, ...(p.data.invoice_id ? [`/admin/sales/${p.data.invoice_id}`] : [])])
    return { ok: true }
  })
}

export async function cancelExpense(id: string, reason: string): Promise<Res> {
  const r = reasonSchema.safeParse(reason)
  if (!r.success) return { ok: false, error: firstIssue(r.error) }
  return run(['expenses', 'cancel'], async () => {
    const supabase = await createClient()
    const { error } = await supabase.rpc('cancel_expense', { p_id: id, p_reason: r.data })
    if (error) return { ok: false, error: dbError(error) }
    done(FIN)
    return { ok: true }
  })
}

// ---------------------------------------------------------------- hutang-piutang
export async function saveDebt(input: unknown): Promise<Res> {
  const p = debtSchema.safeParse(input)
  if (!p.success) return { ok: false, error: firstIssue(p.error) }
  return run(['debts', p.data.id ? 'update' : 'create'], async () => {
    const supabase = await createClient()
    const { error } = await supabase.rpc('save_debt', { p: p.data })
    if (error) return { ok: false, error: dbError(error) }
    done(['/admin/debts', '/admin/dashboard'])
    return { ok: true }
  })
}

export async function payDebt(input: unknown): Promise<Res> {
  const p = debtPaymentSchema.safeParse(input)
  if (!p.success) return { ok: false, error: firstIssue(p.error) }
  return run(['debts', 'update'], async () => {
    const d = p.data
    const supabase = await createClient()
    const { error } = await supabase.rpc('pay_debt', { p_request: d.request_id, p_debt: d.debt_id, p_amount: d.amount, p_date: d.paid_at, p_account: d.account_id, p_note: d.note || null })
    if (error) return { ok: false, error: dbError(error) }
    done(['/admin/debts', '/admin/cash', '/admin/dashboard'])
    return { ok: true }
  })
}

export async function cancelDebtPayment(id: string, reason: string): Promise<Res> {
  const r = reasonSchema.safeParse(reason)
  if (!r.success) return { ok: false, error: firstIssue(r.error) }
  return run(['debts', 'cancel'], async () => {
    const supabase = await createClient()
    const { error } = await supabase.rpc('cancel_debt_payment', { p_id: id, p_reason: r.data })
    if (error) return { ok: false, error: dbError(error) }
    done(['/admin/debts', '/admin/cash', '/admin/dashboard'])
    return { ok: true }
  })
}

export async function cancelDebt(id: string, reason: string): Promise<Res> {
  const r = reasonSchema.safeParse(reason)
  if (!r.success) return { ok: false, error: firstIssue(r.error) }
  return run(['debts', 'cancel'], async () => {
    const supabase = await createClient()
    const { error } = await supabase.rpc('cancel_debt', { p_id: id, p_reason: r.data })
    if (error) return { ok: false, error: dbError(error) }
    done(['/admin/debts', '/admin/dashboard'])
    return { ok: true }
  })
}

// ---------------------------------------------------------------- konsumen & agenda (tulis langsung, dijaga RLS)
export async function saveConsumer(input: unknown): Promise<Res> {
  const p = consumerSchema.safeParse(input)
  if (!p.success) return { ok: false, error: firstIssue(p.error) }
  return run(['consumers', 'update'], async () => {
    const { id, ...rest } = p.data
    const supabase = await createClient()
    const patch = Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, v === '' ? null : v]))
    const { error } = await supabase.from('consumers').update(patch).eq('id', id)
    if (error) return { ok: false, error: error.code === '23505' ? 'Nomor HP sudah dipakai konsumen lain.' : dbError(error) }
    done(['/admin/consumers'])
    return { ok: true }
  })
}

/** datetime-local (WIB) → ISO dengan zona +07:00 */
const wib = (v?: string) => (v ? (v.length === 16 ? `${v}:00+07:00` : v) : null)

export async function saveAgenda(input: unknown): Promise<Res> {
  const p = agendaSchema.safeParse(input)
  if (!p.success) return { ok: false, error: firstIssue(p.error) }
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: 'Sesi berakhir. Silakan masuk kembali.' }
  return run(['agendas', p.data.id ? 'update' : 'create'], async () => {
    const { id, ...d } = p.data
    const row = {
      title: d.title, kind: d.kind, starts_at: wib(d.starts_at), ends_at: wib(d.ends_at) ?? null, location: d.location || null,
      description: d.description || null, participants: d.participants === '' || d.participants === undefined ? null : d.participants, status: d.status, reminder_days: [...new Set(d.reminder_days)],
    }
    const supabase = await createClient()
    const { error } = id ? await supabase.from('agendas').update(row).eq('id', id) : await supabase.from('agendas').insert(row)
    if (error) return { ok: false, error: dbError(error) }
    done(['/admin/agendas', '/admin/dashboard'])
    return { ok: true }
  })
}
