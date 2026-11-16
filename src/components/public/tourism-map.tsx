'use client'
import { useMemo, useState } from 'react'
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet'
import L from 'leaflet'
import { cn } from '@/lib/utils'
import type { MapPoint } from '@/types'

export const KIND_META: Record<MapPoint['kind'], { label: string; color: string; href: (slug: string) => string | null }> = {
  destinasi: { label: 'Destinasi', color: '#174C3C', href: (s) => `/destinasi/${s}` },
  umkm: { label: 'UMKM', color: '#B8860B', href: (s) => `/umkm/${s}` },
  kuliner: { label: 'Kuliner', color: '#B5502D', href: () => '/kuliner' },
  homestay: { label: 'Homestay', color: '#3A6EA5', href: () => '/homestay' },
  fasilitas: { label: 'Fasilitas umum', color: '#6B7A72', href: () => null },
}

const icon = (color: string) =>
  L.divIcon({
    className: '',
    html: `<span style="display:block;width:26px;height:26px;border-radius:50% 50% 50% 0;background:${color};transform:rotate(-45deg);border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35)"></span>`,
    iconSize: [26, 26], iconAnchor: [13, 26], popupAnchor: [0, -24],
  })

export default function TourismMap({ points, center, zoom = 14, height = 'h-[520px]' }: { points: MapPoint[]; center: [number, number]; zoom?: number; height?: string }) {
  const [active, setActive] = useState<Set<string>>(new Set(Object.keys(KIND_META)))
  const icons = useMemo(() => Object.fromEntries(Object.entries(KIND_META).map(([k, v]) => [k, icon(v.color)])), [])
  const visible = points.filter((p) => active.has(p.kind))
  const toggle = (k: string) => setActive((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n })

  return (
    <div>
      <div role="group" aria-label="Filter lapisan peta" className="mb-4 flex flex-wrap gap-2">
        {Object.entries(KIND_META).map(([k, v]) => {
          const count = points.filter((p) => p.kind === k).length
          const on = active.has(k)
          return (
            <button key={k} type="button" aria-pressed={on} onClick={() => toggle(k)}
              className={cn('flex min-h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition', on ? 'border-transparent bg-white shadow-soft' : 'border-line bg-transparent text-ink-soft opacity-60')}>
              <span className="size-3 rounded-full" style={{ background: v.color }} />{v.label}<span className="text-xs text-ink-soft">{count}</span>
            </button>
          )
        })}
      </div>
      <div className={cn('overflow-hidden rounded-3xl border border-line shadow-soft', height)}>
        <MapContainer center={center} zoom={zoom} scrollWheelZoom={false} className="h-full w-full">
          <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" detectRetina maxZoom={19} />
          {visible.map((p) => {
            const href = KIND_META[p.kind].href(p.slug)
            return (
              <Marker key={`${p.kind}-${p.id}`} position={[p.latitude, p.longitude]} icon={icons[p.kind]}>
                <Popup>
                  <strong className="block text-[15px]">{p.name}</strong>
                  <span className="text-xs uppercase tracking-wide text-gray-500">{KIND_META[p.kind].label}</span>
                  {p.address && <span className="mt-1 block text-sm">{p.address}</span>}
                  {href && <a href={href} className="mt-2 inline-block text-sm font-semibold text-[#38765A] underline">Lihat detail →</a>}
                </Popup>
              </Marker>
            )
          })}
        </MapContainer>
      </div>
    </div>
  )
}
