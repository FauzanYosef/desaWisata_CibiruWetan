import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUser } from '@/lib/auth/session'
import { can } from '@/lib/permissions'
import { sniffImageType, supabaseStorage } from '@/lib/storage'
import { STORAGE_BUCKET } from '@/lib/supabase/env'

export const runtime = 'nodejs'
const MAX_BYTES = 4 * 1024 * 1024 // batas body fungsi serverless Vercel ≈ 4,5 MB

export async function POST(req: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Belum masuk.' }, { status: 401 })
  if (!can(user.permissions, 'media', 'create')) return NextResponse.json({ error: 'Tidak berizin mengunggah media.' }, { status: 403 })

  const form = await req.formData().catch(() => null)
  const file = form?.get('file')
  if (!(file instanceof File)) return NextResponse.json({ error: 'Berkas tidak ditemukan.' }, { status: 400 })
  if (file.size === 0 || file.size > MAX_BYTES) return NextResponse.json({ error: 'Ukuran berkas maksimal 4 MB.' }, { status: 413 })

  const bytes = await file.arrayBuffer()
  const type = sniffImageType(new Uint8Array(bytes.slice(0, 16)))
  if (!type) return NextResponse.json({ error: 'Hanya gambar JPG, PNG, WebP, AVIF, atau GIF.' }, { status: 415 })

  const folder = String(form?.get('folder') || 'umum').replace(/[^a-z0-9-]/gi, '').slice(0, 30) || 'umum'
  const now = new Date()
  const path = `${folder}/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${crypto.randomUUID()}.${type.ext}`
  const alt = String(form?.get('alt') || '').slice(0, 200) || null
  const width = Number(form?.get('width')) || null
  const height = Number(form?.get('height')) || null

  try {
    const supabase = await createClient() // sesi pengguna → kebijakan storage & RLS tetap berlaku
    const { url } = await supabaseStorage(supabase).upload(path, bytes, type.mime)
    const { data, error } = await supabase
      .from('media')
      .insert({ bucket: STORAGE_BUCKET, path, url, filename: file.name.slice(0, 200), mime_type: type.mime, size_bytes: file.size, width, height, alt_text: alt, folder })
      .select('id,url')
      .single()
    if (error) throw new Error(error.message)
    return NextResponse.json({ id: data.id, url: data.url })
  } catch (e) {
    console.error('[upload]', e)
    return NextResponse.json({ error: 'Gagal mengunggah. Periksa izin & konfigurasi storage.' }, { status: 500 })
  }
}
