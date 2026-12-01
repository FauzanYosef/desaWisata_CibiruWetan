import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUser } from '@/lib/auth/session'

/** Buka notifikasi: tandai dibaca lalu arahkan ke tujuannya (hanya tautan internal /admin/…). */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const base = new URL('/admin/notifications', req.url)
  if (!(await getCurrentUser())) return NextResponse.redirect(new URL('/admin/login', req.url))
  if (!/^[0-9a-f-]{36}$/.test(id)) return NextResponse.redirect(base)
  const supabase = await createClient()
  const { data } = await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id).select('href').maybeSingle()
  const href = data?.href && /^\/admin\/[^\s\\]*$/.test(data.href) && !data.href.startsWith('//') ? data.href : '/admin/notifications'
  return NextResponse.redirect(new URL(href, req.url))
}
