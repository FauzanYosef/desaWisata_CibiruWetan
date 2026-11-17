import { Suspense } from 'react'
import Image from 'next/image'
import { getSettings } from '@/lib/data/public'
import { brandAssets } from '@/lib/brand'
import { LoginForm } from './login-form'

export default async function LoginPage() {
  const { logo, icon } = brandAssets(await getSettings())
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden bg-forest lg:block">
        <div className="absolute inset-0 bg-[url('/demo/hero-sawah.svg')] bg-cover bg-center opacity-40" />
        <div className="relative flex h-full flex-col justify-end p-14 text-white">
          {/* ikon ringkas (persegi) di atas judul */}
          <span className="mb-8 flex size-20 items-center justify-center rounded-3xl bg-white p-3 shadow-lift">
            <Image src={icon} alt="" width={512} height={512} sizes="64px" className="size-full object-contain" />
          </span>
          <p className="font-display text-6xl leading-none">Dashboard<br />Desa Wisata<br />Cibiru Wetan</p>
          <p className="mt-6 max-w-sm text-white/75">Kelola seluruh konten website tanpa menyentuh kode.</p>
        </div>
      </div>
      <div className="flex items-center justify-center bg-ivory p-6">
        <div className="w-full max-w-sm">
          <Image src={logo} alt="Desa Wisata Cibiru Wetan" width={446} height={120} preload sizes="220px" className="mb-8 h-14 w-auto" />
          <h1 className="font-display text-4xl text-forest">Masuk</h1>
          <p className="mb-8 mt-2 text-ink-soft">Khusus pengelola yang telah diberi akses.</p>
          <Suspense><LoginForm /></Suspense>
        </div>
      </div>
    </div>
  )
}
