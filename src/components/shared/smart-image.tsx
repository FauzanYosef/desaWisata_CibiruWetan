import Image, { type ImageProps } from 'next/image'
import { ImageOff } from 'lucide-react'
import { cn } from '@/lib/utils'

type Props = Omit<ImageProps, 'src' | 'alt'> & { src?: string | null; alt?: string | null; wrapperClassName?: string }

/**
 * Pembungkus next/image: SVG & path lokal tidak melalui optimizer, sumber kosong menampilkan placeholder,
 * dan alt selalu terisi.
 */
export function SmartImage({ src, alt, className, wrapperClassName, fill, ...rest }: Props) {
  if (!src) {
    return (
      <div className={cn('flex items-center justify-center bg-sand text-forest/40', fill && 'absolute inset-0', wrapperClassName)} role="img" aria-label={alt || 'Gambar belum tersedia'}>
        <ImageOff className="size-8" />
      </div>
    )
  }
  const unoptimized = src.endsWith('.svg') || src.startsWith('data:')
  return <Image src={src} alt={alt ?? ''} fill={fill} unoptimized={unoptimized} className={className} {...rest} />
}
