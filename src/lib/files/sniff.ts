/** Tipe dari isi berkas (magic bytes), bukan dari nama/MIME kiriman klien. */
export function sniffFile(b: Uint8Array): { mime: string; ext: 'jpg' | 'png' | 'webp' | 'pdf' } | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' }
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { mime: 'image/png', ext: 'png' }
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return { mime: 'image/webp', ext: 'webp' }
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d) return { mime: 'application/pdf', ext: 'pdf' }
  return null
}

/** Batas body fungsi serverless Vercel ≈ 4,5 MB */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024
