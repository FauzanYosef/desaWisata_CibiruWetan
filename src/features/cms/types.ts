export type FieldType =
  | 'text' | 'textarea' | 'richtext' | 'slug' | 'image' | 'number' | 'money' | 'boolean'
  | 'select' | 'relation' | 'datetime' | 'stringlist' | 'url' | 'phone' | 'multirelation'

export interface Option { value: string; label: string }

export interface Field {
  name: string
  label: string
  type: FieldType
  required?: boolean
  help?: string
  placeholder?: string
  options?: Option[]
  /** relation: ambil opsi dari tabel lain */
  relation?: { table: string; labelColumn: string; where?: Record<string, string> }
  min?: number
  max?: number
  /** letak di form: main (kolom utama), side (panel samping), seo */
  area?: 'main' | 'side' | 'seo'
  /** hanya untuk memuat/menyimpan; tidak ditampilkan di tabel */
  half?: boolean
}

export interface ChildSpec {
  name: string               // kunci di nilai form
  label: string
  table: string
  fk: string
  kind: 'rows' | 'ids'
  fields?: Field[]           // kind rows
  refColumn?: string         // kind ids: kolom referensi
  addLabel?: string
}

export interface ColumnSpec { key: string; label: string; kind?: 'text' | 'image' | 'money' | 'date' | 'bool' | 'relation' }

export interface ModuleConfig {
  key: string                // segmen URL /admin/<key>
  permission: string         // kode modul permission
  table: string
  label: string
  singular: string
  icon: string               // nama ikon lucide
  titleField: string
  columns: ColumnSpec[]
  fields: Field[]
  children?: ChildSpec[]
  searchColumns: string[]
  orderBy?: { column: string; ascending?: boolean }
  hasStatus?: boolean        // default true
  softDelete?: boolean       // default true
  publicPath?: string        // template, mis. /destinasi/{slug}
  description?: string
}
