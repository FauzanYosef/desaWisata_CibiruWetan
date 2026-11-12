import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { STORAGE_BUCKET } from '@/lib/supabase/env'

/**
 * Abstraksi penyimpanan. Implementasi default memakai Supabase Storage.
 * Untuk VPS: buat implementasi lain (S3/MinIO/disk lokal) dengan antarmuka yang sama.
 */
export interface StorageProvider {
  upload(path: string, body: ArrayBuffer, contentType: string): Promise<{ url: string; path: string }>
  remove(paths: string[]): Promise<void>
}

export const supabaseStorage = (client: SupabaseClient): StorageProvider => ({
  async upload(path, body, contentType) {
    const { error } = await client.storage.from(STORAGE_BUCKET).upload(path, body, { contentType, cacheControl: '31536000', upsert: false })
    if (error) throw new Error(error.message)
    const { data } = client.storage.from(STORAGE_BUCKET).getPublicUrl(path)
    return { url: data.publicUrl, path }
  },
  async remove(paths) {
    const { error } = await client.storage.from(STORAGE_BUCKET).remove(paths)
    if (error) throw new Error(error.message)
  },
})

/** Validasi tipe berkas dari isi (magic bytes), bukan dari ekstensi/MIME yang dikirim klien. */
export function sniffImageType(buf: Uint8Array): { mime: string; ext: string } | null {
  const b = buf
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' }
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { mime: 'image/png', ext: 'png' }
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return { mime: 'image/gif', ext: 'gif' }
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return { mime: 'image/webp', ext: 'webp' }
  if (b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70 && b[8] === 0x61 && b[9] === 0x76 && b[10] === 0x69 && b[11] === 0x66) return { mime: 'image/avif', ext: 'avif' }
  return null
}
