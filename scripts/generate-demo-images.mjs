// Membuat ilustrasi lanskap SVG sebagai gambar DEMO (pengganti foto sementara).
// Ganti dengan foto asli melalui dashboard admin. Jalankan: node scripts/generate-demo-images.mjs
import { writeFileSync, mkdirSync } from 'node:fs'
mkdirSync('public/demo', { recursive: true })
const W = 1600, H = 1000
let seed = 7
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
const hill = (base, amp, color, f, ph) => {
  let d = `M0 ${H}`
  for (let x = 0; x <= W; x += 40) d += ` L${x} ${(base + Math.sin(x / f + ph) * amp + Math.sin(x / (f * 2.3) + ph * 2) * amp * 0.5).toFixed(1)}`
  return `<path d="${d} L${W} ${H} Z" fill="${color}"/>`
}
const terraces = (y0, color, n) => Array.from({ length: n }, (_, i) =>
  `<path d="M0 ${y0 + i * 34} Q${W / 2} ${y0 + i * 34 - 26} ${W} ${y0 + i * 34 + 6} L${W} ${H} L0 ${H}Z" fill="${color}" opacity="${0.35 + i * 0.09}"/>`).join('')
const tree = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-4" y="0" width="8" height="46" fill="#3b2f22"/><circle cx="0" cy="-8" r="34" fill="${c}"/><circle cx="-22" cy="8" r="24" fill="${c}"/><circle cx="22" cy="8" r="24" fill="${c}"/></g>`
const hut = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-40" y="0" width="80" height="46" fill="#E9DFC8"/><path d="M-54 2 L0 -40 L54 2Z" fill="#8a5a3b"/><rect x="-8" y="16" width="16" height="30" fill="#6b4a33"/></g>`
const scenes = {
  'hero-sawah':      { sky: ['#F6E3B4', '#CFE3D0'], sun: [1180, 250, 90], layers: 'terrace', trees: 5, hut: true },
  'bukit-pagi':      { sky: ['#F2D7A6', '#B9D4C3'], sun: [420, 300, 70], layers: 'hills', trees: 3 },
  'sungai':          { sky: ['#D9ECE3', '#A8C9B5'], sun: [1300, 200, 60], layers: 'river', trees: 6 },
  'kebun':           { sky: ['#EAF1D8', '#C9DBA8'], sun: [800, 220, 80], layers: 'terrace', trees: 8 },
  'budaya':          { sky: ['#F4D9B0', '#E3B98A'], sun: [1200, 280, 100], layers: 'hills', trees: 2, hut: true },
  'kuliner':         { sky: ['#F8E7C7', '#E9C9A0'], sun: [300, 240, 70], layers: 'hills', trees: 2, hut: true },
  'homestay':        { sky: ['#DDEBE0', '#B5CFBE'], sun: [1250, 230, 70], layers: 'terrace', trees: 4, hut: true },
  'edukasi':         { sky: ['#E4EFD3', '#BCD6A0'], sun: [500, 260, 80], layers: 'terrace', trees: 6 },
  'umkm':            { sky: ['#F3E6CB', '#DCC7A0'], sun: [1100, 260, 60], layers: 'hills', trees: 3, hut: true },
  'berita':          { sky: ['#E3EDE6', '#A9C2B2'], sun: [900, 200, 70], layers: 'hills', trees: 4 },
}
for (const [name, s] of Object.entries(scenes)) {
  seed = name.length * 97
  let body = `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.sky[0]}"/><stop offset="1" stop-color="${s.sky[1]}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#g)"/>`
  body += `<circle cx="${s.sun[0]}" cy="${s.sun[1]}" r="${s.sun[2] * 1.9}" fill="#fff" opacity=".25"/><circle cx="${s.sun[0]}" cy="${s.sun[1]}" r="${s.sun[2]}" fill="#FFF4D6"/>`
  body += hill(560, 50, '#A8B88A', 260, 1) + hill(640, 55, '#7FA37E', 200, 2.4) + hill(720, 40, '#38765A', 170, 4)
  if (s.layers === 'terrace') body += terraces(740, '#2c6a4d', 6)
  if (s.layers === 'river') body += `<path d="M700 ${H} C760 800 520 760 760 680 S1100 620 1000 560 L1100 560 C1240 640 900 700 980 780 S1100 900 1200 ${H}Z" fill="#9CC9D6" opacity=".9"/>`
  body += hill(850, 30, '#174C3C', 240, 0.5)
  for (let i = 0; i < s.trees; i++) body += tree(120 + rnd() * 1360, 700 + rnd() * 180, 0.7 + rnd() * 0.9, ['#174C3C', '#2c6a4d', '#38765A'][i % 3])
  if (s.hut) body += hut(760 + rnd() * 300, 760, 1.3)
  writeFileSync(`public/demo/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">${body}</svg>`)
}
console.log('selesai:', Object.keys(scenes).length, 'gambar demo')
