'use client'
import { useState, useTransition } from 'react'
import { Save } from 'lucide-react'
import { toast } from 'sonner'
import { saveSettings } from '@/features/settings/actions'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { ImageField } from './image-field'

export interface SettingRow { key: string; label: string | null; group_name: string; value: unknown }
const GROUPS: Record<string, string> = { branding: 'Logo & Favicon', umum: 'Umum', seo: 'SEO', kontak: 'Kontak', sosial: 'Media sosial', peta: 'Peta' }
const IMAGE_KEYS = ['brand_logo', 'brand_logo_white', 'logo_url', 'default_og_image']
// latar pratinjau gelap untuk logo putih
const DARK_PREVIEW = ['brand_logo_white']

export function SettingsForm({ rows: allRows, canEdit }: { rows: SettingRow[]; canEdit: boolean }) {
  // nilai terstruktur (mis. kalkulator estimasi) punya editornya sendiri
  const rows = allRows.filter((r) => !['kalkulator', 'ebooklet'].includes(r.group_name) && (r.value === null || typeof r.value !== 'object'))
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(rows.map((r) => [r.key, r.value == null ? '' : String(r.value)])))
  const [pending, start] = useTransition()
  const groups = [...new Set(rows.map((r) => r.group_name))].sort((a, b) => (a === 'branding' ? -1 : b === 'branding' ? 1 : 0))
  const set = (k: string, v: string) => setValues((s) => ({ ...s, [k]: v }))
  return (
    <form onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await saveSettings(values); if (r.ok) toast.success('Pengaturan disimpan'); else toast.error(r.error) }) }} className="space-y-6">
      {groups.map((g) => (
        <fieldset key={g} id={`grup-${g}`} disabled={!canEdit} className="scroll-mt-24 rounded-2xl border border-line bg-white p-6">
          <legend className="px-2 font-display text-xl text-forest">{GROUPS[g] ?? g}</legend>
          <div className="grid gap-5 sm:grid-cols-2">
            {rows.filter((r) => r.group_name === g).map((r) => (
              <div key={r.key} className={IMAGE_KEYS.includes(r.key) ? 'sm:col-span-2' : ''}>
                <Label htmlFor={r.key}>{r.label ?? r.key}</Label>
                {IMAGE_KEYS.includes(r.key) ? <div className={DARK_PREVIEW.includes(r.key) ? 'max-w-sm rounded-xl bg-forest p-2' : 'max-w-sm'}><ImageField id={r.key} value={values[r.key]} onChange={(v) => set(r.key, v ?? '')} folder="situs" compact /></div>
                  : <Input id={r.key} value={values[r.key] ?? ''} onChange={(e) => set(r.key, e.target.value)} />}
              </div>
            ))}
          </div>
        </fieldset>
      ))}
      {canEdit && <Button type="submit" size="lg" disabled={pending}><Save />{pending ? 'Menyimpan…' : 'Simpan pengaturan'}</Button>}
    </form>
  )
}
