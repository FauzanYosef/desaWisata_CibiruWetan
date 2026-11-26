import { z } from 'zod'

/** Folder penyimpanan privat "office" → modul izin (sama dengan office_folder_module() di database). */
export const OFFICE_FOLDERS = {
  aset: 'assets', pembelian: 'purchases', 'surat-masuk': 'incoming_letters', 'surat-keluar': 'outgoing_letters',
  arsip: 'archives', notulen: 'meetings', pengurus: 'members',
} as const
export type OfficeFolder = keyof typeof OFFICE_FOLDERS
export const officeFile = (path: string) => `/api/office-file?path=${encodeURIComponent(path)}`

type Variant = 'default' | 'sand' | 'sage' | 'outline' | 'draft' | 'review' | 'published' | 'archived' | 'danger' | 'demo'
type StatusMap = Record<string, { label: string; variant: Variant }>

export const ASSET_CONDITIONS: StatusMap = {
  baik: { label: 'Baik', variant: 'published' }, rusak_ringan: { label: 'Rusak ringan', variant: 'review' },
  rusak_berat: { label: 'Rusak berat', variant: 'danger' }, hilang: { label: 'Hilang', variant: 'archived' },
}

export const PURCHASE_STATUS: StatusMap = {
  diajukan: { label: 'Menunggu persetujuan', variant: 'review' },
  disetujui: { label: 'Disetujui · menunggu pembayaran', variant: 'sage' },
  ditolak: { label: 'Ditolak', variant: 'danger' },
  dibayar: { label: 'Dibayar · menunggu barang', variant: 'default' },
  diterima: { label: 'Barang diterima', variant: 'published' },
  dibatalkan: { label: 'Dibatalkan', variant: 'archived' },
}
export const PURCHASE_METHODS = { online: 'Online', offline: 'Offline' } as const

export const LETTER_NATURE: StatusMap = {
  biasa: { label: 'Biasa', variant: 'outline' }, penting: { label: 'Penting', variant: 'review' },
  segera: { label: 'Segera', variant: 'danger' }, rahasia: { label: 'Rahasia', variant: 'demo' },
}
export const INCOMING_STATUS: StatusMap = {
  menunggu: { label: 'Menunggu disposisi', variant: 'review' }, didisposisikan: { label: 'Didisposisikan', variant: 'sage' },
  proses: { label: 'Diproses', variant: 'default' }, selesai: { label: 'Selesai', variant: 'published' }, arsip: { label: 'Arsip', variant: 'archived' },
}
export const INCOMING_CATEGORIES = ['Undangan', 'Pemberitahuan', 'Permohonan', 'Kerja sama', 'Kunjungan', 'Keuangan', 'Lainnya']
export const DISPOSITION_STATUS: StatusMap = {
  didisposisikan: { label: 'Belum ditindaklanjuti', variant: 'review' }, proses: { label: 'Diproses', variant: 'default' }, selesai: { label: 'Selesai', variant: 'published' },
}

export const OUTGOING_KINDS = {
  undangan: 'Undangan', pemberitahuan: 'Pemberitahuan', permohonan: 'Permohonan', keterangan: 'Keterangan',
  keputusan: 'Keputusan', balasan: 'Balasan', lainnya: 'Lainnya',
} as const
export const OUTGOING_STATUS: StatusMap = {
  draft: { label: 'Draft', variant: 'draft' }, menunggu: { label: 'Menunggu persetujuan', variant: 'review' },
  disetujui: { label: 'Disetujui', variant: 'sage' }, ditandatangani: { label: 'Ditandatangani', variant: 'default' },
  dikirim: { label: 'Dikirim', variant: 'published' }, arsip: { label: 'Arsip', variant: 'archived' }, dibatalkan: { label: 'Dibatalkan', variant: 'archived' },
}
/** Urutan alur surat keluar (Spesifikasi SMDW §6) */
export const OUTGOING_FLOW = ['draft', 'menunggu', 'disetujui', 'ditandatangani', 'dikirim', 'arsip'] as const
export const SENT_VIA = ['Email', 'WhatsApp', 'Diantar langsung', 'Kurir', 'Pos']

export interface OutgoingDraft {
  id?: string; recipient: string; recipient_address: string; subject: string; kind: string; letter_date: string; attachment_note: string
  body: string; signer_name: string; signer_title: string; draft_path: string
}
export const blankOutgoing = (): OutgoingDraft => ({
  recipient: '', recipient_address: '', subject: '', kind: 'pemberitahuan', letter_date: '', attachment_note: '', body: '', signer_name: '', signer_title: 'Ketua', draft_path: '',
})

export const ARCHIVE_CATEGORIES = {
  sk: 'SK', adart: 'AD/ART', legalitas: 'Legalitas', mou: 'MoU / Kerja sama', sop: 'SOP', proposal: 'Proposal',
  lpj: 'LPJ', perizinan: 'Perizinan', profil: 'Profil', lainnya: 'Lainnya',
} as const
export const ARCHIVE_ACCESS = { internal: 'Internal pengurus', terbatas: 'Terbatas (Sekretaris & Pimpinan)' } as const

export const MEMBER_STATUS = { aktif: 'Aktif', nonaktif: 'Tidak aktif' } as const

// ------------------------------------------------------------------ validasi
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal tidak valid')
const optDate = z.union([date, z.literal('')]).optional()
const text = (max: number) => z.string().trim().max(max)
const path = z.string().trim().max(300).optional()
/** ID baris/akun: format GUID umum (akun Auth lama atau impor bisa bukan UUID v4) */
const id = z.guid('ID tidak valid')
const optUuid = z.union([id, z.literal('')]).optional()
const money = (msg = 'Nominal harus lebih dari 0') => z.coerce.number().int('Nominal harus bilangan bulat').min(1, msg).max(99_999_999_999)

export const assetSchema = z.object({
  id: id.optional(), category_id: z.guid('Pilih kategori'), name: z.string().trim().min(2, 'Isi nama aset').max(160),
  year: z.union([z.coerce.number().int().min(1900).max(2100), z.literal('')]).optional(), acquired_date: optDate,
  acquisition_cost: z.coerce.number().int().min(0).max(99_999_999_999).default(0),
  condition: z.enum(['baik', 'rusak_ringan', 'rusak_berat', 'hilang']), location: text(160).optional(), notes: text(2000).optional(), photo_path: path,
})
export const categorySchema = z.object({
  id: id.optional(), code: z.string().trim().toUpperCase().regex(/^[A-Z]{1,3}$/, 'Kode 1–3 huruf'), name: z.string().trim().min(2).max(60), is_active: z.boolean().default(true),
})

export const purchaseSchema = z.object({
  id: id.optional(), category_id: optUuid, item_name: z.string().trim().min(2, 'Isi nama barang').max(160),
  qty: z.coerce.number().int().min(1).max(10000).default(1), est_price: money('Isi harga perkiraan'), method: z.enum(['online', 'offline']),
  description: text(2000).optional(), reason: z.string().trim().min(3, 'Isi alasan pengajuan').max(2000), reference: text(500).optional(), photo_path: path,
})
export const decisionSchema = z.object({ id: id, approve: z.boolean(), note: text(1000).optional() })
  .refine((d) => d.approve || (d.note ?? '').length >= 3, { message: 'Tuliskan alasan penolakan', path: ['note'] })
export const purchasePaySchema = z.object({ request_id: id, id: id, amount: money(), paid_at: date, account_id: id, proof_path: path })
export const receiveSchema = z.object({
  id: id, received_at: date, note: text(1000).optional(), register: z.boolean(),
  category_id: optUuid, asset_name: text(160).optional(), location: text(160).optional(),
})

export const incomingSchema = z.object({
  id: id.optional(), received_date: date, letter_number: text(120).optional(), letter_date: optDate,
  sender: z.string().trim().min(2, 'Isi asal surat').max(200), subject: z.string().trim().min(2, 'Isi perihal').max(300),
  category: text(60).optional(), nature: z.enum(['biasa', 'penting', 'segera', 'rahasia']), recipient: text(160).optional(),
  scan_path: path, notes: text(2000).optional(),
})
export const dispositionSchema = z.object({
  letter_id: id, instruction: z.string().trim().min(2, 'Isi instruksi').max(2000), assignee_id: optUuid,
  assignee_name: text(160).optional(), due_date: optDate,
}).refine((d) => d.assignee_id || (d.assignee_name ?? '').length >= 2, { message: 'Pilih atau tulis penerima disposisi', path: ['assignee_id'] })
export const followUpSchema = z.object({ id: id, status: z.enum(['didisposisikan', 'proses', 'selesai']), follow_up: text(2000).optional() })

export const outgoingSchema = z.object({
  id: id.optional(), recipient: z.string().trim().min(2, 'Isi tujuan surat').max(200), recipient_address: text(300).optional(),
  subject: z.string().trim().min(2, 'Isi perihal').max(300), kind: z.enum(['undangan', 'pemberitahuan', 'permohonan', 'keterangan', 'keputusan', 'balasan', 'lainnya']),
  letter_date: optDate, attachment_note: text(120).optional(), body: text(20000).optional(),
  signer_name: text(160).optional(), signer_title: text(160).optional(), draft_path: path,
})
export const outgoingStepSchema = z.discriminatedUnion('step', [
  z.object({ step: z.literal('submit') }),
  z.object({ step: z.literal('sign'), signed_path: path }),
  z.object({ step: z.literal('send'), sent_at: date, sent_via: text(60).optional(), sent_proof_path: path }),
  z.object({ step: z.literal('archive') }),
])

export const archiveSchema = z.object({
  id: id.optional(), doc_number: text(120).optional(), title: z.string().trim().min(2, 'Isi judul dokumen').max(200),
  category: z.enum(['sk', 'adart', 'legalitas', 'mou', 'sop', 'proposal', 'lpj', 'perizinan', 'profil', 'lainnya']),
  issued_date: optDate, valid_until: optDate, file_path: path, owner: text(160).optional(), access: z.enum(['internal', 'terbatas']), notes: text(2000).optional(),
}).refine((d) => !d.valid_until || !d.issued_date || d.valid_until >= d.issued_date, { message: 'Masa berlaku harus setelah tanggal terbit', path: ['valid_until'] })

const attendee = z.object({ name: z.string().trim().min(1).max(160), role: text(120).optional(), present: z.boolean().default(true) })
const action = z.object({ task: z.string().trim().min(1).max(500), pic: text(160).optional(), due: optDate, done: z.boolean().default(false) })
export const meetingSchema = z.object({
  id: id.optional(), title: z.string().trim().min(2, 'Isi nama rapat').max(200), held_at: z.string().min(10, 'Isi waktu rapat'),
  location: text(200).optional(), chair: text(160).optional(), agenda_id: optUuid,
  attendees: z.array(attendee).max(300), topics: text(10000).optional(), decisions: text(10000).optional(),
  actions: z.array(action).max(100), doc_path: path, notes: text(2000).optional(),
})
export type MeetingAttendee = z.infer<typeof attendee>
export type MeetingAction = z.infer<typeof action>

export const memberSchema = z.object({
  id: id.optional(), full_name: z.string().trim().min(2, 'Isi nama').max(160), position: z.string().trim().min(2, 'Isi jabatan').max(120),
  phone: text(30).optional(), address: text(300).optional(), joined_at: optDate, ended_at: optDate, status: z.enum(['aktif', 'nonaktif']),
  photo_path: path, doc_path: path, profile_id: optUuid, notes: text(2000).optional(), sort_order: z.coerce.number().int().min(0).max(999).default(0),
})

export const guestSchema = z.object({
  id: id.optional(), visit_date: date, name: z.string().trim().min(2, 'Isi nama tamu / rombongan').max(160),
  institution: text(160).optional(), city: text(80).optional(), phone: text(30).optional(),
  visitors: z.coerce.number().int().min(1).max(100000), purpose: text(500).optional(), notes: text(1000).optional(), invoice_id: optUuid,
})

export const deleteReasonSchema = z.string().trim().min(3, 'Alasan minimal 3 karakter').max(300)

/** Hari tersisa sampai tanggal (WIB, berbasis YYYY-MM-DD). Negatif = lewat. */
export function daysUntil(day: string, today: string) {
  return Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000)
}
