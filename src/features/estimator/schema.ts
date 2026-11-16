import { z } from 'zod'

/**
 * Kalkulator estimasi biaya. Disimpan sebagai satu nilai jsonb di website_settings (key `cost_calculators`)
 * dan diedit dari Dashboard → Estimasi Biaya. Harga dalam rupiah per peserta.
 */
export const ESTIMATOR_SETTING_KEY = 'cost_calculators'

const text = (max: number) => z.string().trim().max(max)
const rupiah = z.number().int().min(0).max(1_000_000_000)
const priced = z.object({ label: text(120).min(1), price: rupiah })

export const estimatorSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{1,60}$/, 'Slug hanya huruf kecil, angka, dan tanda hubung.'),
  title: text(120).min(1),
  description: text(600).default(''),
  audiences: z.array(text(120).min(1)).max(30).default([]),
  themeLabel: text(60).default(''),
  themes: z.array(text(120).min(1)).max(30).default([]),
  packageLabel: text(60).default(''),
  packages: z.array(priced).max(20).default([]),
  tiers: z.array(z.object({ min: z.number().int().min(1).max(100_000), max: z.number().int().min(1).max(100_000), price: rupiah }))
    .min(1, 'Minimal satu tarif peserta.').max(30)
    .refine((t) => t.every((r) => r.min <= r.max), 'Batas bawah peserta tidak boleh melebihi batas atas.'),
  addonsLabel: text(60).default(''),
  addons: z.array(priced).max(40).default([]),
  /** Fasilitas yang sudah termasuk dalam harga, dan bonus gratis (tanpa biaya tambahan). */
  includesLabel: text(80).default(''),
  includes: z.array(text(160).min(1)).max(40).default([]),
  bonuses: z.array(text(160).min(1)).max(40).default([]),
  note: text(600).default(''),
})
export const estimatorsSchema = z.array(estimatorSchema).max(10)
  .refine((list) => new Set(list.map((c) => c.slug)).size === list.length, 'Slug kalkulator harus unik.')

export type Estimator = z.infer<typeof estimatorSchema>

/** Tarif per peserta untuk jumlah peserta tertentu, atau alasan bila di luar rentang. */
export function findTier(c: Estimator, participants: number) {
  const tiers = [...c.tiers].sort((a, b) => a.min - b.min)
  if (!Number.isFinite(participants) || participants <= 0) return { tier: null, reason: 'empty' as const }
  const tier = tiers.find((t) => participants >= t.min && participants <= t.max)
  if (tier) return { tier, reason: null }
  if (participants < tiers[0].min) return { tier: null, reason: 'below' as const, min: tiers[0].min }
  if (participants > tiers[tiers.length - 1].max) return { tier: null, reason: 'above' as const, max: tiers[tiers.length - 1].max }
  return { tier: null, reason: 'gap' as const }
}

const NOTE = 'Angka ini estimasi awal per peserta. Harga final, jadwal, dan ketersediaan dikonfirmasi oleh tim pengelola.'
const AUDIENCES_LIVE_IN = ['Sekolah TK', 'Sekolah SD', 'Sekolah SMP', 'Sekolah SMA', 'Sekolah Non Formal', 'Kampus', 'Komunitas', 'Lembaga', 'Travel Agent', 'Umum']
const BONUSES = ['Welcome drink', 'Sambutan tarian khas Cibiru Wetan', 'File foto dan video teaser (maks. 3 menit) untuk YouTube/Instagram', 'Vodcast (testimoni)']
const liveInIncludes = (stay: string) => [
  'Biaya parkir (big bus/medium bus)', 'Pengawalan dari parkiran bus ke desa wisata', 'Mobera (mobil rakyat)',
  '1x makan malam', '2x makan siang', '1x sarapan pagi', '6 atraksi kegiatan wisata', stay,
  'Ambulans 24 jam', 'P3K', 'Pemandu lokal 24 jam',
]
const SOUVENIRS = [
  { label: 'Jersey Wisata Dewasa', price: 150000 }, { label: 'Jersey Wisata Anak (TK–SD)', price: 120000 },
  { label: 'Gantungan Kunci / Pin', price: 20000 }, { label: 'Topi', price: 100000 },
  { label: 'T-shirt Wisata Dewasa', price: 100000 }, { label: 'T-shirt Wisata Anak (TK/SD)', price: 80000 },
  { label: 'Buku Saku + Pulpen', price: 30000 }, { label: 'Syal', price: 30000 },
  { label: 'Gelas Cangkir', price: 20000 }, { label: 'Piring + Sendok + Garpu', price: 50000 },
]

/** Tarif bawaan — disalin dari kalkulator situs lama desawisata-cibiruwetan.com (November 2026). */
export const DEFAULT_ESTIMATORS: Estimator[] = [
  {
    slug: 'wisata-edukasi',
    title: 'Paket Wisata Edukasi',
    description: 'Studi tur dan studi komparatif untuk pemerintah desa, sekolah, kampus, dan lembaga. Hitung estimasi biaya kunjungan Anda, lalu diskusikan dengan tim kami.',
    audiences: ['Pemerintah Desa/Kecamatan/Kabupaten/Provinsi', 'Sekolah', 'Lembaga Masyarakat', 'Perguruan Tinggi', 'Umum / Travel Agent'],
    themeLabel: 'Tema kunjungan',
    themes: ['Tata Kelola Pemerintahan Desa', 'Wisata Edukasi Sekolah', 'Desa Digital', 'Desa Anti Korupsi', 'Keterbukaan Informasi Publik', 'Peran PKK / LKD', 'Tata Laksana BPD'],
    packageLabel: '',
    packages: [],
    tiers: [
      { min: 10, max: 14, price: 1115000 }, { min: 15, max: 22, price: 755000 }, { min: 23, max: 34, price: 565000 },
      { min: 35, max: 45, price: 525000 }, { min: 46, max: 56, price: 455000 }, { min: 57, max: 67, price: 405000 },
      { min: 68, max: 88, price: 372000 }, { min: 89, max: 100, price: 342000 }, { min: 101, max: 200, price: 325000 },
      { min: 201, max: 300, price: 310000 },
    ],
    addonsLabel: 'Paket tambahan',
    addons: [{ label: 'Sakola Desa', price: 100000 }, { label: 'Culture Trip', price: 100000 }, { label: 'Ulin Industri', price: 100000 }, { label: 'Ulin Sampah', price: 100000 }],
    includesLabel: '',
    includes: [
      'Biaya parkir (big bus/medium bus)', 'Pengawalan dari parkiran bus ke desa (Bhabinsa dan Bhabinkamtibmas)',
      'Mobera (mobil rakyat) bila memakai big bus', '1x makan', '1x snack', 'Plakat', 'Bingkisan khas Cibiru Wetan',
      'Spanduk backdrop acara', 'SPJ/pemberkasan',
    ],
    bonuses: ['Kopi Manglayang (welcome drink)', ...BONUSES.slice(1)],
    note: NOTE,
  },
  {
    slug: 'live-in-homestay',
    title: 'Live In Homestay',
    description: 'Menginap di rumah warga dan ikut keseharian desa. Cocok untuk rombongan sekolah, kampus, dan komunitas.',
    audiences: AUDIENCES_LIVE_IN,
    themeLabel: '',
    themes: [],
    packageLabel: 'Jenis paket',
    packages: [{ label: 'Ngendong di Lembur (2 hari 1 malam)', price: 100000 }, { label: 'Ngumbara di Desa (3 hari 2 malam)', price: 150000 }],
    tiers: [
      { min: 20, max: 29, price: 980000 }, { min: 30, max: 39, price: 860000 }, { min: 40, max: 49, price: 800000 },
      { min: 50, max: 59, price: 765000 }, { min: 60, max: 69, price: 740000 }, { min: 70, max: 79, price: 725000 },
      { min: 80, max: 89, price: 710000 }, { min: 90, max: 99, price: 700000 }, { min: 100, max: 109, price: 695000 },
      { min: 110, max: 120, price: 685000 },
    ],
    addonsLabel: 'Perlengkapan & suvenir',
    addons: SOUVENIRS,
    includesLabel: 'Paket 2 hari 1 malam',
    includes: liveInIncludes('Homestay (tinggal bersama warga desa)'),
    bonuses: BONUSES,
    note: NOTE,
  },
  {
    slug: 'live-in-guesthouse',
    title: 'Live In Guesthouse',
    description: 'Paket menginap di guesthouse dengan kegiatan wisata desa.',
    audiences: AUDIENCES_LIVE_IN,
    themeLabel: '',
    themes: [],
    packageLabel: 'Jenis paket',
    packages: [{ label: 'Ngendong di Lembur', price: 0 }, { label: 'Ngaleuweung di Manglayang', price: 0 }],
    tiers: [{ min: 20, max: 29, price: 1215000 }, { min: 30, max: 39, price: 1150000 }, { min: 40, max: 50, price: 950000 }],
    addonsLabel: 'Perlengkapan & suvenir',
    addons: SOUVENIRS,
    includesLabel: 'Paket 2 hari 1 malam',
    includes: liveInIncludes('Menginap di guesthouse'),
    bonuses: BONUSES,
    note: NOTE,
  },
]

/** Baca nilai dari database; bila belum ada / rusak, pakai tarif bawaan. */
export function parseEstimators(value: unknown): Estimator[] {
  if (value == null) return DEFAULT_ESTIMATORS
  const parsed = estimatorsSchema.safeParse(value)
  return parsed.success ? parsed.data : DEFAULT_ESTIMATORS
}
