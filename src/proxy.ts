import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

/**
 * Proxy (middleware Next.js 16): menyegarkan sesi Supabase & penjagaan rute /admin tahap awal.
 * Ini hanya "optimistic check". Otorisasi sebenarnya dilakukan di server (requirePermission)
 * dan di database (RLS).
 */
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const path = request.nextUrl.pathname
  if (!path.startsWith('/admin')) return NextResponse.next()
  if (!url || !key) return NextResponse.next()

  let response = NextResponse.next({ request })
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
      },
    },
  })
  const { data } = await supabase.auth.getClaims()
  const loggedIn = Boolean(data?.claims)
  const isLogin = path === '/admin/login'

  if (!loggedIn && !isLogin) {
    const redirect = request.nextUrl.clone()
    redirect.pathname = '/admin/login'
    redirect.search = ''
    redirect.searchParams.set('next', path)
    return NextResponse.redirect(redirect)
  }
  if (loggedIn && isLogin) {
    const redirect = request.nextUrl.clone()
    redirect.pathname = '/admin/dashboard'
    redirect.search = ''
    return NextResponse.redirect(redirect)
  }
  response.headers.set('Cache-Control', 'private, no-store')
  return response
}

export const config = { matcher: ['/admin/:path*'] }
