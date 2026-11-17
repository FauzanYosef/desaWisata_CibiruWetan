import { z } from 'zod'

export const PASSWORD_MIN = 10

/** Edit pengguna dari Dashboard → Pengguna & Role. `password` kosong = kata sandi tidak diubah. */
export const editUserSchema = z.object({
  full_name: z.string().trim().min(2, 'Nama minimal 2 huruf.').max(120),
  email: z.email('Email tidak valid.').max(160).transform((v) => v.toLowerCase()),
  role_id: z.uuid().optional(),
  is_active: z.boolean().optional(),
  password: z.union([z.literal(''), z.string().min(PASSWORD_MIN, `Kata sandi minimal ${PASSWORD_MIN} karakter.`).max(72, 'Kata sandi maksimal 72 karakter.')]).default(''),
})
export type EditUserInput = z.input<typeof editUserSchema>

/** Kata sandi acak yang mudah dibaca (tanpa karakter mirip seperti 0/O, 1/l/I). */
export function generatePassword(length = 14, random: (n: number) => Uint32Array = (n) => crypto.getRandomValues(new Uint32Array(n))) {
  const sets = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghijkmnpqrstuvwxyz', '23456789', '!@#$%&*?']
  const all = sets.join('')
  const r = random(length + sets.length)
  // satu karakter dari setiap jenis, sisanya acak, lalu diacak urutannya
  const chars = sets.map((s, i) => s[r[i] % s.length])
  for (let i = sets.length; i < length; i++) chars.push(all[r[i] % all.length])
  for (let i = chars.length - 1; i > 0; i--) { const j = r[(i + length) % r.length] % (i + 1); [chars[i], chars[j]] = [chars[j], chars[i]] }
  return chars.join('')
}
