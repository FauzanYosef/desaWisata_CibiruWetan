import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUser } from '@/lib/auth/session'
import { can } from '@/lib/permissions'
import { MAX_UPLOAD_BYTES, sniffFile } from '@/lib/files/sniff'
import { OFFICE_FOLDERS, type OfficeFolder } from '@/features/office/schema'

export const runtime = 'nodejs'
const PATH_RE = /^(aset|pembelian|surat-masuk|surat-keluar|arsip|notulen|pengurus)\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/

/** Unggah dokumen kantor (scan surat, foto aset, arsip, notulen) ke bucket privat "office". */
export async function POST(req: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Belum masuk.' }, { status: 401 })
  const form = await req.formData().catch(() => null)
  const folder = String(form?.get('folder') ?? '') as OfficeFolder
  const mod = OFFICE_FOLDERS[folder]
  if (!mod) return NextResponse.json({ error: 'Folder tidak valid.' }, { status: 400 })
  if (!can(user.permissions, mod, 'create') && !can(user.permissions, mod, 'update')) return NextResponse.json({ error: 'Tidak berizin mengunggah.' }, { status: 403 })
  const file = form?.get('file')
  if (!(file instanceof File)) return NextResponse.json({ error: 'Berkas tidak ditemukan.' }, { status: 400 })
  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) return NextResponse.json({ error: 'Ukuran berkas maksimal 4 MB.' }, { status: 413 })
  const bytes = await file.arrayBuffer()
  const type = sniffFile(new Uint8Array(bytes.slice(0, 16)))
  if (!type) return NextResponse.json({ error: 'Hanya JPG, PNG, WebP, atau PDF.' }, { status: 415 })
  const now = new Date()
  const path = `${folder}/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${crypto.randomUUID()}.${type.ext}`
  const supabase = await createClient() // sesi pengguna → kebijakan storage berlaku
  const { error } = await supabase.storage.from('office').upload(path, bytes, { contentType: type.mime, upsert: false })
  if (error) { console.error('[office-file]', error.message); return NextResponse.json({ error: 'Gagal mengunggah.' }, { status: 500 }) }
  return NextResponse.json({ path })
}

/** Buka berkas lewat URL bertanda tangan 60 detik. Arsip "terbatas" hanya bila barisnya terlihat oleh pengguna (RLS). */
export async function GET(req: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Belum masuk.' }, { status: 401 })
  const path = new URL(req.url).searchParams.get('path') ?? ''
  if (!PATH_RE.test(path)) return NextResponse.json({ error: 'Berkas tidak valid.' }, { status: 400 })
  const supabase = await createClient()
  if (path.startsWith('arsip/')) {
    const { data } = await supabase.from('document_archives').select('id').eq('file_path', path).limit(1)
    if (!data?.length) return NextResponse.json({ error: 'Berkas tidak ditemukan atau tidak berizin.' }, { status: 404 })
  }
  const { data, error } = await supabase.storage.from('office').createSignedUrl(path, 60)
  if (error || !data) return NextResponse.json({ error: 'Berkas tidak ditemukan atau tidak berizin.' }, { status: 404 })
  return NextResponse.redirect(data.signedUrl, { headers: { 'Cache-Control': 'no-store' } })
}
