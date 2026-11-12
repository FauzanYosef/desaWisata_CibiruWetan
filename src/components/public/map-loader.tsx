'use client'
import dynamic from 'next/dynamic'
import { Skeleton } from '@/components/ui/skeleton'

/** Leaflet memakai `window`, jadi dimuat hanya di browser. */
export const TourismMap = dynamic(() => import('./tourism-map'), { ssr: false, loading: () => <Skeleton className="h-[520px] w-full rounded-3xl" /> })
