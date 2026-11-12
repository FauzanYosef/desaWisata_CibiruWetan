'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { loginSchema } from '@/lib/validations/cms'

export async function signIn(_: unknown, formData: FormData): Promise<{ error?: string }> {
  const parsed = loginSchema.safeParse({ email: formData.get('email'), password: formData.get('password') })
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword(parsed.data)
  // Pesan generik: tidak membocorkan apakah email terdaftar.
  if (error) return { error: 'Email atau kata sandi salah.' }
  const next = String(formData.get('next') || '/admin/dashboard')
  redirect(next.startsWith('/admin') && !next.startsWith('//') ? next : '/admin/dashboard')
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/admin/login')
}
