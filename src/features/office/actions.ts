'use server'

import { revalidatePath } from 'next/cache'
import type { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { AuthError, assertPermission, getCurrentUser } from '@/lib/auth/session'
import type { PermissionAction } from '@/lib/permissions'
import {
  archiveSchema, assetSchema, categorySchema, decisionSchema, deleteReasonSchema, dispositionSchema, followUpSchema, guestSchema,
  incomingSchema, meetingSchema, memberSchema, outgoingSchema, outgoingStepSchema, purchasePaySchema, purchaseSchema, receiveSchema,
} from './schema'

export type Res<T = undefined> = { ok: true; data?: T } | { ok: false; error: string }

function dbError(e: { code?: string; message?: string } | null): string {
  if (!e) return 'Terjadi kesalahan.'
  if (e.code === '42501') return e.message?.startsWith('permission denied') || e.message?.includes('row-level security') ? 'Anda tidak memiliki izin untuk tindakan ini.' : e.message || 'Tidak berizin.'
  if (e.code === '22023' || e.code === 'P0002') return e.message || 'Data tidak valid.'
  if (e.code === '23505') return 'Data dengan nilai yang sama sudah ada.'
  if (e.code === '23514' || e.code === '22P02' || e.code === '22007' || e.code === '22008') return 'Data tidak valid. Periksa kembali isian.'
  console.error('[office]', e.code, e.message)
  return 'Gagal menyimpan. Coba lagi.'
}
const firstIssue = (err: z.ZodError) => err.issues[0]?.message ?? 'Data tidak valid.'
const done = (paths: string[]) => { for (const p of paths) revalidatePath(p) }
/** '' → null agar kolom opsional benar-benar kosong di database */
const clean = <T extends Record<string, unknown>>(o: T) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === '' ? null : v])) as T

async function run<T>(perm: [string, PermissionAction] | null, fn: () => Promise<Res<T>>): Promise<Res<T>> {
  try {
    if (perm) await assertPermission(...perm)
    else if (!(await getCurrentUser())) return { ok: false, error: 'Sesi berakhir. Silakan masuk lagi.' }
    return await fn()
  } catch (e) {
    if (e instanceof AuthError) return { ok: false, error: e.message }
    console.error('[office]', e)
    return { ok: false, error: 'Terjadi kesalahan.' }
  }
}

/** Insert atau update langsung (RLS + trigger penjaga di database). */
async function upsertRow(table: string, data: Record<string, unknown> & { id?: string }) {
  const supabase = await createClient()
  const { id, ...rest } = clean(data)
  const q = id ? supabase.from(table).update(rest).eq('id', id).select('id') : supabase.from(table).insert(rest).select('id')
  const { data: rows, error } = await q
  if (error) return { ok: false as const, error: dbError(error) }
  if (!rows?.length) return { ok: false as const, error: 'Data tidak ditemukan atau Anda tidak berizin mengubahnya.' }
  return { ok: true as const, data: rows[0].id as string }
}

async function rpc(fn: string, args: Record<string, unknown>) {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc(fn, args)
  return error ? { ok: false as const, error: dbError(error) } : { ok: true as const, data }
}

const DASH = '/admin/dashboard'

// ---------------------------------------------------------------- aset
export async function saveAsset(input: unknown): Promise<Res<string>> {
  const p = assetSchema.safeParse(input)
  if (!p.success) return { ok: false, error: firstIssue(p.error) }
  return run(['assets', p.data.id ? 'update' : 'create'], async () => {
    const { id, category_id, ...rest } = p.data
    const r = await upsertRow('assets', id ? { id, ...rest } : { category_id, ...rest })
    if (r.ok) done(['/admin/assets', DASH])
    return r
  })
}

export async function disposeAsset(id: string, reason: string): Promise<Res> {
  const r = deleteReasonSchema.safeParse(reason)
  if (!r.success) return { ok: false, error: firstIssue(r.error) }
  return run(['assets', 'delete'], async () => {
    const res = await upsertRow('assets', { id, status: 'dihapuskan', dispose_reason: r.data })
    if (res.ok) done(['/admin/assets', DASH])
    return res.ok ? { ok: true } : res
  })
}

export async function saveAssetCategory(input: unknown): Promise<Res<string>> {
  const p = categorySchema.safeParse(input)
  if (!p.success) return { ok: false, error: firstIssue(p.error) }
  return run(['numbering', 'update'], async () => {
    const r = await upsertRow('asset_categories', p.data)
    if (r.ok) done(['/admin/assets', '/admin/purchases'])
    return r
  })
}

// ---------------------------------------------------------------- pengajuan pembelian
const PUR = (id?: string) => ['/admin/purchases', ...(id ? [`/admin/purchases/${id}`] : []), '/admin/assets', '/admin/expenses', '/admin/cash', DASH]

export async function savePurchase(input: unknown): Promise<Res<string>> {
  const p = purchaseSchema.safeParse(input)
  if (!p.success) return { ok: false, error: firstIssue(p.error) }
  return run(['purchases', 'create'], async () => {
    const r = await upsertRow('purchase_requests', p.data)
    if (r.ok) done(PUR(r.data))
    return r
  })
}

export async function decidePurchase(input: unknown): Promise<Res> {
  const p = decisionSchema.safeParse(input)
  if (!p.success) return { ok: false, error: firstIssue(p.error) }
  return run(['purchases', 'approve'], async () => {
    const r = await rpc('decide_purchase', { p_id: p.data.id, p_approve: p.data.approve, p_note: p.data.note || null })
    if (r.ok) done(PUR(p.data.id))
    return r.ok ? { ok: true } : r
  })
}

export async function payPurchase(input: unknown): Promise<Res> {
  const p = purchasePaySchema.safeParse(input)
  if (!p.success) return { ok: false, error: firstIssue(p.error) }
  return run(['purchases', 'update'], async () => {
    const d = p.data
    const r = await rpc('pay_purchase', { p_request: d.request_id, p_id: d.id, p_amount: d.amount, p_date: d.paid_at, p_account: d.account_id, p_proof: d.proof_path || null })
    if (r.ok) done(PUR(d.id))
    return r.ok ? { ok: true } : r
  })
}

export async function receivePurchase(input: unknown): Promise<Res> {
  const p = receiveSchema.safeParse(input)
  if (!p.success) return { ok: false, error: firstIssue(p.error) }
  return run(null, async () => {
    const d = p.data
    const asset = d.register ? { category_id: d.category_id || '', name: d.asset_name || '', location: d.location || '' } : null
    const r = await rpc('receive_purchase', { p_id: d.id, p_date: d.received_at, p_note: d.note || null, p_asset: asset })
    if (r.ok) done(PUR(d.id))
    return r.ok ? { ok: true } : r
  })
}

export async function cancelPurchase(id: string, reason: string): Promise<Res> {
  const r = deleteReasonSchema.safeParse(reason)
  if (!r.success) return { ok: false, error: firstIssue(r.error) }
  return run(null, async () => {
    const res = await rpc('cancel_purchase', { p_id: id, p_reason: r.data })
    if (res.ok) done(PUR(id))
    return res.ok ? { ok: true } : res
  })
}

// ---------------------------------------------------------------- surat masuk & disposisi
const INC = (id?: string) => ['/admin/letters/incoming', ...(id ? [`/admin/letters/incoming/${id}`] : []), '/admin/dispositions', DASH]

export async function saveIncoming(input: unknown): Promise<Res<string>> {
  const p = incomingSchema.safeParse(input)
  if (!p.success) return { ok: false, error: firstIssue(p.error) }
  return run(['incoming_letters', p.data.id ? 'update' : 'create'], async () => {
    const r = await upsertRow('incoming_letters', p.data)
    if (r.ok) done(INC(r.data))
    return r
  })
}

export async function setIncomingStatus(id: string, status: 'selesai' | 'arsip' | 'menunggu'): Promise<Res> {
  if (!['selesai', 'arsip', 'menunggu'].includes(status)) return { ok: false, error: 'Status tidak valid.' }
  return run(['incoming_letters', 'update'], async () => {
    const r = await upsertRow('incoming_letters', { id, status })
    if (r.ok) done(INC(id))
    return r.ok ? { ok: true } : r
  })
}

export async function deleteIncoming(id: string, reason: string): Promise<Res> {
  const r = deleteReasonSchema.safeParse(reason)
  if (!r.success) return { ok: false, error: firstIssue(r.error) }
  return run(['incoming_letters', 'delete'], async () => {
    const res = await upsertRow('incoming_letters', { id, deleted_at: new Date().toISOString(), delete_reason: r.data })
    if (res.ok) done(INC(id))
    return res.ok ? { ok: true } : res
  })
}

export async function createDisposition(input: unknown): Promise<Res> {
  const p = dispositionSchema.safeParse(input)
  if (!p.success) return { ok: false, error: firstIssue(p.error) }
  return run(['dispositions', 'create'], async () => {
    const r = await upsertRow('dispositions', p.data)
    if (r.ok) done(INC(p.data.letter_id))
    return r.ok ? { ok: true } : r
  })
}

/** Tindak lanjut disposisi: petugas Sekretariat atau penerima disposisi (diperiksa RLS). */
export async function updateDisposition(input: unknown): Promise<Res> {
  const p = followUpSchema.safeParse(input)
  if (!p.success) return { ok: false, error: firstIssue(p.error) }
  return run(null, async () => {
    const r = await upsertRow('dispositions', p.data)
    if (r.ok) done(INC())
    return r.ok ? { ok: true } : r
  })
}

// ---------------------------------------------------------------- surat keluar
const OUT = (id?: string) => ['/admin/letters/outgoing', ...(id ? [`/admin/letters/outgoing/${id}`] : []), DASH]

export async function saveOutgoing(input: unknown): Promise<Res<string>> {
  const p = outgoingSchema.safeParse(input)
  if (!p.success) return { ok: false, error: firstIssue(p.error) }
  return run(['outgoing_letters', p.data.id ? 'update' : 'create'], async () => {
    const r = await upsertRow('outgoing_letters', p.data)
    if (r.ok) done(OUT(r.data))
    return r
  })
}

export async function outgoingStep(id: string, input: unknown): Promise<Res> {
  const p = outgoingStepSchema.safeParse(input)
  if (!p.success) return { ok: false, error: firstIssue(p.error) }
  return run(['outgoing_letters', 'update'], async () => {
    const { step, ...rest } = p.data
    const r = await rpc('outgoing_step', { p_id: id, p_step: step, p: rest })
    if (r.ok) done(OUT(id))
    return r.ok ? { ok: true } : r
  })
}

export async function reviewOutgoing(input: unknown): Promise<Res<string | null>> {
  const p = decisionSchema.safeParse(input)
  if (!p.success) return { ok: false, error: p.error.issues[0]?.path[0] === 'note' ? 'Tuliskan catatan perbaikan' : firstIssue(p.error) }
  return run(['outgoing_letters', 'approve'], async () => {
    const r = await rpc('review_outgoing', { p_id: p.data.id, p_approve: p.data.approve, p_note: p.data.note || null })
    if (r.ok) done(OUT(p.data.id))
    return r.ok ? { ok: true, data: (r.data as string | null) ?? null } : r
  })
}

export async function cancelOutgoing(id: string, reason: string): Promise<Res> {
  const r = deleteReasonSchema.safeParse(reason)
  if (!r.success) return { ok: false, error: firstIssue(r.error) }
  return run(['outgoing_letters', 'cancel'], async () => {
    const res = await rpc('cancel_outgoing', { p_id: id, p_reason: r.data })
    if (res.ok) done(OUT(id))
    return res.ok ? { ok: true } : res
  })
}

// ---------------------------------------------------------------- arsip
export async function saveArchive(input: unknown): Promise<Res<string>> {
  const p = archiveSchema.safeParse(input)
  if (!p.success) return { ok: false, error: firstIssue(p.error) }
  return run(['archives', p.data.id ? 'update' : 'create'], async () => {
    const r = await upsertRow('document_archives', p.data)
    if (r.ok) done(['/admin/archives', DASH])
    return r
  })
}

export async function deleteArchive(id: string, reason: string): Promise<Res> {
  const r = deleteReasonSchema.safeParse(reason)
  if (!r.success) return { ok: false, error: firstIssue(r.error) }
  return run(['archives', 'delete'], async () => {
    const res = await upsertRow('document_archives', { id, deleted_at: new Date().toISOString(), delete_reason: r.data })
    if (res.ok) done(['/admin/archives', DASH])
    return res.ok ? { ok: true } : res
  })
}

// ---------------------------------------------------------------- rapat & notulen
export async function saveMeeting(input: unknown): Promise<Res<string>> {
  const p = meetingSchema.safeParse(input)
  if (!p.success) return { ok: false, error: firstIssue(p.error) }
  return run(['meetings', p.data.id ? 'update' : 'create'], async () => {
    const d = p.data
    const held = /[+-]\d{2}:\d{2}$|Z$/.test(d.held_at) ? d.held_at : `${d.held_at}:00+07:00`
    const r = await upsertRow('meetings', {
      ...d, held_at: held,
      attendees: d.attendees.map((a) => clean(a)), actions: d.actions.map((a) => clean(a)),
    })
    if (r.ok) done(['/admin/meetings', `/admin/meetings/${r.data}`])
    return r
  })
}

// ---------------------------------------------------------------- pengurus
export async function saveMember(input: unknown): Promise<Res<string>> {
  const p = memberSchema.safeParse(input)
  if (!p.success) return { ok: false, error: firstIssue(p.error) }
  return run(['members', p.data.id ? 'update' : 'create'], async () => {
    const r = await upsertRow('members', p.data)
    if (r.ok) done(['/admin/members'])
    return r
  })
}

// ---------------------------------------------------------------- buku tamu
export async function saveGuest(input: unknown): Promise<Res<string>> {
  const p = guestSchema.safeParse(input)
  if (!p.success) return { ok: false, error: firstIssue(p.error) }
  return run(['guestbook', p.data.id ? 'update' : 'create'], async () => {
    const r = await upsertRow('guestbook_entries', p.data)
    if (r.ok) done(['/admin/guestbook', DASH])
    return r
  })
}

export async function deleteGuest(id: string): Promise<Res> {
  return run(['guestbook', 'delete'], async () => {
    const supabase = await createClient()
    const { data, error } = await supabase.from('guestbook_entries').delete().eq('id', id).select('id')
    if (error) return { ok: false, error: dbError(error) }
    if (!data?.length) return { ok: false, error: 'Data tidak ditemukan.' }
    done(['/admin/guestbook', DASH])
    return { ok: true }
  })
}
