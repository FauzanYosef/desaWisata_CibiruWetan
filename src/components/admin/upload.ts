/** Kompres & ubah ukuran gambar di browser sebelum diunggah (WebP, maks 2000px). */
export async function prepareImage(file: File): Promise<{ file: File; width: number; height: number }> {
  const bmp = await createImageBitmap(file).catch(() => null)
  if (!bmp) return { file, width: 0, height: 0 }
  if (file.type === 'image/gif') return { file, width: bmp.width, height: bmp.height }
  const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height))
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale)
  if (scale === 1 && file.size < 900 * 1024) return { file, width: w, height: h }
  const canvas = document.createElement('canvas')
  canvas.width = w; canvas.height = h
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, w, h)
  const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, 'image/webp', 0.84))
  if (!blob || blob.size >= file.size) return { file, width: w, height: h }
  return { file: new File([blob], file.name.replace(/\.\w+$/, '') + '.webp', { type: 'image/webp' }), width: w, height: h }
}

export async function uploadImage(original: File, folder = 'umum', alt = ''): Promise<{ id: string; url: string }> {
  const { file, width, height } = await prepareImage(original)
  const fd = new FormData()
  fd.set('file', file); fd.set('folder', folder); fd.set('alt', alt); fd.set('width', String(width)); fd.set('height', String(height))
  const res = await fetch('/api/upload', { method: 'POST', body: fd })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json.error || 'Gagal mengunggah')
  return json
}
