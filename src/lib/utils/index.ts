import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))

export function slugify(input: string) {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function formatRupiah(value: number | null | undefined) {
  if (value == null) return null
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value)
}

export function formatDate(value: string | Date | null | undefined, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) {
  if (!value) return ''
  return new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', ...opts }).format(new Date(value))
}

export function truncate(text: string | null | undefined, n = 160) {
  if (!text) return ''
  const plain = stripHtml(text)
  return plain.length > n ? plain.slice(0, n - 1).trimEnd() + '…' : plain
}

export function stripHtml(html: string) {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
}

/** Normalisasi nomor WhatsApp Indonesia ke format 62xxxxxxxxxx. */
export function normalizePhone(raw: string | null | undefined) {
  if (!raw) return null
  const d = raw.replace(/\D/g, '')
  if (!d) return null
  if (d.startsWith('62')) return d
  if (d.startsWith('0')) return '62' + d.slice(1)
  return d
}

export function whatsappLink(phone: string | null | undefined, message?: string) {
  const p = normalizePhone(phone)
  if (!p) return null
  return `https://wa.me/${p}${message ? `?text=${encodeURIComponent(message)}` : ''}`
}

/** Hanya izinkan URL http(s) atau path internal — mencegah javascript: pada tautan dari database. */
export function safeUrl(url: string | null | undefined) {
  if (!url) return null
  if (url.startsWith('/') && !url.startsWith('//')) return url
  try {
    const u = new URL(url)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : null
  } catch {
    return null
  }
}

export const isPlaceholder = (text?: string | null) => !!text && /\[(ISI|LENGKAPI|DEMO)/i.test(text)

/** Tanggal kalender (YYYY-MM-DD) menurut zona Asia/Jakarta. */
export function jakartaDay(value: string | Date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value))
}

/** Semua tanggal (YYYY-MM-DD, Asia/Jakarta) yang dicakup sebuah acara, maksimal 62 hari. */
export function eventDays(startsAt: string, endsAt?: string | null) {
  const first = jakartaDay(startsAt)
  const last = endsAt ? jakartaDay(endsAt) : first
  const days: string[] = []
  const d = new Date(`${first}T00:00:00Z`)
  const end = new Date(`${last}T00:00:00Z`)
  while (d <= end && days.length < 62) { days.push(d.toISOString().slice(0, 10)); d.setUTCDate(d.getUTCDate() + 1) }
  return days
}
