import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUser } from '@/lib/auth/session'
import { can } from '@/lib/permissions'

export const runtime = 'nodejs'
const MAX_BYTES = 4 * 1024 * 1024 // batas body fungsi serverless Vercel ≈ 4,5 MB
const PATH_RE = /^(pembayaran|pengeluaran|hutang)\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/

/** Tipe dari isi berkas (magic bytes), bukan dari nama/MIME kiriman klien. */
function sniff(b: Uint8Array): { mime: string; ext: string } | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' }
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { mime: 'image/png', ext: 'png' }
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return { mime: 'image/webp', ext: 'webp' }
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d) return { mime: 'application/pdf', ext: 'pdf' }
  return null
}

/** Unggah bukti/nota ke bucket privat "finance". Mengembalikan path (bukan URL publik). */
export async function POST(req: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Belum masuk.' }, { status: 401 })
  const allowed = can(user.permissions, 'payments', 'create') || can(user.permissions, 'expenses', 'create') || can(user.permissions, 'debts', 'create') || can(user.permissions, 'debts', 'update')
  if (!allowed) return NextResponse.json({ error: 'Tidak berizin mengunggah.' }, { status: 403 })
  const form = await req.formData().catch(() => null)
  const file = form?.get('file')
  if (!(file instanceof File)) return NextResponse.json({ error: 'Berkas tidak ditemukan.' }, { status: 400 })
  if (file.size === 0 || file.size > MAX_BYTES) return NextResponse.json({ error: 'Ukuran berkas maksimal 4 MB.' }, { status: 413 })
  const bytes = await file.arrayBuffer()
  const type = sniff(new Uint8Array(bytes.slice(0, 16)))
  if (!type) return NextResponse.json({ error: 'Hanya JPG, PNG, WebP, atau PDF.' }, { status: 415 })
  const folder = ['pembayaran', 'pengeluaran', 'hutang'].includes(String(form?.get('folder'))) ? String(form?.get('folder')) : 'pembayaran'
  const now = new Date()
  const path = `${folder}/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${crypto.randomUUID()}.${type.ext}`
  const supabase = await createClient() // sesi pengguna → kebijakan storage berlaku
  const { error } = await supabase.storage.from('finance').upload(path, bytes, { contentType: type.mime, upsert: false })
  if (error) { console.error('[finance-file]', error.message); return NextResponse.json({ error: 'Gagal mengunggah.' }, { status: 500 }) }
  return NextResponse.json({ path })
}

/** Buka berkas: alihkan ke URL bertanda tangan berumur 60 detik (izin baca diperiksa oleh kebijakan storage). */
export async function GET(req: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Belum masuk.' }, { status: 401 })
  const path = new URL(req.url).searchParams.get('path') ?? ''
  if (!PATH_RE.test(path)) return NextResponse.json({ error: 'Berkas tidak valid.' }, { status: 400 })
  const supabase = await createClient()
  const { data, error } = await supabase.storage.from('finance').createSignedUrl(path, 60)
  if (error || !data) return NextResponse.json({ error: 'Berkas tidak ditemukan atau tidak berizin.' }, { status: 404 })
  return NextResponse.redirect(data.signedUrl, { headers: { 'Cache-Control': 'no-store' } })
}
