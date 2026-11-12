'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { AuthError, assertPermission } from '@/lib/auth/session'
import { getModule, hasSoftDelete, hasStatus } from './modules'
import { buildSchema } from '@/lib/validations/cms'
import { sanitizeRichText } from '@/lib/utils/sanitize'
import { can } from '@/lib/permissions'

export type ActionResult<T = unknown> = { ok: true; data?: T; message?: string } | { ok: false; error: string; fieldErrors?: Record<string, string> }

function friendly(error: { code?: string; message: string }): string {
  if (error.code === '23505') return 'Slug/data sudah dipakai. Ubah slug lalu coba lagi.'
  if (error.code === '42501' || /row-level security/i.test(error.message)) return 'Anda tidak memiliki izin untuk tindakan ini.'
  if (error.code === '23503') return 'Data masih dipakai oleh konten lain.'
  if (error.code === '23514') return 'Ada nilai yang tidak memenuhi aturan data.'
  return error.message
}

const wrap = async <T,>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> => {
  try {
    return await fn()
  } catch (e) {
    if (e instanceof AuthError) return { ok: false, error: e.message }
    console.error('[cms action]', e)
    return { ok: false, error: 'Terjadi kesalahan pada server.' }
  }
}

// datetime-local (WIB) → ISO
const toIso = (v: string | null) => (v ? (v.length === 16 ? new Date(`${v}:00+07:00`).toISOString() : new Date(v).toISOString()) : null)

function revalidatePublic() {
  revalidatePath('/', 'layout')
}

export async function saveEntity(moduleKey: string, id: string | null, input: unknown): Promise<ActionResult<{ id: string }>> {
  return wrap(async () => {
    const m = getModule(moduleKey)
    if (!m) return { ok: false, error: 'Modul tidak ditemukan.' }
    const user = await assertPermission(m.permission, id ? 'update' : 'create')
    const parsed = buildSchema(m).safeParse(input)
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {}
      for (const issue of parsed.error.issues) fieldErrors[issue.path.join('.')] ??= issue.message
      return { ok: false, error: 'Periksa kembali isian formulir.', fieldErrors }
    }
    const values = parsed.data as Record<string, unknown>

    // Aturan alur kerja: tanpa izin .publish hanya boleh draft/review.
    if (hasStatus(m)) {
      const status = values.status as string
      if ((status === 'published' || status === 'archived') && !can(user.permissions, m.permission, 'publish')) {
        return { ok: false, error: 'Anda tidak memiliki izin menerbitkan. Simpan sebagai Draft atau kirim untuk Review.' }
      }
    }

    const row: Record<string, unknown> = {}
    for (const f of m.fields) {
      if (f.type === 'multirelation') continue
      let v = values[f.name]
      if (f.type === 'richtext') v = sanitizeRichText(v as string | null)
      if (f.type === 'datetime') v = toIso(v as string | null)
      if (f.type === 'slug' && v === '') v = null
      row[f.name] = v
    }
    if (hasStatus(m)) {
      row.status = values.status
      if (values.status === 'published' && !row.published_at) row.published_at = new Date().toISOString()
    }
    // slug kosong → biarkan trigger DB membuatnya
    if ('slug' in row && !row.slug) delete row.slug

    const supabase = await createClient()
    let recordId = id
    if (id) {
      const { data, error } = await supabase.from(m.table).update(row).eq('id', id).select('id').maybeSingle()
      if (error) return { ok: false, error: friendly(error) }
      if (!data) return { ok: false, error: 'Data tidak ditemukan atau Anda tidak berhak mengubahnya.' }
    } else {
      const { data, error } = await supabase.from(m.table).insert(row).select('id').single()
      if (error) return { ok: false, error: friendly(error) }
      recordId = data.id
    }

    // Tabel anak: strategi "ganti semua" (hapus lalu sisipkan ulang)
    for (const c of m.children ?? []) {
      const list = (values[c.name] as Record<string, unknown>[] | string[] | undefined) ?? []
      const del = await supabase.from(c.table).delete().eq(c.fk, recordId!)
      if (del.error) return { ok: false, error: friendly(del.error) }
      if (!list.length) continue
      const rows =
        c.kind === 'ids'
          ? (list as string[]).map((ref) => ({ [c.fk]: recordId, [c.refColumn!]: ref }))
          : (list as Record<string, unknown>[]).map((item, i) => {
              const out: Record<string, unknown> = { [c.fk]: recordId, sort_order: i }
              for (const f of c.fields ?? []) out[f.name] = f.type === 'richtext' ? sanitizeRichText(item[f.name] as string) : item[f.name]
              return out
            })
      const ins = await supabase.from(c.table).insert(rows)
      if (ins.error) return { ok: false, error: friendly(ins.error) }
    }

    revalidatePublic()
    revalidatePath(`/admin/${m.key}`)
    return { ok: true, data: { id: recordId! }, message: 'Tersimpan.' }
  })
}

export async function deleteEntities(moduleKey: string, ids: string[]): Promise<ActionResult> {
  return wrap(async () => {
    const m = getModule(moduleKey)
    if (!m) return { ok: false, error: 'Modul tidak ditemukan.' }
    await assertPermission(m.permission, 'delete')
    if (!ids.length) return { ok: false, error: 'Tidak ada data dipilih.' }
    const supabase = await createClient()
    const q = hasSoftDelete(m)
      ? supabase.from(m.table).update({ deleted_at: new Date().toISOString() }).in('id', ids)
      : supabase.from(m.table).delete().in('id', ids)
    const { error } = await q
    if (error) return { ok: false, error: friendly(error) }
    revalidatePublic()
    revalidatePath(`/admin/${m.key}`)
    return { ok: true, message: `${ids.length} data dihapus${hasSoftDelete(m) ? ' (dapat dipulihkan dari Sampah)' : ''}.` }
  })
}

export async function restoreEntities(moduleKey: string, ids: string[]): Promise<ActionResult> {
  return wrap(async () => {
    const m = getModule(moduleKey)
    if (!m || !hasSoftDelete(m)) return { ok: false, error: 'Modul tidak mendukung pemulihan.' }
    await assertPermission(m.permission, 'delete')
    const supabase = await createClient()
    const { error } = await supabase.from(m.table).update({ deleted_at: null }).in('id', ids)
    if (error) return { ok: false, error: friendly(error) }
    revalidatePublic()
    revalidatePath(`/admin/${m.key}`)
    return { ok: true, message: 'Data dipulihkan.' }
  })
}

export async function purgeEntities(moduleKey: string, ids: string[]): Promise<ActionResult> {
  return wrap(async () => {
    const m = getModule(moduleKey)
    if (!m) return { ok: false, error: 'Modul tidak ditemukan.' }
    const user = await assertPermission(m.permission, 'delete')
    if (user.roleKey !== 'super_admin' && user.roleKey !== 'administrator') return { ok: false, error: 'Hanya administrator yang dapat menghapus permanen.' }
    const supabase = await createClient()
    const { error } = await supabase.from(m.table).delete().in('id', ids).not('deleted_at', 'is', null)
    if (error) return { ok: false, error: friendly(error) }
    revalidatePath(`/admin/${m.key}`)
    return { ok: true, message: 'Dihapus permanen.' }
  })
}

export async function setStatus(moduleKey: string, ids: string[], status: 'draft' | 'review' | 'published' | 'archived'): Promise<ActionResult> {
  return wrap(async () => {
    const m = getModule(moduleKey)
    if (!m || !hasStatus(m)) return { ok: false, error: 'Modul tidak mendukung status.' }
    await assertPermission(m.permission, status === 'draft' || status === 'review' ? 'update' : 'publish')
    const supabase = await createClient()
    const patch: Record<string, unknown> = { status }
    if (status === 'published') {
      // isi published_at hanya bila kosong
      const { error: e1 } = await supabase.from(m.table).update({ published_at: new Date().toISOString() }).in('id', ids).is('published_at', null)
      if (e1) return { ok: false, error: friendly(e1) }
    }
    const { error } = await supabase.from(m.table).update(patch).in('id', ids)
    if (error) return { ok: false, error: friendly(error) }
    revalidatePublic()
    revalidatePath(`/admin/${m.key}`)
    return { ok: true, message: 'Status diperbarui.' }
  })
}

export async function toggleFeatured(moduleKey: string, id: string, value: boolean): Promise<ActionResult> {
  return wrap(async () => {
    const m = getModule(moduleKey)
    if (!m) return { ok: false, error: 'Modul tidak ditemukan.' }
    await assertPermission(m.permission, 'update')
    const supabase = await createClient()
    const { error } = await supabase.from(m.table).update({ is_featured: value }).eq('id', id)
    if (error) return { ok: false, error: friendly(error) }
    revalidatePublic()
    return { ok: true }
  })
}
