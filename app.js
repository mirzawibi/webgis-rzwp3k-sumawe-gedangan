// WebGIS RZWP3K Pesisir Sumbermanjing Wetan–Gedangan (PRD FINAL v2). ES module tanpa build tool.
// Semua angka, kode, dan warna dibaca dari data/ (hasil build_data.py); situs tidak menghitung analisis.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (n, d = 2) => (n == null ? '–' : Number(n).toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: d }));
const TAHAP = ['I', 'II', 'III', 'IV'];
const TCLS = { I: 't1', II: 't2', III: 't3', IV: 't4' };
const tahapOf = (y) => TAHAP[Math.min(3, Math.floor((y - 2026) / 5))];
const MOBILE = matchMedia('(max-width: 900px)').matches;
const COARSE = matchMedia('(pointer: coarse)').matches;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const D = {};                     // data
const ST = { mode: 'struktur', peran: 'ip', unsur: null, year: 2026, pm: 'mulai', f: {}, desaA: 'Tambakrejo', desaB: '', vis: {} };

// ------------------------------------------------------------------ data
async function j(p) { const r = await fetch('data/' + p); if (!r.ok) throw new Error(p + ' ' + r.status); return r.json(); }
async function loadData() {
  const [unsur, program, pal, stats, simpul, wisata] = await Promise.all(
    ['unsur.json', 'program.json', 'palette.json', 'stats.json', 'simpul.geojson', 'wisata.geojson'].map(j));
  Object.assign(D, { unsur: unsur.unsur, kelompok: unsur.kelompok, P: program, pal, stats, simpul, wisata });
  D.U = Object.fromEntries(D.unsur.map((u) => [u.key, u]));
  D.PR = Object.fromEntries(D.P.program.map((p) => [p.kode, p]));
  D.FIT = {};
  for (const u of D.unsur) for (const f of u.fitur) (D.FIT[f] ||= []).push(u.key);
  D.SIM = Object.fromEntries(D.simpul.features.map((f) => [f.properties.desa, f.properties]));
}
const C = (k) => D.pal.warna[k]?.hex || '#999999';
const palOf = (k) => D.pal.warna[k];
function palForFitur(f) {
  if (/^(PPP|TPI|KPP)/.test(f)) return 'Pelabuhan perikanan (PPP/TPI, KPP)';
  if (f === 'PEL') return 'Pelabuhan lokal (Sendangbiru)';
  if (f.startsWith('SIM:') || f.startsWith('D:')) { const s = D.SIM[f.slice(f.indexOf(':') + 1)]; return s ? 'Simpul ' + s.PERAN_IP : null; }
  const m = [[/^JLS/, 'Jalan arteri'], [/^KOL/, 'Jalan kolektor'], [/^TK\//, 'Titik kumpul / shelter'], [/^EVAK/, 'Jalur evakuasi'],
    [/^BTS/, 'Menara telekomunikasi'], [/^IRG/, 'Jaringan irigasi'], [/^KPU-PT-PD/, 'KPU-PT-PD'], [/^(KPU-PT-P|LAUT)$/, 'KPU-PT-P'],
    [/^AL-PL/, 'AL-PL'], [/KKP3K/, 'KK-PA-KKP3K'], [/^KK-PA-EM/, 'KK-PA-EM'], [/^KPU-W/, 'KPU-W'], [/^TK-LAUT/, 'Terumbu karang'],
    [/^SEM/, 'Sempadan pantai'], [/^MIG/, 'Alur migrasi'], [/^KPU-I/, 'Kawasan Peruntukan Industri'], [/^KPU-BD-T/, 'Kawasan Perikanan Budi Daya'],
    [/^KPU-G/, 'Pergaraman'], [/^CA$/, 'Cagar Alam'], [/^HK$/, 'Kawasan Pertahanan dan Keamanan'], [/^PNT:/, 'Destinasi pantai'],
    [/^PERM/, 'Kawasan Permukiman Perdesaan']];
  for (const [re, k] of m) if (re.test(f)) return k;
  return null;
}
const unsurPal = (u) => u.fitur.map(palForFitur).find(Boolean);
const shortName = (p, n = 92) => { const t = p.rincian || p.nama; const s = t.charAt(0).toUpperCase() + t.slice(1); return s.length > n ? s.slice(0, n - 1).replace(/\s\S*$/, '') + '…' : s; };
const mapLabel = (peta) => (peta === 'struktur' ? 'Struktur' : 'Pola');

// ------------------------------------------------------------------ pola/ikon kanvas
function addImg(map, name, size, draw) {
  if (map.hasImage(name)) return;
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); draw(x, size);
  map.addImage(name, x.getImageData(0, 0, size, size), { pixelRatio: 2 });
}
function hatch(x, s, col, lw, dir = 1) {
  x.strokeStyle = col; x.lineWidth = lw; x.beginPath();
  for (let k = -s; k <= 2 * s; k += s / 2) { if (dir > 0) { x.moveTo(k, s); x.lineTo(k + s, 0); } else { x.moveTo(k, 0); x.lineTo(k + s, s); } }
  x.stroke();
}
// ikon lingkaran berlambang: bentuk mengikuti legenda studio, warna dari palette.json (BUKU HITAM)
const GLYPH = {
  anchor: (x) => { x.beginPath(); x.arc(0, -7, 2.4, 0, 7); x.moveTo(0, -4.6); x.lineTo(0, 9); x.moveTo(-5, -1.5); x.lineTo(5, -1.5); x.moveTo(-8, 2.5); x.arc(0, 1, 8, Math.PI * .95, Math.PI * .05, true); x.stroke(); },
  fish: (x, fg, bg) => { x.beginPath(); x.ellipse(-1.5, 0, 7, 4.2, 0, 0, 7); x.moveTo(4.5, 0); x.lineTo(9.5, -4.5); x.lineTo(9.5, 4.5); x.closePath(); x.fill(); x.fillStyle = bg; x.beginPath(); x.arc(-5, -1, 1.1, 0, 7); x.fill(); },
  house: (x) => { x.beginPath(); x.moveTo(-8.5, 0); x.lineTo(0, -8); x.lineTo(8.5, 0); x.moveTo(-5.5, -2); x.lineTo(-5.5, 8); x.lineTo(5.5, 8); x.lineTo(5.5, -2); x.moveTo(-1.8, 8); x.lineTo(-1.8, 3); x.lineTo(1.8, 3); x.lineTo(1.8, 8); x.stroke(); },
  snow: (x) => { x.beginPath(); for (let a = 0; a < 3; a++) { const t = a * Math.PI / 3; x.moveTo(-9 * Math.cos(t), -9 * Math.sin(t)); x.lineTo(9 * Math.cos(t), 9 * Math.sin(t)); } x.stroke(); x.beginPath(); x.arc(0, 0, 2.2, 0, 7); x.fill(); },
  can: (x) => { x.beginPath(); x.ellipse(0, -6, 6, 2.2, 0, 0, 7); x.moveTo(-6, -6); x.lineTo(-6, 6); x.ellipse(0, 6, 6, 2.2, 0, Math.PI, 0, true); x.lineTo(6, -6); x.moveTo(-6, 0); x.ellipse(0, 0, 6, 2.2, 0, Math.PI, 0, true); x.stroke(); },
  box: (x) => { x.beginPath(); x.rect(-7.5, -3, 15, 10); x.moveTo(-7.5, -3); x.lineTo(-5, -8); x.lineTo(5, -8); x.lineTo(7.5, -3); x.moveTo(-3, 2); x.lineTo(3, 2); x.stroke(); },
  star: (x) => { x.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 4.2 : 9.5, t = -Math.PI / 2 + k * Math.PI / 5; x.lineTo(r * Math.cos(t), r * Math.sin(t)); } x.closePath(); x.fill(); },
  umbrella: (x) => { x.beginPath(); x.arc(0, 0, 9, Math.PI, 0); x.closePath(); x.fill(); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, 7); x.arc(-2, 7, 2, 0, Math.PI); x.stroke(); },
  diamond: (x) => { x.beginPath(); x.moveTo(0, -9); x.lineTo(9, 0); x.lineTo(0, 9); x.lineTo(-9, 0); x.closePath(); x.stroke(); x.beginPath(); x.moveTo(0, -4); x.lineTo(4, 0); x.lineTo(0, 4); x.lineTo(-4, 0); x.closePath(); x.fill(); },
  tower: (x) => { x.beginPath(); x.moveTo(-5, 9); x.lineTo(0, -4); x.lineTo(5, 9); x.moveTo(-2.6, 3); x.lineTo(2.6, 3); x.stroke(); x.beginPath(); x.arc(0, -5, 2, 0, 7); x.fill(); x.beginPath(); x.arc(0, -5, 6, -Math.PI * .8, -Math.PI * .2); x.moveTo(-6.5, -9); x.stroke(); },
};
const ICONS = () => ({
  'i-ppp': ['Pelabuhan perikanan (PPP/TPI, KPP)', 'anchor'], 'i-ppi': ['PPI / TPI', 'fish'],
  'i-pusat': ['Rencana pusat pertumbuhan (desa pengolahan ikan)', 'house'], 'i-beku': ['Industri pembekuan ikan', 'snow'],
  'i-kaleng': ['Industri pengalengan ikan', 'can'], 'i-sarana': ['Sarana produksi perikanan', 'box'],
  'i-knmp': ['KNMP (Kampung Nelayan Merah Putih)', 'star'], 'i-wis': ['Destinasi pantai', 'umbrella'],
  'i-grmpt': ['Pergaraman', 'diamond'], 'i-bts': ['Menara telekomunikasi', 'tower'],
});
const lightHex = (h) => { const n = parseInt(h.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 165; };
function drawIcon(x, s, key) {
  const [pk, g] = ICONS()[key]; const col = C(pk); const fg = lightHex(col) ? '#1F2933' : '#ffffff';
  x.fillStyle = col; x.strokeStyle = '#ffffff'; x.lineWidth = s / 13; x.beginPath(); x.arc(s / 2, s / 2, s / 2 - s / 20, 0, 7); x.fill(); x.stroke();
  x.save(); x.translate(s / 2, s / 2); x.scale(s / 32, s / 32); x.strokeStyle = fg; x.fillStyle = fg; x.lineWidth = 1.9; x.lineCap = 'round'; x.lineJoin = 'round';
  GLYPH[g](x, fg, col); x.restore();
}
const ICON_URL = {};
function iconSw(key) {
  if (!ICON_URL[key]) { const c = document.createElement('canvas'); c.width = c.height = 40; drawIcon(c.getContext('2d'), 40, key); ICON_URL[key] = c.toDataURL(); }
  return `<img class="swi" src="${ICON_URL[key]}" alt="" width="18" height="18">`;
}
function addPatterns(map) {
  for (const k of Object.keys(ICONS())) addImg(map, k, 44, (x, s) => drawIcon(x, s, k));
  addImg(map, 'p-al', 16, (x, s) => { x.fillStyle = '#000'; x.beginPath(); x.arc(s / 2, s / 2, 1.8, 0, 7); x.fill(); });
  addImg(map, 'p-kkp', 12, (x, s) => { x.fillStyle = C('KK-PA-KKP3K'); x.fillRect(0, 0, s, s); x.fillStyle = '#fff'; x.beginPath(); x.arc(s / 2, s / 2, 1.5, 0, 7); x.fill(); });
  addImg(map, 'p-kpp', 16, (x, s) => { x.fillStyle = 'rgba(255,255,255,.85)'; x.fillRect(0, 0, s, s); hatch(x, s, '#000', 1.6); });
  addImg(map, 'p-sem', 20, (x, s) => hatch(x, s, 'rgba(255,0,0,.4)', 1.6));
  addImg(map, 'p-tambak', 16, (x, s) => { x.fillStyle = C('Kawasan Perikanan Budi Daya'); x.fillRect(0, 0, s, s); hatch(x, s, '#6b7280', 1.2, -1); });
  addImg(map, 'p-garam', 16, (x, s) => { x.fillStyle = C('Pergaraman'); x.fillRect(0, 0, s, s); x.strokeStyle = '#6b7280'; x.lineWidth = 1.2; x.beginPath(); x.arc(s / 2, s / 2, 3.5, 0, 7); x.stroke(); });
  addImg(map, 'i-tri', 28, (x, s) => { x.fillStyle = C('Menara telekomunikasi'); x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(s / 2, 3); x.lineTo(s - 3, s - 4); x.lineTo(3, s - 4); x.closePath(); x.stroke(); x.fill(); });
  addImg(map, 'i-tk', 30, (x, s) => { x.fillStyle = C('Titik kumpul / shelter'); x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(3, 4); x.lineTo(s - 3, 4); x.lineTo(s / 2, s - 3); x.closePath(); x.stroke(); x.fill(); });
  addImg(map, 'i-pel', 32, (x, s) => { x.fillStyle = C('Pelabuhan lokal (Sendangbiru)'); x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(s / 2, 2); x.lineTo(s - 2, s / 2); x.lineTo(s / 2, s - 2); x.lineTo(2, s / 2); x.closePath(); x.stroke(); x.fill(); });
}

// ------------------------------------------------------------------ peta dasar & manajer peta (maks. 2 peta WebGL aktif)
const BASE = {
  version: 8,
  sources: { dasar: { type: 'raster', tileSize: 256, maxzoom: 16, attribution: 'Peta dasar: Esri, HERE, Garmin, © OpenStreetMap contributors',
    tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}'] } },
  layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#e3f0fa' } }, { id: 'dasar', type: 'raster', source: 'dasar', paint: { 'raster-opacity': .8 } }],
};
const MAPS = {}; const LAST = {};
const BUILDERS = {};
function ensureMap(id) {
  LAST[id] = performance.now();
  if (MAPS[id]) return MAPS[id];
  const live = Object.keys(MAPS);
  if (live.length >= 2) {      // lepas peta yang paling lama tidak dilihat
    const old = live.sort((a, b) => LAST[a] - LAST[b])[0];
    MAPS[old].remove(); delete MAPS[old];
    $$(`#box-${old} .maplibregl-marker`).forEach((m) => m.remove());
  }
  const b = D.stats.bbox_wilayah;
  const map = new maplibregl.Map({
    container: 'map-' + id, style: JSON.parse(JSON.stringify(BASE)), bounds: [[b[0], b[1]], [b[2], b[3]]], fitBoundsOptions: { padding: 20 },
    attributionControl: { compact: true }, cooperativeGestures: COARSE, maxZoom: 18, minZoom: 8, dragRotate: false, pitchWithRotate: false,
  });
  map.addControl(new maplibregl.NavigationControl({ showCompass: true, visualizePitch: false }), 'top-right');
  map.addControl(new maplibregl.ScaleControl({ unit: 'metric', maxWidth: 110 }), 'bottom-right');
  map.touchZoomRotate.disableRotation();
  MAPS[id] = map;
  const zc = () => $('#box-' + id).classList.toggle('zlo', map.getZoom() < 11.5);
  map.on('zoomend', zc); map.on('load', zc);
  map.on('load', () => { map.resize(); map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: 20, duration: 0 }); addPatterns(map); BUILDERS[id](map); });
  return map;
}
function src(map, name) { if (!map.getSource(name)) map.addSource(name, { type: 'geojson', data: 'data/' + name + '.geojson' }); }
const inList = (ids) => ['in', ['get', 'ID_FITUR'], ['literal', ids]];

// ------------------------------------------------------------------ konfigurasi lapisan #ruang
// grp: struktur | pola | common; t: kunci sakelar; leg: entri legenda [label, swatch, jenis]
function sw(kind, a, b) {
  if (kind === 'fill') return `<span class="sw" style="background:${a};${b ? `border-color:${b}` : ''}"></span>`;
  if (kind === 'line') return `<span class="sw line" style="border-top-color:${a};${b ? `border-top-style:${b}` : ''}"></span>`;
  if (kind === 'pt') return `<span class="sw pt" style="background:${a};${b ? `border:2px solid ${b}` : ''}"></span>`;
  if (kind === 'pat') return `<span class="sw" style="background:${a}"></span>`;
  return '';
}
const DOTS = (bg, fg) => `radial-gradient(${fg} 1.2px, transparent 1.4px) 0 0/6px 6px, ${bg}`;
const HATCH = (bg, fg) => `repeating-linear-gradient(45deg, ${fg} 0 1.5px, transparent 1.5px 5px), ${bg}`;
function toggles() {
  const T = [
    // struktur
    { t: 's-jangkar', grp: 'struktur', g: 'a', label: 'Simpul jangkar (desa + titik)', leg: () => [['Desa/simpul jangkar', sw('pt', C('Simpul jangkar'), '#fff'), 'pt']] },
    { t: 's-kpp', grp: 'struktur', g: 'a', label: 'Kawasan pelabuhan perikanan KPP/01–02 (baru, indikatif)', leg: () => [['KPP/01–02 (baru, indikatif)', sw('pat', HATCH('#fff', '#000')), 'fill']] },
    { t: 's-ppp', grp: 'struktur', g: 'a', label: 'Pelabuhan Perikanan Pantai (PPP)', leg: () => [['Pelabuhan Perikanan Pantai (PPP Pondokdadap, titik terkoreksi)', iconSw('i-ppp'), 'pt']] },
    { t: 's-ppi', grp: 'struktur', g: 'a', label: 'Pangkalan Pendaratan Ikan (PPI / TPI)', leg: () => [['Pangkalan Pendaratan Ikan (PPI / TPI Sendang Biru)', iconSw('i-ppi'), 'pt']] },
    { t: 's-pusat', grp: 'struktur', g: 'a', label: 'Rencana pusat pertumbuhan (4 desa pengolahan ikan)', leg: () => [['Rencana pusat pertumbuhan', iconSw('i-pusat'), 'pt']] },
    { t: 's-knmp', grp: 'struktur', g: 'a', label: 'KNMP (bersyarat, belum ada program)', leg: () => [['KNMP (Kampung Nelayan Merah Putih) — bersyarat', iconSw('i-knmp'), 'pt']] },
    { t: 's-pel', grp: 'struktur', g: 'a', label: 'Pelabuhan Sendangbiru (indikatif)', leg: () => [['Pelabuhan Sendangbiru (indikatif)', sw('pt', C('Pelabuhan lokal (Sendangbiru)')), 'pt']] },
    { t: 's-utama', grp: 'struktur', g: 'b', label: 'Simpul utama', leg: () => [['Desa/simpul utama', sw('pt', C('Simpul utama'), '#fff'), 'pt']] },
    { t: 's-pendukung', grp: 'struktur', g: 'c', label: 'Simpul pendukung', leg: () => [['Desa/simpul pendukung', sw('pt', C('Simpul pendukung'), '#fff'), 'pt']] },
    { t: 's-arteri', grp: 'struktur', g: 'd', label: 'Jalan arteri (JLS)', leg: () => [['Jalan arteri (JLS)', sw('line', C('Jalan arteri')), 'line']] },
    { t: 's-kolektor', grp: 'struktur', g: 'd', label: 'Jalan kolektor', leg: () => [['Jalan kolektor', sw('line', C('Jalan kolektor')), 'line']] },
    { t: 's-lokal', grp: 'struktur', g: 'd', label: 'Jalan lokal (zoom ≥ 12)', leg: () => [['Jalan lokal', sw('line', C('Jalan lokal')), 'line']] },
    { t: 's-lingk', grp: 'struktur', g: 'd', label: 'Jalan lingkungan (zoom ≥ 12)', leg: () => [['Jalan lingkungan', `<span class="sw line" style="border-top:2px solid ${C('Jalan lingkungan')}"></span>`, 'line']] },
    { t: 's-lain', grp: 'struktur', g: 'd', label: 'Jalan lain / belum terklasifikasi (zoom ≥ 12)', leg: () => [['Jalan lain / belum terklasifikasi', `<span class="sw line" style="border-top:2px dashed ${C('Jalan lain / belum terklasifikasi')}"></span>`, 'line']] },
    { t: 's-beku', grp: 'struktur', g: 'd', label: 'Industri pembekuan ikan', leg: () => [['Industri pembekuan ikan', iconSw('i-beku'), 'pt']] },
    { t: 's-kaleng', grp: 'struktur', g: 'd', label: 'Industri pengalengan ikan', leg: () => [['Industri pengalengan ikan', iconSw('i-kaleng'), 'pt']] },
    { t: 's-sarana', grp: 'struktur', g: 'd', label: 'Sarana produksi perikanan', leg: () => [['Sarana produksi perikanan', iconSw('i-sarana'), 'pt']] },
    { t: 's-evak', grp: 'struktur', g: 'e', label: 'Jalur evakuasi (indikatif)', leg: () => [['Jalur evakuasi (indikatif)', sw('line', C('Jalur evakuasi'), 'dashed'), 'line']] },
    { t: 's-tk', grp: 'struktur', g: 'e', label: 'Titik kumpul dan shelter', leg: () => [['Titik kumpul / shelter', sw('pt', C('Titik kumpul / shelter')), 'pt']] },
    { t: 's-wis', grp: 'struktur', g: 'f', label: 'Objek pariwisata pantai (14 lokasi)', leg: () => [['Objek pariwisata pantai (14 lokasi)', iconSw('i-wis'), 'pt']] },
    { t: 's-grmpt', grp: 'struktur', g: 'f', label: 'Lokasi pergaraman pesisir', leg: () => [['Lokasi pergaraman pesisir', iconSw('i-grmpt'), 'pt']] },
    { t: 's-bts', grp: 'struktur', g: 'f', label: 'Menara jaringan bergerak seluler (BTS)', leg: () => [['Menara jaringan bergerak seluler (BTS)', iconSw('i-bts'), 'pt']] },
    { t: 's-irg1', grp: 'struktur', g: 'f', label: 'Jaringan irigasi primer', leg: () => [['Jaringan irigasi primer', `<span class="sw line" style="border-top:3px solid ${C('Jaringan irigasi primer')}"></span>`, 'line']] },
    { t: 's-irg2', grp: 'struktur', g: 'f', label: 'Jaringan irigasi sekunder', leg: () => [['Jaringan irigasi sekunder', `<span class="sw line" style="border-top:2px dashed ${C('Jaringan irigasi sekunder')}"></span>`, 'line']] },
    { t: 's-irg3', grp: 'struktur', g: 'f', label: 'Jaringan irigasi tersier', leg: () => [['Jaringan irigasi tersier', `<span class="sw line" style="border-top:2px dotted ${C('Jaringan irigasi tersier')}"></span>`, 'line']] },
    { t: 's-sutr', grp: 'struktur', g: 'f', label: 'Jaringan listrik SUTR (zoom ≥ 12)', leg: () => [['Jaringan listrik SUTR', `<span class="sw line" style="border-top:2px dashed ${C('Jaringan listrik SUTR')}"></span>`, 'line']] },
    { t: 's-sempu', grp: 'struktur', g: 'f', label: 'Cagar Alam P. Sempu (bukan simpul)', leg: () => [['Cagar Alam P. Sempu (bukan simpul)', sw('fill', C('Cagar Alam (peta struktur/tahap)'), '#9e9e9e'), 'fill']] },
    // pola laut
    { t: 'l-ptp', grp: 'pola', g: 'laut', label: 'Perikanan tangkap pelagis KPU-PT-P', leg: () => [['Perikanan tangkap pelagis KPU-PT-P', sw('fill', C('KPU-PT-P')), 'fill']] },
    { t: 'l-ptpd', grp: 'pola', g: 'laut', label: 'Perikanan tangkap pelagis-demersal KPU-PT-PD', leg: () => [['Pelagis-demersal KPU-PT-PD', sw('fill', C('KPU-PT-PD')), 'fill']] },
    { t: 'l-al', grp: 'pola', g: 'laut', label: 'Alur pelayaran AL-PL', leg: () => [['Alur pelayaran AL-PL', sw('pat', DOTS('#fff', '#000')), 'fill']] },
    { t: 'l-kkp', grp: 'pola', g: 'laut', label: 'KKP3K/01–04', leg: () => [['KKP3K/01–04', sw('pat', DOTS(C('KK-PA-KKP3K'), '#fff')), 'fill']] },
    { t: 'l-em', grp: 'pola', g: 'laut', label: 'Ekosistem mangrove EM/01', leg: () => [['Ekosistem mangrove EM/01', sw('fill', C('KK-PA-EM'), '#fff'), 'fill']] },
    { t: 'l-w', grp: 'pola', g: 'laut', label: 'Zona pariwisata KPU-W/01–08', leg: () => [['Zona pariwisata KPU-W/01–08', sw('fill', C('KPU-W'), C('KPU-W tepi')), 'fill']] },
    { t: 'l-kar', grp: 'pola', g: 'laut', label: 'Terumbu karang', leg: () => [['Terumbu karang', sw('fill', C('Terumbu karang')), 'fill']] },
    { t: 'l-mig', grp: 'pola', g: 'laut', label: 'Alur migrasi penyu/tuna', leg: () => [['Alur migrasi penyu/tuna (Perda Jatim 1/2018, perlu pemutakhiran)', sw('fill', C('Alur migrasi') + '55', C('Alur migrasi')), 'fill']] },
    { t: 'l-sem', grp: 'pola', g: 'laut', label: 'Sempadan pantai 100 m', leg: () => [['Sempadan pantai 100 m', sw('pat', HATCH('#fff', 'rgba(255,0,0,.5)')), 'fill']] },
    // pola darat
    { t: 'd-rtrw', grp: 'pola', g: 'darat', label: 'Kelas pola ruang darat (RTRW)', leg: () => darLeg() },
    { t: 'd-kpp', grp: 'pola', g: 'darat', label: 'K. pelabuhan perikanan KPP/01–02 (baru)', leg: () => [['K. pelabuhan perikanan KPP/01–02 (baru, indikatif)', sw('pat', HATCH('#fff', '#000')), 'fill']] },
    { t: 'd-ind', grp: 'pola', g: 'darat', label: 'K. peruntukan industri KPU-I/02 (baru)', leg: () => [['K. peruntukan industri KPU-I/02 (baru)', sw('fill', C('Kawasan Peruntukan Industri')), 'fill']] },
    { t: 'd-bd', grp: 'pola', g: 'darat', label: 'Tambak KPU-BD-T/01, /02, /04 (baru)', leg: () => [['Tambak KPU-BD-T (baru)', sw('pat', HATCH(C('Kawasan Perikanan Budi Daya'), '#6b7280')), 'fill']] },
    { t: 'd-grm', grp: 'pola', g: 'darat', label: 'Pergaraman KPU-G/01–02 (baru)', leg: () => [['Pergaraman KPU-G/01–02 (baru)', sw('pat', `radial-gradient(circle, transparent 2px, #6b7280 2.5px, transparent 3px) 0 0/8px 8px, ${C('Pergaraman')}`), 'fill']] },
    // umum
    { t: 'c-12', grp: 'common', g: 'umum', label: 'Batas 12 mil, batas desa', leg: () => [['Batas kawasan laut 12 mil', sw('line', '#1f4e79', 'dashed'), 'line'], ['Batas desa', sw('line', '#78909c'), 'line']] },
  ];
  return T;
}
let TOG;
const HALF = ['Kawasan Hutan Produksi Tetap', 'Kawasan Perkebunan', 'Kawasan Perkebunan Rakyat', 'Kawasan Tanaman Pangan', 'Kawasan Hortikultura'];
function darLeg() {
  return Object.keys(D.stats.luas_darat_kelas).map((k) => [k.replace('Kawasan ', 'K. '), sw('fill', C(k) + (HALF.includes(k) ? '88' : '')), 'fill']);
}
const darMatch = () => ['match', ['get', 'NAMOBJ'], ...Object.keys(D.stats.luas_darat_kelas).flatMap((k) => [k, C(k)]), '#cccccc'];

function buildRuang(map) {
  ['batas', 'desa', 'pola_laut', 'karang', 'migrasi', 'sempadan', 'garam', 'tambak', 'industri', 'kpp', 'unsur_poligon', 'unsur_garis', 'unsur_titik',
    'jalan', 'telekom', 'irigasi', 'titik_kumpul', 'evakuasi_jalur', 'simpul', 'pelabuhan', 'ppp',
    'industri_titik', 'knmp', 'pariwisata_titik', 'pergaraman_titik', 'listrik'].forEach((n) => src(map, n));
  map.addSource('pola_darat', { type: 'geojson', data: 'data/pola_darat.geojson' });
  const L = (o) => map.addLayer(o);
  const K = ['get', 'KODE'];
  // --- pola darat
  L({ id: 'd-rtrw', type: 'fill', source: 'pola_darat', metadata: { t: 'd-rtrw', grp: 'pola' },
    paint: { 'fill-color': darMatch(), 'fill-opacity': ['match', ['get', 'NAMOBJ'], HALF, .5, .85] } });
  L({ id: 's-laut', type: 'fill', source: 'pola_laut', metadata: { grp: 'struktur', only: 'struktur' }, paint: { 'fill-color': C('Laut latar / batas 12 mil / garis pantai'), 'fill-opacity': .9 } });
  // --- struktur: desa peran
  L({ id: 's-desa', type: 'fill', source: 'desa', metadata: { grp: 'struktur', t: 'peran' }, paint: { 'fill-color': '#999', 'fill-opacity': .22 } });
  L({ id: 's-sempu', type: 'fill', source: 'pola_darat', filter: ['==', ['get', 'NAMOBJ'], 'Cagar Alam'], metadata: { t: 's-sempu', grp: 'struktur', only: 'struktur' },
    paint: { 'fill-color': C('Cagar Alam (peta struktur/tahap)'), 'fill-outline-color': '#9e9e9e' } });
  // --- pola laut
  L({ id: 'l-ptp', type: 'fill', source: 'pola_laut', filter: ['==', K, 'KPU-PT-P'], metadata: { t: 'l-ptp', grp: 'pola' }, paint: { 'fill-color': C('KPU-PT-P'), 'fill-opacity': .8 } });
  L({ id: 'l-ptpd', type: 'fill', source: 'pola_laut', filter: ['==', K, 'KPU-PT-PD'], metadata: { t: 'l-ptpd', grp: 'pola' }, paint: { 'fill-color': C('KPU-PT-PD'), 'fill-opacity': .85 } });
  L({ id: 'l-al', type: 'fill', source: 'pola_laut', filter: ['==', K, 'AL-PL'], metadata: { t: 'l-al', grp: 'pola' }, paint: { 'fill-pattern': 'p-al' } });
  L({ id: 'l-al-line', type: 'line', source: 'pola_laut', filter: ['==', K, 'AL-PL'], metadata: { t: 'l-al', grp: 'pola' }, paint: { 'line-color': '#000', 'line-width': .6 } });
  L({ id: 'l-kkp', type: 'fill', source: 'pola_laut', filter: ['in', 'KKP3K', K], metadata: { t: 'l-kkp', grp: 'pola' }, paint: { 'fill-pattern': 'p-kkp' } });
  L({ id: 'l-em', type: 'fill', source: 'pola_laut', filter: ['in', 'EM/', K], metadata: { t: 'l-em', grp: 'pola' }, paint: { 'fill-color': C('KK-PA-EM') } });
  L({ id: 'l-em-line', type: 'line', source: 'pola_laut', filter: ['in', 'EM/', K], metadata: { t: 'l-em', grp: 'pola' }, paint: { 'line-color': '#fff', 'line-width': 1.2 } });
  L({ id: 'l-kar', type: 'fill', source: 'karang', metadata: { t: 'l-kar', grp: 'pola' }, paint: { 'fill-color': C('Terumbu karang'), 'fill-opacity': .9 } });
  L({ id: 'l-w', type: 'fill', source: 'pola_laut', filter: ['in', 'KPU-W', K], metadata: { t: 'l-w', grp: 'pola' }, paint: { 'fill-color': C('KPU-W') } });
  L({ id: 'l-w-line', type: 'line', source: 'pola_laut', filter: ['in', 'KPU-W', K], metadata: { t: 'l-w', grp: 'pola' }, paint: { 'line-color': C('KPU-W tepi'), 'line-width': 1.3 } });
  L({ id: 'l-mig', type: 'fill', source: 'migrasi', metadata: { t: 'l-mig', grp: 'pola' }, paint: { 'fill-color': C('Alur migrasi'), 'fill-opacity': .3 } });
  L({ id: 'l-mig-line', type: 'line', source: 'migrasi', metadata: { t: 'l-mig', grp: 'pola' }, paint: { 'line-color': C('Alur migrasi'), 'line-width': 1 } });
  L({ id: 'l-sem', type: 'fill', source: 'sempadan', metadata: { t: 'l-sem', grp: 'pola' }, paint: { 'fill-pattern': 'p-sem' } });
  L({ id: 'l-sem-line', type: 'line', source: 'sempadan', metadata: { t: 'l-sem', grp: 'pola' }, paint: { 'line-color': C('Sempadan pantai'), 'line-width': .9 } });
  // --- pola darat baru
  L({ id: 'd-bd', type: 'fill', source: 'tambak', metadata: { t: 'd-bd', grp: 'pola' }, paint: { 'fill-pattern': 'p-tambak' } });
  L({ id: 'd-grm', type: 'fill', source: 'garam', metadata: { t: 'd-grm', grp: 'pola' }, paint: { 'fill-pattern': 'p-garam' } });
  L({ id: 'd-ind', type: 'fill', source: 'industri', metadata: { t: 'd-ind', grp: 'pola' }, paint: { 'fill-color': C('Kawasan Peruntukan Industri') } });
  // --- umum
  L({ id: 'c-desa', type: 'line', source: 'batas', filter: ['==', ['get', 'jenis'], 'desa'], metadata: { t: 'c-12', grp: 'common' }, paint: { 'line-color': '#78909c', 'line-width': .7 } });
  L({ id: 'c-pantai', type: 'line', source: 'batas', filter: ['==', ['get', 'jenis'], 'garis_pantai'], metadata: { grp: 'common' }, paint: { 'line-color': '#3c6e9f', 'line-width': .8 } });
  L({ id: 'c-12', type: 'line', source: 'batas', filter: ['==', ['get', 'jenis'], 'batas_12mil'], metadata: { t: 'c-12', grp: 'common' }, paint: { 'line-color': '#1f4e79', 'line-width': 1.2, 'line-dasharray': [4, 3] } });
  // --- struktur garis
  L({ id: 's-sutr', type: 'line', source: 'listrik', minzoom: 12, metadata: { t: 's-sutr', grp: 'struktur' }, paint: { 'line-color': C('Jaringan listrik SUTR'), 'line-width': 1, 'line-dasharray': [3, 2], 'line-offset': 2.5 } });
  for (const [kel, t, pk, w, dash] of [['Lingkungan', 's-lingk', 'Jalan lingkungan', .6, null], ['Belum Terklasifikasi', 's-lain', 'Jalan lain / belum terklasifikasi', .6, [3, 2]], ['Lokal', 's-lokal', 'Jalan lokal', .9, null]]) {
    L({ id: t, type: 'line', source: 'jalan', minzoom: 12, filter: ['==', ['get', 'Kelas'], kel], metadata: { t, grp: 'struktur' },
      paint: { 'line-color': C(pk), 'line-width': w, ...(dash ? { 'line-dasharray': dash } : {}) } });
  }
  for (const [o, t, pk, w, dash] of [['Tersier', 's-irg3', 'Jaringan irigasi tersier', .9, [1, 2]], ['Sekunder', 's-irg2', 'Jaringan irigasi sekunder', 1.2, [4, 2.5]], ['Primer', 's-irg1', 'Jaringan irigasi primer', 1.8, null]]) {
    L({ id: t, type: 'line', source: 'irigasi', filter: ['==', ['get', 'ORDE'], o], metadata: { t, grp: 'struktur' },
      layout: { 'line-cap': 'round' }, paint: { 'line-color': C(pk), 'line-width': w, ...(dash ? { 'line-dasharray': dash } : {}) } });
  }
  for (const [kel, t, w] of [['Kolektor', 's-kolektor', 2.4], ['Arteri', 's-arteri', 3.6]]) {
    L({ id: t + '-case', type: 'line', source: 'jalan', filter: ['==', ['get', 'Kelas'], kel], metadata: { t, grp: 'struktur' }, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#5d4037', 'line-width': w + 1.4 } });
    L({ id: t, type: 'line', source: 'jalan', filter: ['==', ['get', 'Kelas'], kel], metadata: { t, grp: 'struktur' }, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': C(kel === 'Arteri' ? 'Jalan arteri' : 'Jalan kolektor'), 'line-width': w } });
  }
  L({ id: 's-evak', type: 'line', source: 'evakuasi_jalur', metadata: { t: 's-evak', grp: 'struktur' }, paint: { 'line-color': C('Jalur evakuasi'), 'line-width': 2.4, 'line-dasharray': [2, 1.5] } });
  // --- KPP (struktur & pola)
  for (const [id, t, grp] of [['s-kpp', 's-kpp', 'struktur'], ['d-kpp', 'd-kpp', 'pola']]) {
    L({ id, type: 'fill', source: 'kpp', metadata: { t, grp }, paint: { 'fill-pattern': 'p-kpp' } });
    L({ id: id + '-line', type: 'line', source: 'kpp', metadata: { t, grp }, paint: { 'line-color': '#000', 'line-width': 1.4, 'line-dasharray': [3, 2] } });
  }
  // --- struktur titik
  const IC = (id, source, img, t, filter, size = .9) => L({ id, type: 'symbol', source, ...(filter ? { filter } : {}), metadata: { t, grp: 'struktur', info: 1 },
    layout: { 'icon-image': img, 'icon-allow-overlap': true, 'icon-size': size } });
  IC('s-bts', 'telekom', 'i-bts', 's-bts', null, .8);
  IC('s-wis', 'pariwisata_titik', 'i-wis', 's-wis');
  IC('s-grmpt', 'pergaraman_titik', 'i-grmpt', 's-grmpt');
  L({ id: 's-tk', type: 'symbol', source: 'titik_kumpul', metadata: { t: 's-tk', grp: 'struktur' }, layout: { 'icon-image': 'i-tk', 'icon-allow-overlap': true, 'icon-size': .85 } });
  const hier = ['get', 'PERAN_IP'];
  for (const [h, t] of [['pendukung', 's-pendukung'], ['utama', 's-utama'], ['jangkar', 's-jangkar']]) {
    L({ id: t, type: 'circle', source: 'simpul', filter: ['==', hier, h], metadata: { t, grp: 'struktur' },
      paint: { 'circle-color': C('Simpul ' + h), 'circle-radius': { jangkar: 9, utama: 7.5, pendukung: 6 }[h], 'circle-stroke-color': '#fff',
        'circle-stroke-width': 1.8, 'circle-opacity': ['match', ['get', 'STATUS'], 'indikatif', .75, 1] } });
  }
  IC('s-pusat', 'industri_titik', 'i-pusat', 's-pusat', ['==', ['get', 'KELAS'], 'pusat'], .95);
  for (const k of ['beku', 'kaleng', 'sarana']) IC('s-' + k, 'industri_titik', 'i-' + k, 's-' + k, ['==', ['get', 'KELAS'], k], .8);
  IC('s-ppi', 'unsur_titik', 'i-ppi', 's-ppi', ['==', ['get', 'ID_FITUR'], 'TPI']);
  IC('s-ppp', 'unsur_titik', 'i-ppp', 's-ppp', ['==', ['get', 'ID_FITUR'], 'PPP'], 1);
  IC('s-knmp', 'knmp', 'i-knmp', 's-knmp', null, 1.05);
  L({ id: 's-pel', type: 'symbol', source: 'pelabuhan', metadata: { t: 's-pel', grp: 'struktur' }, layout: { 'icon-image': 'i-pel', 'icon-allow-overlap': true, 'icon-size': .8 } });
  // --- sorotan + lapisan sentuh (transparan)
  L({ id: 'hl-fill', type: 'fill', source: 'unsur_poligon', filter: inList([]), paint: { 'fill-color': '#E76F51', 'fill-opacity': .18 } });
  L({ id: 'hl-line', type: 'line', source: 'unsur_poligon', filter: inList([]), paint: { 'line-color': '#E76F51', 'line-width': 3 } });
  L({ id: 'hl-gline', type: 'line', source: 'unsur_garis', filter: inList([]), paint: { 'line-color': '#E76F51', 'line-width': 6, 'line-opacity': .7 } });
  L({ id: 'hl-pt', type: 'circle', source: 'unsur_titik', filter: inList([]), paint: { 'circle-radius': 13, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': '#E76F51', 'circle-stroke-width': 3 } });
  L({ id: 'hit-poly', type: 'fill', source: 'unsur_poligon', paint: { 'fill-color': '#000', 'fill-opacity': 0 } });
  L({ id: 'hit-line', type: 'line', source: 'unsur_garis', paint: { 'line-color': '#000', 'line-opacity': 0, 'line-width': 12 } });
  L({ id: 'hit-pt', type: 'circle', source: 'unsur_titik', paint: { 'circle-radius': 12, 'circle-opacity': 0 } });

  map.on('click', (e) => onRuangClick(map, e));
  for (const l of ['hit-pt', 'hit-line', 'hit-poly']) {
    map.on('mouseenter', l, () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', l, () => { map.getCanvas().style.cursor = ''; });
  }
  addNumbers(map, 'ruang');
  addLabels(map);
  applyRuang();
  if (ST.unsur) highlight(ST.unsur);
  if (ST.d3) set3D(true);
}

// nomor unsur (penanda HTML) di titik yang sama dengan peta cetak
const NUM_MK = { ruang: [], program: [] };
function numEl(u, extra = '') {
  const b = document.createElement('button');
  b.className = 'num ' + (u.peta === 'struktur' ? 's' : 'p') + extra;
  b.textContent = u.no; b.type = 'button';
  b.setAttribute('aria-label', `${mapLabel(u.peta)} no. ${u.no}: ${u.nama}`);
  b.title = `${mapLabel(u.peta)} no. ${u.no}: ${u.nama}`;
  return b;
}
function addNumbers(map, id) {
  NUM_MK[id] = D.unsur.map((u) => {
    const el = numEl(u);
    el.addEventListener('click', (ev) => { ev.stopPropagation(); if (id === 'ruang') openUnsur(u.key); else openUnsurFromProgram(u.key); });
    const m = new maplibregl.Marker({ element: el }).setLngLat(u.titik_nomor).addTo(map);
    m._u = u; return m;
  });
}
const LBL_MK = [];
function addLabels(map) {
  LBL_MK.length = 0;
  for (const [d, v] of Object.entries(D.stats.desa)) {
    const el = document.createElement('div'); el.className = 'dlabel' + (D.SIM[d] ? ' simpul' : ''); el.textContent = d; el.dataset.desa = d;
    LBL_MK.push(new maplibregl.Marker({ element: el }).setLngLat(v.titik).addTo(map));
  }
  for (const z of D.stats.label_laut) {
    if (['AL-PL', 'KPU-PT-P'].includes(z.kode) || z.kode.startsWith('KPU-W') || z.kode.includes('KKP3K') || z.kode.includes('EM') || z.kode === 'KPU-PT-PD') {
      const el = document.createElement('div'); el.className = 'zlabel zl'; el.textContent = z.kode.replace('KK-PA-', '');
      LBL_MK.push(new maplibregl.Marker({ element: el, offset: [0, 14] }).setLngLat(z.titik).addTo(map));
    }
  }
}

function modeAllows(grp, only) {
  if (only && ST.mode !== only) return false;
  if (grp === 'common' || !grp) return true;
  return ST.mode === 'gabungan' || ST.mode === grp;
}
function applyRuang() {
  const map = MAPS.ruang; if (!map || !map.getLayer('hit-poly')) return;
  for (const l of map.getStyle().layers) {
    const md = l.metadata; if (!md) continue;
    let vis = modeAllows(md.grp, md.only) && (md.t === 'peran' ? ST.mode === 'struktur' : (ST.vis[md.t] !== false));
    map.setLayoutProperty(l.id, 'visibility', vis ? 'visible' : 'none');
  }
  // desa peran: versi IP (warna simpul) atau Bab VII (abu netral; kategori di label)
  const ip = ST.peran === 'ip';
  const expr = ['match', ['get', 'desa']];
  for (const [d, s] of Object.entries(D.SIM)) {
    const on = ST.vis['s-' + s.PERAN_IP] !== false;
    if (on) expr.push(d, ip ? C('Simpul ' + s.PERAN_IP) : '#607d8b');
  }
  expr.push('rgba(0,0,0,0)');
  map.setPaintProperty('s-desa', 'fill-color', expr.length > 3 ? expr : 'rgba(0,0,0,0)');
  map.setPaintProperty('s-desa', 'fill-opacity', ip ? .22 : .15);
  // lapisan sentuh: hanya fitur unsur pada peta aktif
  const ids = D.unsur.filter((u) => ST.mode === 'gabungan' || u.peta === ST.mode).flatMap((u) => u.fitur);
  for (const l of ['hit-poly', 'hit-line', 'hit-pt']) map.setFilter(l, inList(ids));
  NUM_MK.ruang.forEach((m) => { m.getElement().style.display = (ST.mode === 'gabungan' || m._u.peta === ST.mode) ? '' : 'none'; });
  $$('.zl').forEach((e) => { e.style.display = ST.mode === 'struktur' ? 'none' : ''; });
  LBL_MK.forEach((m) => {
    const el = m.getElement(); const d = el.dataset.desa; if (!d) return;
    const s = D.SIM[d];
    el.textContent = (ST.mode === 'struktur' && s) ? `${d} · ${ip ? s.PERAN_IP : (s.PERAN_B7 || 'data belum tersedia')}` : d;
  });
  $('#title-ruang').innerHTML = { struktur: 'Peta Struktur Ruang', pola: 'Peta Pola Ruang', gabungan: 'Peta Struktur dan Pola Ruang' }[ST.mode] +
    `<small>RZWP3K Kec. Sumbermanjing Wetan dan Gedangan · nomor = Peta IP cetak</small>`;
  renderInfo('ruang'); renderNumbers();
}

// ------------------------------------------------------------------ panel #ruang
function renderLayerPanel() {
  TOG = toggles();
  const sec = { a: '(a) ' + D.kelompok.a, b: '(b) ' + D.kelompok.b, c: '(c) ' + D.kelompok.c, d: '(d) ' + D.kelompok.d, e: '(e) ' + D.kelompok.e, f: '(f) ' + D.kelompok.f,
    laut: 'Pola laut', darat: 'Pola darat', umum: 'Batas' };
  let h = '', g0 = '', grp0 = '';
  for (const t of TOG) {
    const grp = t.grp === 'struktur' ? 'Struktur' : t.grp === 'pola' ? 'Pola' : '';
    if (!modeAllows(t.grp)) continue;
    if (grp && grp !== grp0) { h += `<h3>${grp}</h3>`; grp0 = grp; }
    if (t.g !== g0) { h += `<div class="grp">${esc(sec[t.g])}</div>`; g0 = t.g; }
    const leg = t.leg()[0];
    h += `<label class="lyr"><input type="checkbox" data-t="${t.t}" ${ST.vis[t.t] !== false ? 'checked' : ''}> ${t.t === 'd-rtrw' ? '' : leg[1]} ${esc(t.label)}</label>`;
  }
  $('#lyr-list').innerHTML = h;
  $$('#lyr-list input').forEach((i) => i.addEventListener('change', () => { ST.vis[i.dataset.t] = i.checked; applyRuang(); }));
  $('#peran-sw').style.display = ST.mode === 'pola' ? 'none' : '';
  $('#peran-src').textContent = ST.peran === 'ip'
    ? 'Sumber: Indikasi Program (Revisi Konsep).xlsx, Strategi 5–6. Kelompok belum memutuskan versi akhir.'
    : 'Sumber: Bab VII §7.1.3.5 (skor kelengkapan). Kategori tampil di label desa; warna netral karena kategori Bab VII tidak punya warna di sumber.';
}
function renderNonfisik() {
  const nf = D.P.program.filter((p) => p.PETA === 'nonfisik');
  $('#nf-drawer summary').textContent = `Program nonfisik / seluruh wilayah (${nf.length})`;
  $('#nf-list').innerHTML = TAHAP.map((t) => {
    const ps = nf.filter((p) => p.TAHAP_MULAI === t); if (!ps.length) return '';
    return `<div class="stage-row"><b class="chip ${TCLS[t]}">${t}</b><div>${ps.map((p) => `<button class="prog-link" data-p="${p.kode}"><code>${p.kode}</code>${esc(shortName(p, 70))}</button>`).join('')}</div></div>`;
  }).join('');
}
function renderNumbers() {
  const s = D.stats; const box = $('#num-box'); if (!box) return;
  const inView = D.P.program.filter((p) => p.PETA && (ST.mode === 'gabungan' ? p.PETA !== 'nonfisik' : p.PETA === ST.mode)).length;
  let h = `<p><b>${inView}</b> program bernomor di tampilan ini (${ST.mode}); ditambah 35 program nonfisik.</p>`;
  h += `<h4>Luas zona laut (ha, EPSG:32749)</h4><table class="t"><tr><th>Kode</th><th class="n">ha</th></tr>` +
    Object.entries(s.luas_laut).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n">${fmt(v)}</td></tr>`).join('') +
    `<tr><th>KPU-W total</th><th class="n">${fmt(s.luas_kpu_w_total)}</th></tr></table>`;
  h += `<h4>Komposisi pola ruang darat (ha)</h4><div class="chart" id="chart-darat" style="height:330px"></div>`;
  box.innerHTML = h;
  drawDaratChart($('#chart-darat'), s.luas_darat_kelas);
}
function drawDaratChart(el, obj) {
  const go = () => {
    if (!window.echarts || !el.isConnected) return;
    const ent = Object.entries(obj).sort((a, b) => a[1] - b[1]);
    const ch = echarts.getInstanceByDom(el) || echarts.init(el, null, { renderer: 'svg' });
    ch.setOption({ grid: { left: 150, right: 30, top: 6, bottom: 20 }, animation: !REDUCED, tooltip: { trigger: 'item', formatter: (p) => `${p.name}: ${fmt(p.value)} ha` },
      xAxis: { type: 'value', axisLabel: { fontSize: 10 } }, yAxis: { type: 'category', data: ent.map((e) => e[0].replace('Kawasan ', 'K. ')), axisLabel: { fontSize: 10, width: 140, overflow: 'truncate' } },
      series: [{ type: 'bar', data: ent.map((e) => ({ value: e[1], itemStyle: { color: C(e[0]) } })) }] });
  };
  if (window.echarts) go(); else window.addEventListener('load', go, { once: true });
}

// ------------------------------------------------------------------ info peta (legenda, lokasi, sumber)
function renderInfo(id) {
  const el = $('#info-' + id); if (!el) return;
  let leg = [];
  if (id === 'ruang') {
    for (const t of TOG || toggles()) if (modeAllows(t.grp) && ST.vis[t.t] !== false) leg.push(...t.leg());
    leg.push(['Nomor unsur Peta Struktur', '<span class="num s" style="width:20px;height:20px;font-size:10px">1</span>', 'pt'],
      ['Nomor unsur Peta Pola', '<span class="num p" style="width:20px;height:20px;font-size:10px">1</span>', 'pt']);
  } else if (id === 'program') {
    leg = [['Unsur dengan program aktif (garis tebal + lencana jumlah)', sw('line', '#E76F51'), 'line'], ['Unsur lain (diredupkan)', sw('fill', '#b0bec5'), 'fill'],
      ['Nomor unsur Struktur / Pola', '<span class="num s" style="width:20px;height:20px;font-size:10px">1</span><span class="num p" style="width:20px;height:20px;font-size:10px">1</span>', 'pt'],
      ['KNMP — program bersyarat, belum ada di Indikasi Program', iconSw('i-knmp'), 'pt']];
  } else if (id === 'risiko') {
    leg = [['Titik kumpul / shelter', sw('pt', C('Titik kumpul / shelter')), 'pt'], ['Simpul desa', sw('pt', C('Simpul utama'), '#fff'), 'pt'],
      ['Jalur evakuasi (indikatif)', sw('line', C('Jalur evakuasi'), 'dashed'), 'line'], ['Penyangga 500/1.000 m (indikatif)', sw('line', '#1F2933', 'dotted'), 'line'],
      ['Tsunami tinggi', sw('fill', C('Tsunami tinggi')), 'fill'], ['Tsunami sedang', sw('fill', C('Tsunami sedang')), 'fill'], ['Tsunami rendah', sw('fill', C('Tsunami rendah')), 'fill']];
  }
  const order = { pt: 0, line: 1, fill: 2 };
  leg.sort((a, b) => order[a[2]] - order[b[2]]);
  el.innerHTML = `<h4 style="margin-top:0">Legenda (hanya kelas yang tampil)</h4>${leg.map(([l, s]) => `<div class="leg-row">${s}<span>${esc(l)}</span></div>`).join('')}
    <h4>Peta</h4><p style="margin:0">Data EPSG:32749 (UTM 49S), tampilan Web Mercator. Arah utara: kompas kanan atas; skala batang kanan bawah.</p>
    <h4>Lokasi</h4><img src="data/lokasi.png" alt="Diagram lokasi: Kabupaten Malang di Jawa Timur, wilayah perencanaan merah" style="width:200px;height:auto">
    <h4>Sumber</h4><p style="margin:0">Peta IP rev02 (IP_Spasial.gpkg), BAHAN WEBGIS (RTRW Kab. Malang 2024), Data SHP Revisi, indeks bahaya SHP kelompok. Simbologi: palette.json (BUKU HITAM KKP 2016; legenda studio). Lapisan struktur: BAHAN WEBGIS/Strukturs (warna BUKU HITAM, bentuk ikon legenda studio).</p>`;
}

// ------------------------------------------------------------------ kartu unsur
function cardEl() { return $('#card-ruang'); }
function closeCard() { cardEl().classList.remove('open'); ST.unsur = null; highlight(null); saveHash(); }
function highlight(key) {
  const map = MAPS.ruang; const u = key && D.U[key];
  const ids = u ? u.fitur : [];
  if (map && map.getLayer('hl-fill')) ['hl-fill', 'hl-line', 'hl-gline', 'hl-pt'].forEach((l) => map.setFilter(l, inList(ids)));
  NUM_MK.ruang.forEach((m) => m.getElement().classList.toggle('on', !!u && m._u.key === key));
}
function progRows(codes) {
  return TAHAP.map((t) => {
    const ps = codes.filter((c) => D.PR[c].TAHAP_MULAI === t); if (!ps.length) return '';
    return `<div class="stage-row"><b class="chip ${TCLS[t]}">Th ${t}</b><div>${ps.map((c) => `<button class="prog-link" data-p="${c}"><code>${c}</code>${esc(shortName(D.PR[c], 80))}</button>`).join('')}</div></div>`;
  }).join('');
}
function openUnsur(key, { zoom = false, also = null } = {}) {
  const u = D.U[key]; if (!u) return;
  ST.unsur = key; saveHash();
  const pk = unsurPal(u); const pal = pk && palOf(pk);
  const ind = u.status === 'indikatif';
  const fitNames = u.kode_zona.length ? u.kode_zona.join(', ') : u.fitur.filter((f) => !f.startsWith('D:')).join(', ') || '–';
  const xr = u.rujukan_silang.map((x) => `<button class="xref" data-goto="${x.ke}">→ ${esc(x.teks)} — lihat Peta ${mapLabel(x.peta)} no. ${x.no}</button>`).join('');
  cardEl().innerHTML = `<button class="x" aria-label="Tutup kartu">×</button>
    <h3>${numEl(u).outerHTML}<span>${pal ? `<span class="sw" style="background:${pal.hex};margin:0 .35rem 0 0"></span>` : ''}${esc(u.nama)}</span></h3>
    <div>${ind ? '<span class="pill ind">indikatif</span>' : '<span class="pill ok">ada</span>'}${/menunggu/.test(u.nama) ? '<span class="pill wait">menunggu penetapan</span>' : ''}</div>
    <dl><dt>Peta</dt><dd>${mapLabel(u.peta)} ruang no. ${u.no}${u.kelompok ? ` · kelompok (${u.kelompok}) ${esc(u.kelompok_nama)}` : ''}</dd>
      <dt>Kode/fitur</dt><dd>${esc(fitNames)}</dd>
      ${u.luas_ha != null ? `<dt>Luas</dt><dd>${fmt(u.luas_ha)} ha (geometri, EPSG:32749)</dd>` : ''}
      ${u.panjang_km != null ? `<dt>Panjang</dt><dd>${fmt(u.panjang_km)} km</dd>` : ''}
      <dt>Desa</dt><dd>${esc(u.desa.join(', ') || '–')}</dd></dl>
    <h4 style="margin:.4rem 0 .1rem">Program di sini (${u.n_program})</h4>
    ${u.n_program ? progRows(u.program) : '<p style="font-size:.86rem;margin:.2rem 0">Tidak ada program bernomor di unsur ini; lihat rujukan silang.</p>'}
    ${xr ? `<h4 style="margin:.6rem 0 .1rem">Rujukan silang</h4>${xr}` : ''}
    ${also ? `<p style="font-size:.82rem;margin:.5rem 0 0">${also}</p>` : ''}
    <div class="src">Sumber: IP_Spasial.gpkg / Peta IP rev02 (fitur ${esc(u.fitur.join(', '))}).${pal ? ` Simbologi ${esc(pk)}: ${esc(pal.sumber)}${pal.rujukan ? ', ' + esc(pal.rujukan) : ''}.` : ''}</div>`;
  cardEl().classList.add('open');
  cardEl().scrollTop = 0;
  highlight(key);
  if (zoom && MAPS.ruang) {
    const b = u.bbox; MAPS.ruang.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: MOBILE ? 40 : { top: 60, bottom: 60, left: 60, right: 420 }, maxZoom: 15, duration: REDUCED ? 0 : 900 });
  }
}
function openChooser(keys, title, also) {
  if (keys.length === 1) return openUnsur(keys[0], { also });
  ST.unsur = null;
  cardEl().innerHTML = `<button class="x" aria-label="Tutup kartu">×</button><h3>${esc(title)}</h3><p style="font-size:.86rem">Fitur ini termasuk beberapa unsur. Pilih:</p>` +
    keys.map((k) => { const u = D.U[k]; return `<button class="xref" style="font-style:normal" data-open="${k}">${numEl(u).outerHTML.replace('class="num', 'style="display:inline-flex;vertical-align:middle;margin-right:.4rem" class="num')} ${esc(u.nama)}</button>`; }).join('') +
    (also ? `<p style="font-size:.82rem">${also}</p>` : '');
  cardEl().classList.add('open');
}
function onRuangClick(map, e) {
  const box = [[e.point.x - 4, e.point.y - 4], [e.point.x + 4, e.point.y + 4]];
  const hits = map.queryRenderedFeatures(box, { layers: ['hit-pt', 'hit-line', 'hit-poly'].filter((l) => map.getLayer(l)) });
  const dar = map.getLayer('d-rtrw') && map.getLayoutProperty('d-rtrw', 'visibility') !== 'none' ? map.queryRenderedFeatures(e.point, { layers: ['d-rtrw'] })[0] : null;
  const also = dar ? `Di titik ini: <b>${esc(dar.properties.NAMOBJ)}</b> (Desa ${esc(dar.properties.desa)}, ${fmt(dar.properties.LUAS_HA)} ha kelas ini di desa tsb).` : '';
  // urutkan: titik → garis → poligon terkecil
  const rank = (f) => (f.layer.id === 'hit-pt' ? 0 : f.layer.id === 'hit-line' ? 1 : 2) * 1e7 + (f.properties.LUAS_GEOM_HA || 0);
  hits.sort((a, b) => rank(a) - rank(b));
  const infoL = map.getStyle().layers.filter((l) => l.metadata?.info && map.getLayoutProperty(l.id, 'visibility') !== 'none').map((l) => l.id);
  const info = infoL.length ? map.queryRenderedFeatures([[e.point.x - 7, e.point.y - 7], [e.point.x + 7, e.point.y + 7]], { layers: infoL }) : [];
  const ptHit = hits.find((f) => f.layer.id === 'hit-pt' && (D.FIT[f.properties.ID_FITUR] || []).some((k) => ST.mode === 'gabungan' || D.U[k].peta === ST.mode));
  if (info.length && !ptHit && !['s-ppp', 's-ppi'].includes(info[0].layer.id)) return openInfoPoint(info[0], also);
  for (const f of hits) {
    const keys = (D.FIT[f.properties.ID_FITUR] || []).filter((k) => ST.mode === 'gabungan' || D.U[k].peta === ST.mode);
    if (keys.length) return openChooser(keys, f.properties.nama || f.properties.ID_FITUR, also);
  }
  if (dar) {
    ST.unsur = null; highlight(null);
    const pal = palOf(dar.properties.NAMOBJ);
    cardEl().innerHTML = `<button class="x" aria-label="Tutup kartu">×</button><h3><span class="sw" style="background:${C(dar.properties.NAMOBJ)}"></span>${esc(dar.properties.NAMOBJ)}</h3>
      <dl><dt>Desa</dt><dd>${esc(dar.properties.desa)}</dd><dt>Luas kelas di desa</dt><dd>${fmt(dar.properties.LUAS_HA)} ha</dd><dt>Status</dt><dd>RTRW Kab. Malang 2024 (pola ruang darat)</dd></dl>
      <p style="font-size:.84rem">Kelas pola ruang darat RTRW; bukan unsur bernomor Peta IP.</p>
      <div class="src">Sumber: BAHAN WEBGIS/Pola_Ruang_Darat.shp (dissolve per kelas per desa). Simbologi: ${esc(pal?.sumber || '')}.</div>`;
    cardEl().classList.add('open');
  }
}

const INFO_KELAS = { 's-pusat': 'Rencana pusat pertumbuhan (desa pengolahan ikan)', 's-beku': 'Industri pembekuan ikan', 's-kaleng': 'Industri pengalengan ikan',
  's-sarana': 'Sarana produksi perikanan', 's-wis': 'Objek pariwisata pantai', 's-grmpt': 'Lokasi pergaraman pesisir', 's-bts': 'Menara jaringan bergerak seluler (BTS)', 's-knmp': 'KNMP' };
const INFO_SRC = { 's-pusat': 'Industri_Perikanan.shp', 's-beku': 'Industri_Perikanan.shp', 's-kaleng': 'Industri_Perikanan.shp', 's-sarana': 'Industri_Perikanan.shp',
  's-wis': 'Pariwisata.shp', 's-grmpt': 'Pergaraman.shp', 's-bts': 'Jaringan_Telekomunikasi.shp', 's-knmp': 'KNMP.shp' };
function knmpHtml(p) {
  return `<div><span class="pill wait">bersyarat</span><span class="pill ind">belum ada program di IP</span></div>
    <dl><dt>Desa</dt><dd>${esc(p.desa)}</dd><dt>Indeks bahaya tsunami</dt><dd>${esc(p.TSUNAMI)} (Tsunami.shp kelompok; xlsx menyebut kelas risiko tinggi tsunami + likuefaksi — lihat PERTANYAAN.md)</dd>
      <dt>Data SHP</dt><dd>${esc(p.DATA_SHP)}</dd><dt>Rujukan</dt><dd>${esc(p.RUJUKAN)}</dd>
      <dt>Status</dt><dd>${esc(p.STATUS_KELOMPOK)}</dd><dt>Tindak lanjut</dt><dd>${esc(p.TINDAK_LANJUT)}</dd></dl>
    <h4 style="margin:.4rem 0 .1rem">Program di sini (0)</h4>
    <p style="font-size:.86rem;margin:.2rem 0">Indikasi Program tidak memuat program KNMP, sehingga jumlah program tetap 139. KNMP ditampilkan sebagai program bersyarat sampai kelompok memutuskan tindak lanjutnya.</p>`;
}
function openInfoPoint(f, also) {
  ST.unsur = null; highlight(null);
  const lid = f.layer.id; const p = f.properties; const key = f.layer.layout['icon-image'];
  const nama = p.Nama || p.nama || p.Name || p.NAMOBJ || INFO_KELAS[lid];
  const pk = ICONS()[key]?.[0]; const pal = pk && palOf(pk);
  cardEl().innerHTML = `<button class="x" aria-label="Tutup kartu">×</button><h3>${iconSw(key)}<span>${esc(nama)}</span></h3>` +
    (lid === 's-knmp' ? knmpHtml(p) : `<dl><dt>Jenis</dt><dd>${esc(INFO_KELAS[lid])}</dd>${p.desa ? `<dt>Desa</dt><dd>${esc(p.desa)}</dd>` : ''}${p.REMARK ? `<dt>Operator</dt><dd>${esc(p.REMARK)}</dd>` : ''}</dl>
      <p style="font-size:.84rem">Lapisan struktur ruang (BAHAN WEBGIS/Strukturs); bukan unsur bernomor Peta IP. Program terkait ada pada unsur bernomor di sekitarnya.</p>`) +
    (also ? `<p style="font-size:.82rem;margin:.5rem 0 0">${also}</p>` : '') +
    `<div class="src">Sumber: BAHAN WEBGIS/Strukturs/${INFO_SRC[lid]}${lid === 's-knmp' ? '; xlsx sheet Kesesuaian SHP no. 4' : ''}. Simbologi ${esc(pk || '')}: ${esc(pal?.sumber || '')}${pal?.rujukan ? ', ' + esc(pal.rujukan) : ''}.</div>`;
  cardEl().classList.add('open'); cardEl().scrollTop = 0;
}

// ------------------------------------------------------------------ #program
const FILTERS = [
  ['peta', 'Peta', () => [['struktur', 'Struktur'], ['pola', 'Pola'], ['nonfisik', 'Nonfisik']]],
  ['unsur', 'Unsur konsep', () => Object.keys(D.P.unsur_konsep).map((k) => [k, k])],
  ['strategi', 'Strategi', () => Object.keys(D.P.strategi).map((k) => [k, 'Strategi ' + k])],
  ['isu', 'Isu', () => Object.entries(D.P.isu).map(([k, v]) => [k, `${k} ${v}`])],
  ['kew', 'Kewenangan', () => [...new Set(D.P.program.map((p) => p.kewenangan))].filter(Boolean).sort().map((k) => [k, k])],
  ['prio', 'Prioritas USG', () => [...new Set(D.P.program.map((p) => String(p.prioritas)))].sort().map((k) => [k, 'Prioritas ' + k])],
  ['desa', 'Desa', () => Object.keys(D.stats.desa).sort().map((k) => [k, k])],
];
function passF(p) {
  const f = ST.f;
  if (f.peta && p.PETA !== f.peta) return false;
  if (f.unsur && p.unsur_konsep !== f.unsur) return false;
  if (f.strategi && String(p.strategi) !== f.strategi) return false;
  if (f.isu && !p.isu.includes(f.isu)) return false;
  if (f.kew && p.kewenangan !== f.kew) return false;
  if (f.prio && String(p.prioritas) !== f.prio) return false;
  if (f.desa && !D.stats.desa[f.desa].program.includes(p.kode)) return false;
  return true;
}
function isActive(p) {
  const y = ST.year;
  if (ST.pm === 'mulai') return p.TAHUN_AKTIF[0] === y;
  if (ST.pm === 'berjalan') return p.TAHUN_AKTIF.includes(y);
  return p.TAHAP_MULAI === tahapOf(y);
}
function initProgramUI() {
  $('#filters').innerHTML = FILTERS.map(([k, l, opts]) => `<label>${l}<select data-f="${k}"><option value="">Semua</option>${opts().map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</select></label>`).join('') +
    `<label>&nbsp;<button class="btn small line" id="f-reset">Atur ulang filter</button></label>`;
  $$('#filters select').forEach((s) => { s.value = ST.f[s.dataset.f] || ''; s.addEventListener('change', () => { ST.f[s.dataset.f] = s.value; updateProgram(true); }); });
  $('#f-reset').addEventListener('click', () => { ST.f = {}; $$('#filters select').forEach((s) => (s.value = '')); updateProgram(true); });
  const yr = $('#year');
  yr.value = ST.year;
  yr.addEventListener('input', () => { ST.year = +yr.value; updateProgram(); });
  $$('[data-pm]').forEach((b) => b.addEventListener('click', () => { ST.pm = b.dataset.pm; updateProgram(); }));
  let timer = null;
  $('#play').addEventListener('click', () => {
    if (timer) { clearInterval(timer); timer = null; $('#play').textContent = '▶ Putar'; return; }
    $('#play').textContent = '❚❚ Jeda';
    timer = setInterval(() => { ST.year = ST.year >= 2045 ? 2026 : ST.year + 1; yr.value = ST.year; updateProgram(); }, REDUCED ? 1800 : 1100);
  });
  // Gantt
  const yrs = Array.from({ length: 20 }, (_, i) => 2026 + i);
  let h = `<table class="gantt"><thead><tr><th style="text-align:left">Program (${D.P.program.length})</th>${yrs.map((y) => `<th title="${y}">${String(y).slice(2)}</th>`).join('')}</tr></thead><tbody>`;
  for (const p of D.P.program) {
    h += `<tr data-k="${p.kode}"><td class="name"><button data-p="${p.kode}"><code class="code">${p.kode}</code>${esc(shortName(p, 70))}</button>${p.prasyarat.map((q) => `<button class="wait-link" data-p="${q}" title="Menunggu prasyarat ${q}">⟵ ${q}</button>`).join('')}</td>` +
      yrs.map((y) => `<td class="yr" data-y="${y}">${p.TAHUN_AKTIF.includes(y) ? `<i style="background:var(--${TCLS[tahapOf(y)]})"></i>` : ''}</td>`).join('') + '</tr>';
  }
  $('#gantt-wrap').innerHTML = h + '</tbody></table>';
  updateProgram();
}
function updateProgram(filtersChanged) {
  $('#year-lbl').textContent = ST.year;
  $$('[data-pm]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.pm === ST.pm));
  const F = D.P.program.filter(passF);
  const A = F.filter(isActive);
  const by = (arr, k) => arr.reduce((o, p) => ((o[p[k]] = (o[p[k]] || 0) + 1), o), {});
  const ap = by(A, 'PETA'); const st = by(F, 'TAHAP_MULAI');
  const lbl = { mulai: `mulai tahun ${ST.year}`, berjalan: `berjalan tahun ${ST.year}`, tahap: `mulai pada Tahap ${tahapOf(ST.year)}` }[ST.pm];
  $('#sum-chips').innerHTML = `<b>${A.length}</b> program ${lbl} (struktur ${ap.struktur || 0} · pola ${ap.pola || 0} · nonfisik ${ap.nonfisik || 0}) dari ${F.length} sesuai filter.
    <span style="margin-left:.6rem">Mulai per tahap:</span> ${TAHAP.map((t) => `<span class="chip ${TCLS[t]}">${t}: ${st[t] || 0}</span>`).join('')}`;
  const act = new Set(A.map((p) => p.kode));
  const fs = new Set(F.map((p) => p.kode));
  $$('#gantt-wrap tbody tr').forEach((tr) => { tr.classList.toggle('off', !fs.has(tr.dataset.k)); tr.classList.toggle('hl', act.has(tr.dataset.k)); });
  $$('#gantt-wrap td.yr').forEach((td) => td.classList.toggle('now', +td.dataset.y === ST.year));
  // peta
  const cnt = {};
  for (const p of A) if (p.UNSUR_KEY) cnt[p.UNSUR_KEY] = (cnt[p.UNSUR_KEY] || 0) + 1;
  ST.act = cnt;
  $('#title-program small').textContent = `${Object.keys(cnt).length} unsur · ${A.filter((p) => p.PETA === 'nonfisik').length} program nonfisik tanpa unsur`;
  applyProgramMap();
  saveHash();
}
function buildProgram(map) {
  ['batas', 'pola_laut', 'desa', 'unsur_poligon', 'unsur_garis', 'unsur_titik'].forEach((n) => src(map, n));
  const L = (o) => map.addLayer(o);
  L({ id: 'p-laut', type: 'fill', source: 'pola_laut', paint: { 'fill-color': '#cfe3ee', 'fill-opacity': .6 } });
  L({ id: 'p-desa', type: 'fill', source: 'desa', paint: { 'fill-color': '#f3efe6', 'fill-opacity': .7 } });
  L({ id: 'p-dline', type: 'line', source: 'batas', filter: ['==', ['get', 'jenis'], 'desa'], paint: { 'line-color': '#90a4ae', 'line-width': .6 } });
  L({ id: 'p-12', type: 'line', source: 'batas', filter: ['==', ['get', 'jenis'], 'batas_12mil'], paint: { 'line-color': '#1f4e79', 'line-width': 1, 'line-dasharray': [4, 3] } });
  L({ id: 'u-dim', type: 'fill', source: 'unsur_poligon', paint: { 'fill-color': '#90a4ae', 'fill-opacity': .12 } });
  L({ id: 'u-act', type: 'fill', source: 'unsur_poligon', filter: inList([]), paint: { 'fill-color': '#E76F51', 'fill-opacity': .14 } });
  L({ id: 'u-act-line', type: 'line', source: 'unsur_poligon', filter: inList([]), paint: { 'line-color': '#E76F51', 'line-width': 3 } });
  L({ id: 'g-dim', type: 'line', source: 'unsur_garis', paint: { 'line-color': '#90a4ae', 'line-width': 1.2, 'line-opacity': .5 } });
  L({ id: 'g-act', type: 'line', source: 'unsur_garis', filter: inList([]), paint: { 'line-color': '#E76F51', 'line-width': 4.5 } });
  L({ id: 't-dim', type: 'circle', source: 'unsur_titik', paint: { 'circle-radius': 3.5, 'circle-color': '#90a4ae', 'circle-opacity': .5 } });
  L({ id: 't-act', type: 'circle', source: 'unsur_titik', filter: inList([]), paint: { 'circle-radius': 6, 'circle-color': '#fff', 'circle-stroke-color': '#E76F51', 'circle-stroke-width': 3 } });
  src(map, 'knmp');
  L({ id: 'p-knmp', type: 'symbol', source: 'knmp', layout: { 'icon-image': 'i-knmp', 'icon-allow-overlap': true, 'icon-size': 1 } });
  map.on('click', 'p-knmp', (e) => new maplibregl.Popup({ maxWidth: '300px' }).setLngLat(e.lngLat)
    .setHTML(`<b>${esc(e.features[0].properties.Nama)}</b><br>Program bersyarat (Bab IV); Indikasi Program belum memuat program KNMP, jadi tidak ikut mesin waktu. Lihat Kesesuaian SHP no. 4.`).addTo(map));
  map.on('mouseenter', 'p-knmp', () => { map.getCanvas().style.cursor = 'pointer'; });
  map.on('mouseleave', 'p-knmp', () => { map.getCanvas().style.cursor = ''; });
  addNumbers(map, 'program');
  applyProgramMap();
}
function applyProgramMap() {
  const map = MAPS.program; if (!map || !map.getLayer('u-act')) return;
  const cnt = ST.act || {};
  const ids = Object.keys(cnt).flatMap((k) => D.U[k].fitur);
  for (const l of ['u-act', 'u-act-line', 'g-act', 't-act']) map.setFilter(l, inList(ids));
  NUM_MK.program.forEach((m) => {
    const el = m.getElement(); const n = cnt[m._u.key];
    el.classList.toggle('dim', !n);
    el.querySelector('.cnt')?.remove();
    if (n) { const c = document.createElement('span'); c.className = 'cnt'; c.textContent = n; el.appendChild(c); }
    el.setAttribute('aria-label', `${mapLabel(m._u.peta)} no. ${m._u.no}: ${m._u.nama}${n ? ` — ${n} program aktif` : ''}`);
  });
}
function openUnsurFromProgram(key) {
  const u = D.U[key]; const cnt = ST.act?.[key] || 0;
  const act = u.program.filter((c) => isActive(D.PR[c]) && passF(D.PR[c]));
  openModal(`<h2 id="m-title" style="font-size:1.3rem">${numEl(u).outerHTML.replace('class="num', 'style="display:inline-flex;vertical-align:middle;margin-right:.4rem" class="num')}${esc(u.nama)}</h2>
    <p>${cnt} program aktif pada tampilan ini (${esc($('#sum-chips b')?.textContent || '')} total).</p>${act.map((c) => `<button class="prog-link" data-p="${c}"><code>${c}</code>${esc(shortName(D.PR[c], 110))}</button>`).join('')}
    <h3 style="margin-top:.8rem">Semua program unsur ini</h3>${progRows(u.program)}
    <p><button class="btn small line" data-goto="${key}">Lihat unsur di Peta ${mapLabel(u.peta)}</button></p>`);
}

// ------------------------------------------------------------------ kartu program (modal)
function openModal(html) { $('#m-body').innerHTML = html; $('#modal').classList.add('open'); $('#modal .x').focus(); }
function closeModal() { $('#modal').classList.remove('open'); }
function openProgram(k) {
  const p = D.PR[k]; if (!p) return;
  const u = p.UNSUR_KEY && D.U[p.UNSUR_KEY];
  const band = Array.from({ length: 20 }, (_, i) => 2026 + i).map((y) => `<i title="${y}" style="${p.TAHUN_AKTIF.includes(y) ? `background:var(--${TCLS[tahapOf(y)]})` : ''}"></i>`).join('');
  const strat = D.P.strategi[p.strategi] || '';
  openModal(`<p style="margin:0"><span class="chip ${TCLS[p.TAHAP_MULAI]}">Mulai Tahap ${p.TAHAP_MULAI} (${p.TAHUN_AKTIF[0]})</span>
      <span class="chip plain">${esc(p.PETA)}</span>${p.status_ruang && p.status_ruang !== 'nonfisik' ? `<span class="chip plain">ruang: ${esc(p.status_ruang)}</span>` : ''}</p>
    <h2 id="m-title" style="font-size:1.25rem;margin:.5rem 0 .2rem"><code class="code">${p.kode}</code>${esc(p.nomenklatur)}</h2>
    ${p.rincian ? `<p style="margin:.2rem 0 .6rem">${esc(p.rincian)}</p>` : ''}
    <div class="band">${band}</div><div class="band-lbl"><span>2026 · I</span><span>2031 · II</span><span>2036 · III</span><span>2041 · IV</span></div>
    <dl class="card" style="display:grid;position:static;box-shadow:none;padding:0;width:auto;max-height:none;grid-template-columns:max-content 1fr;gap:.2rem .8rem;font-size:.88rem">
      <dt>Lokasi</dt><dd>${esc(p.lokasi)}</dd><dt>Besaran</dt><dd>${esc(p.besaran)}</dd><dt>Sumber dana</dt><dd>${esc(p.dana)}</dd>
      <dt>Instansi</dt><dd>${esc(p.instansi)}</dd><dt>Kewenangan</dt><dd>${esc(p.kewenangan)}</dd>
      <dt>Kode Permendagri 90/2019</dt><dd>${esc(p.kode_nomenklatur)} · ${esc(p.program_nomenklatur)} · ${esc(p.sub_kegiatan)}</dd>
      <dt>Isu</dt><dd>${p.isu.map((i) => `${i} ${esc(D.P.isu[i] || '')}`).join('; ')}</dd>
      <dt>Strategi</dt><dd>${esc(strat)}</dd><dt>Unsur konsep</dt><dd>${esc(D.P.unsur_konsep[p.unsur_konsep] || p.unsur_konsep)}</dd>
      <dt>Rujukan ruang</dt><dd>${esc(p.rujukan)}</dd>
      <dt>Unsur peta</dt><dd>${u ? `Peta ${mapLabel(u.peta)} no. ${u.no} — ${esc(u.nama)}` : 'nonfisik / seluruh wilayah (tanpa simbol peta)'}${p.RUJUKAN_SILANG ? ` · rujukan silang: ${esc(p.RUJUKAN_SILANG)}` : ''}</dd>
    </dl>
    <h3 style="margin-top:.8rem">Skor U-S-G dan dasar tahapan</h3>
    <div class="usg"><span>U ${p.U}</span><span>S ${p.S}</span><span>G ${p.G}</span><span>Skor ${p.skor}</span><span>Prioritas ${esc(p.prioritas)}</span></div>
    <p style="margin:.2rem 0">${esc(p.dasar_tahapan)}</p>
    ${p.prasyarat.length ? `<p>Menunggu prasyarat: ${p.prasyarat.map((q) => `<button class="wait-link" data-p="${q}">${q}</button>`).join(' ')}</p>` : ''}
    <p style="margin-top:1rem">${u ? `<button class="btn small line" data-goto="${u.key}">Lihat di peta</button>` : '<span class="pill wait">Program nonfisik: tidak ada unsur di peta</span>'}</p>
    <div class="src">Sumber: Indikasi Program (Revisi Konsep).xlsx, sheet IP Berbasis Konsep; program_fitur.csv (Peta IP rev02).</div>`);
}
function gotoUnsur(key) {
  const u = D.U[key]; if (!u) return;
  closeModal();
  if (ST.mode !== 'gabungan' && ST.mode !== u.peta) setMode(u.peta);
  document.getElementById('ruang').scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth' });
  const go = () => openUnsur(key, { zoom: true });
  const m = ensureMap('ruang');
  if (m.getLayer('hit-poly')) go(); else m.once('idle', go);
}
function setMode(m) {
  ST.mode = m;
  $$('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === m));
  renderLayerPanel(); applyRuang();
  if (ST.unsur && !(m === 'gabungan' || D.U[ST.unsur].peta === m)) closeCard();
  saveHash();
}

// ------------------------------------------------------------------ #desa
function desaCard(d) {
  if (!d) return '';
  const v = D.stats.desa[d]; const s = D.SIM[d];
  const comp = D.stats.luas_darat_desa_kelas[d] || {};
  const tot = Object.values(comp).reduce((a, b) => a + b, 0) || 1;
  const ent = Object.entries(comp).sort((a, b) => b[1] - a[1]);
  const ts = D.stats.tsunami_desa_kelas[d] || {};
  const tk = v.titik_kumpul_terdekat;
  const progs = v.program.map((c) => D.PR[c]).filter(Boolean);
  return `<div class="desa-card"><h3 style="font-size:1.3rem">${esc(d)}</h3>
    <p style="margin:0 0 .5rem;color:var(--muted)">Kec. ${esc(v.kecamatan)} · ${fmt(v.luas_ha)} ha</p>
    <h4>Peran desa</h4>
    ${s ? `<p style="margin:.1rem 0"><b>Indikasi Program:</b> simpul ${esc(s.PERAN_IP)} — ${esc(s.PERAN_IP_KET)} <span class="pill ${s.STATUS === 'indikatif' ? 'ind' : 'ok'}">${esc(s.STATUS)}</span></p>
      <p style="margin:.1rem 0"><b>Bab VII:</b> ${esc(s.PERAN_B7 || 'data belum tersedia')}${s.SKOR_B7 != null ? ` (skor ${fmt(s.SKOR_B7)})` : ''}${s.ARAHAN_B7 ? ` — ${esc(s.ARAHAN_B7)}` : ''}</p>
      <p class="src" style="border:0;margin:0;padding:0">Sumber: ${esc(s.SUMBER_IP)}; ${esc(s.SUMBER_B7)}. Kelompok belum memutuskan versi.</p>`
      : '<p style="margin:.1rem 0">Bukan simpul desa dalam konsep (tidak ada peran simpul).</p>'}
    <h4>Komposisi pola ruang darat</h4>
    <div class="bar" role="img" aria-label="Komposisi pola ruang darat">${ent.map(([k, a]) => `<i title="${esc(k)} ${fmt(a)} ha" style="width:${(a / tot) * 100}%;background:${C(k)}"></i>`).join('')}</div>
    <table class="t">${ent.slice(0, 6).map(([k, a]) => `<tr><td><span class="sw" style="background:${C(k)}"></span> ${esc(k)}</td><td class="n">${fmt(a)} ha</td><td class="n">${fmt((a / tot) * 100, 1)}%</td></tr>`).join('')}</table>
    <h4>Zona laut di depannya</h4>
    <p>${v.zona_laut.length ? v.zona_laut.map((z) => { const k = (D.FIT[z] || []).find((x) => x.startsWith('P:')); return k ? `<button class="chip plain" data-goto="${k}">${esc(z)}</button>` : `<span class="chip plain">${esc(z)}</span>`; }).join('') : 'tidak ada (desa tidak berbatasan dengan zona laut)'}</p>
    <h4>Bahaya tsunami (luas kelas di desa)</h4>
    <p>${['tinggi', 'sedang', 'rendah'].map((k) => `<span class="chip" style="background:${C('Tsunami ' + k)};color:${k === 'rendah' ? '#1F2933' : '#fff'}">${k}: ${fmt(ts[k] || 0)} ha</span>`).join('')}</p>
    <h4>Titik kumpul terdekat</h4>
    <p>${esc(tk.kode)} — ${esc(tk.jenis)} · ${tk.jarak_m === 0 ? 'di dalam desa' : fmt(tk.jarak_m, 0) + ' m dari batas desa (garis lurus)'}</p>
    <h4>Program (${progs.length})</h4>
    <p style="font-size:.78rem;color:var(--muted);margin:0">Program yang unsurnya menyentuh desa ini atau lokasinya menyebut desa ini; 35 program nonfisik seluruh wilayah tidak dihitung.</p>
    ${progRows(progs.map((p) => p.kode))}</div>`;
}
function renderDesa() {
  const names = Object.keys(D.stats.desa).sort((a, b) => (!!D.SIM[b] - !!D.SIM[a]) || a.localeCompare(b));
  const opt = (sel, blank) => (blank ? '<option value="">(tidak ada)</option>' : '') + names.map((n) => `<option ${n === sel ? 'selected' : ''}>${n}</option>`).join('');
  $('#desa-a').innerHTML = opt(ST.desaA); $('#desa-b').innerHTML = opt(ST.desaB, true);
  const draw = () => { $('#desa-grid').innerHTML = desaCard(ST.desaA) + desaCard(ST.desaB); saveHash(); };
  $('#desa-a').onchange = (e) => { ST.desaA = e.target.value; draw(); };
  $('#desa-b').onchange = (e) => { ST.desaB = e.target.value; draw(); };
  draw();
}

// ------------------------------------------------------------------ #risiko
function buildRisiko(map) {
  ['krb_tsunami', 'batas', 'simpul', 'titik_kumpul', 'evakuasi_jalur', 'penyangga_tk', 'unsur_titik', 'pelabuhan'].forEach((n) => src(map, n));
  const L = (o) => map.addLayer(o);
  L({ id: 'r-ts', type: 'fill', source: 'krb_tsunami', paint: { 'fill-color': ['match', ['get', 'KELAS'], 'tinggi', C('Tsunami tinggi'), 'sedang', C('Tsunami sedang'), C('Tsunami rendah')], 'fill-opacity': .6 } });
  L({ id: 'r-desa', type: 'line', source: 'batas', filter: ['==', ['get', 'jenis'], 'desa'], paint: { 'line-color': '#607d8b', 'line-width': .7 } });
  L({ id: 'r-12', type: 'line', source: 'batas', filter: ['==', ['get', 'jenis'], 'garis_pantai'], paint: { 'line-color': '#3c6e9f', 'line-width': .8 } });
  L({ id: 'r-buf', type: 'line', source: 'penyangga_tk', paint: { 'line-color': '#1F2933', 'line-width': ['match', ['get', 'JARAK_M'], 500, 1.4, .9], 'line-dasharray': [1, 2] } });
  L({ id: 'r-ev', type: 'line', source: 'evakuasi_jalur', paint: { 'line-color': C('Jalur evakuasi'), 'line-width': 2.6, 'line-dasharray': [2, 1.5] } });
  L({ id: 'r-sim', type: 'circle', source: 'simpul', paint: { 'circle-color': ['match', ['get', 'PERAN_IP'], 'jangkar', C('Simpul jangkar'), 'utama', C('Simpul utama'), C('Simpul pendukung')], 'circle-radius': 6, 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } });
  L({ id: 'r-ppp', type: 'circle', source: 'unsur_titik', filter: inList(['PPP', 'TPI']), paint: { 'circle-color': '#000', 'circle-radius': 5, 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.8 } });
  L({ id: 'r-pel', type: 'symbol', source: 'pelabuhan', layout: { 'icon-image': 'i-pel', 'icon-size': .75, 'icon-allow-overlap': true } });
  L({ id: 'r-tk', type: 'symbol', source: 'titik_kumpul', layout: { 'icon-image': 'i-tk', 'icon-size': .9, 'icon-allow-overlap': true } });
  fetch('data/titik_kumpul.geojson').then((r) => r.json()).then((fc) => fc.features.forEach((f) => {
    const el = document.createElement('div'); el.className = 'tklabel'; el.textContent = f.properties.KODE;
    new maplibregl.Marker({ element: el, offset: [12, -10] }).setLngLat(f.geometry.coordinates).addTo(map);
  }));
  const pop = new maplibregl.Popup({ closeButton: true, maxWidth: '280px' });
  map.on('click', (e) => {
    const f = map.queryRenderedFeatures(e.point, { layers: ['r-tk', 'r-sim', 'r-ppp', 'r-ts'] })[0]; if (!f) return;
    const p = f.properties; let h = '';
    if (f.layer.id === 'r-tk') h = `<b>${esc(p.KODE)} — ${esc(p.JENIS)}</b><br>${esc(p.PANTAI)}<br><small>${esc(p.SUMBER)}</small>`;
    else if (f.layer.id === 'r-sim') h = `<b>Simpul ${esc(p.desa)}</b><br>Indikasi Program: ${esc(p.PERAN_IP)} · Bab VII: ${esc(p.PERAN_B7 || 'data belum tersedia')}`;
    else if (f.layer.id === 'r-ppp') h = `<b>${esc(p.nama)}</b>`;
    else h = `<b>Bahaya tsunami ${esc(p.KELAS)}</b><br>Desa ${esc(p.desa)}: ${fmt(p.LUAS_HA)} ha<br><small>${esc(p.SUMBER)}</small>`;
    pop.setLngLat(e.lngLat).setHTML(h).addTo(map);
  });
}
function renderRisikoPanel() {
  const s = D.stats; const tk = s.tsunami_kelas; const ex = s.keterpaparan_titik; const pm = s.keterpaparan_desa_pemukiman;
  const col = (k) => C('Tsunami ' + k);
  let h = `<h3>Luas kelas bahaya tsunami</h3><div class="kpi">${['tinggi', 'sedang', 'rendah'].map((k) => `<div style="background:${col(k)};color:${k === 'rendah' ? '#1F2933' : '#fff'}"><b>${fmt(tk[k] || 0, 0)}</b>ha ${k}</div>`).join('')}</div>
    <h3>Keterpaparan</h3><p style="font-size:.82rem;margin:.2rem 0">Permukiman (pola darat) di kelas: ${['tinggi', 'sedang', 'rendah'].map((k) => `${k} ${fmt(pm[k] || 0)} ha`).join(' · ')}</p>`;
  for (const k of ['tinggi', 'sedang', 'rendah', 'di luar']) if (ex[k]) h += `<p style="font-size:.82rem;margin:.3rem 0"><b>Titik di kelas ${k} (${ex[k].length}):</b> ${esc(ex[k].join('; '))}</p>`;
  h += `<h3>Per desa (ha)</h3><table class="t"><tr><th>Desa</th><th class="n">tinggi</th><th class="n">sedang</th><th class="n">rendah</th></tr>` +
    Object.entries(s.tsunami_desa_kelas).sort((a, b) => (b[1].tinggi || 0) - (a[1].tinggi || 0)).map(([d, v]) => `<tr><td>${esc(d)}</td><td class="n">${fmt(v.tinggi || 0)}</td><td class="n">${fmt(v.sedang || 0)}</td><td class="n">${fmt(v.rendah || 0)}</td></tr>`).join('') + '</table>';
  h += `<p class="src">Sumber: indeks bahaya tsunami SHP kelompok (gridcode 1 rendah, 2 sedang, 3 tinggi), dipotong per desa; titik kumpul dan shelter: Kardina et al. (2025), Tabel 7, hlm. 289. Warna kelas tsunami: studio Bab IV (belum ada di SUMBER_SIMBOLOGI.md). Penyangga 500/1.000 m: indikatif, bukan analisis waktu evakuasi.</p>`;
  $('#risk-panel').innerHTML = h;
}

// ------------------------------------------------------------------ #konflik
function renderKonflik() {
  const K = [['Pulau Sempu', ['19.1'], 'P:CA', 'Wisata alam bawah laut (subzona KPU-W-BL/01) dan kunjungan wisata dengan perlindungan Cagar Alam Pulau Sempu.',
      'Subzona KPU-W-BL/01 dihapus; larangan wisata di Cagar Alam diawasi; selam dan snorkeling hanya di zona pariwisata KPU-W/07.'],
    ['Pasir besi Pantai Wonogoro', ['19.4'], 'P:WON', 'Tambang pasir besi eksisting (±11,82 ha) dengan pantai berpasir tempat penyu bertelur.',
      'Tambang dikendalikan tanpa perluasan, diawasi, direklamasi, dan pantai berpasir dipulihkan.'],
    ['Perairan Sendang Biru', ['19.2', '19.3'], 'P:W', 'Perahu wisata, kapal ikan, dan alur pelayaran nasional memakai perairan yang sama.',
      'Jalur dan zonasi perahu wisata ditata (daerah tambat, standar keselamatan); pemanfaatan perairan dikoordinasikan dengan alur pelayaran nasional, dan koridor alur serta daerah labuh disosialisasikan.']];
  $('#konflik-grid').innerHTML = K.map(([t, codes, key, tabrak, putus]) => {
    const ps = codes.map((c) => D.PR[c]).filter(Boolean); const u = D.U[key];
    return `<div class="desa-card"><h3>${esc(t)}</h3>
      <dl class="kf"><dt>Yang bertabrakan</dt><dd>${esc(tabrak)}</dd><dt>Keputusan rencana</dt><dd>${esc(putus)}</dd></dl>
      <p style="font-size:.76rem;color:var(--muted);margin:0 0 .5rem">Diringkas dari kolom rincian program ${codes.join(', ')} (xlsx).</p>
      ${ps.map((p) => `<p style="margin:.2rem 0"><span class="chip ${TCLS[p.TAHAP_MULAI]}">Th ${p.TAHAP_MULAI}</span><b>${p.kode}</b> ${esc(p.nomenklatur)}</p><p style="margin:.1rem 0 .5rem;font-size:.9rem">${esc(p.rincian)}</p>
        <p style="font-size:.8rem;color:var(--muted);margin:0 0 .5rem">Lokasi: ${esc(p.lokasi)} · Kewenangan: ${esc(p.kewenangan)} · ${esc(p.instansi)}</p>`).join('')}
      <p>${codes.map((c) => `<button class="btn small line" data-p="${c}">Kartu ${c}</button>`).join(' ')} ${u ? `<button class="btn small line" data-goto="${key}">Peta Pola no. ${u.no}</button>` : ''}</p>
      <p class="src">Strategi 19: ${esc(D.P.strategi['19'] || '')}</p></div>`;
  }).join('');
}

// ------------------------------------------------------------------ beranda, tentang, pencarian, navigasi, hash
async function renderBeranda() {
  try {
    const sv = await j('pantai_svg.json');
    const svg = $('#coast'); svg.setAttribute('viewBox', `0 0 ${sv.w} ${sv.h}`);
    const p = $('#coast path'); p.setAttribute('d', sv.d);
    if (!REDUCED) { const L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; p.getBoundingClientRect(); p.style.transition = 'stroke-dashoffset 3.2s ease-out'; requestAnimationFrame(() => (p.style.strokeDashoffset = 0)); }
  } catch (e) { /* hiasan saja */ }
  $$('[data-count]').forEach((el) => {
    const n = +el.dataset.count;
    if (REDUCED) { el.textContent = n; return; }
    const t0 = performance.now(); const step = (t) => { const k = Math.min(1, (t - t0) / 1400); el.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
  });
}
function renderTentang() {
  const files = ['program.json', 'unsur.json', 'unsur_poligon.geojson', 'unsur_garis.geojson', 'unsur_titik.geojson', 'pola_laut.geojson', 'pola_darat.geojson', 'krb_tsunami.geojson', 'palette.json', 'stats.json', 'cek_data.txt'];
  $('#downloads').innerHTML = files.map((f) => `<a href="data/${f}" download>${f}</a>`).join(' · ');
}
function initSearch() {
  const idx = [];
  for (const d of Object.keys(D.stats.desa)) idx.push({ t: 'Desa ' + d, s: 'desa', go: () => flyRuang(D.stats.desa[d].bbox) });
  for (const f of D.wisata.features) idx.push({ t: f.properties.Name, s: 'pantai · ' + (f.properties.desa || ''), go: () => flyRuang(null, f.geometry.coordinates) });
  for (const [fid, keys] of Object.entries(D.FIT)) if (/^(K|AL|SEM|TK|PPP|TPI|PEL|EVAK|MIG|CA|HK)/.test(fid)) idx.push({ t: fid, s: 'kode zona/fitur → ' + keys.map((k) => `${mapLabel(D.U[k].peta)} ${D.U[k].no}`).join(', '), go: () => gotoUnsur(keys.find((k) => D.U[k].peta === (ST.mode === 'gabungan' ? D.U[k].peta : ST.mode)) || keys[0]) });
  for (const p of D.P.program) idx.push({ t: p.kode + ' ' + p.nomenklatur, s: 'program · Tahap ' + p.TAHAP_MULAI, go: () => openProgram(p.kode) });
  const inp = $('#search'); const res = $('#search-res');
  inp.addEventListener('input', () => {
    const q = inp.value.trim().toLowerCase();
    if (q.length < 1) { res.style.display = 'none'; return; }
    const hits = idx.filter((x) => x.t.toLowerCase().includes(q)).slice(0, 12);
    res.innerHTML = hits.map((x, i) => `<button role="option" data-i="${idx.indexOf(x)}">${esc(x.t)}<br><small>${esc(x.s)}</small></button>`).join('') || '<p style="padding:.6rem">Tidak ditemukan.</p>';
    res.style.display = 'block';
  });
  res.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; res.style.display = 'none'; inp.value = ''; idx[+b.dataset.i].go(); });
  document.addEventListener('click', (e) => { if (!e.target.closest('#search-wrap')) res.style.display = 'none'; });
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') res.querySelector('button')?.click(); if (e.key === 'Escape') res.style.display = 'none'; });
}
function flyRuang(bbox, pt) {
  document.getElementById('ruang').scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth' });
  const m = ensureMap('ruang');
  const go = () => { if (bbox) m.fitBounds([[bbox[0], bbox[1]], [bbox[2], bbox[3]]], { padding: 40, duration: REDUCED ? 0 : 900 }); else m.flyTo({ center: pt, zoom: 14, duration: REDUCED ? 0 : 900 }); };
  if (m.loaded()) go(); else m.once('load', go);
}
let CUR = 'beranda'; let HOLD = 0;
function saveHash() {
  if (performance.now() < HOLD) return;
  const q = new URLSearchParams();
  if (CUR === 'ruang') { q.set('mode', ST.mode); if (ST.peran !== 'ip') q.set('peran', ST.peran); if (ST.unsur) q.set('u', ST.unsur); }
  if (CUR === 'program') { q.set('y', ST.year); q.set('m', ST.pm); for (const [k, v] of Object.entries(ST.f)) if (v) q.set(k, v); }
  if (CUR === 'desa') { q.set('a', ST.desaA); if (ST.desaB) q.set('b', ST.desaB); }
  const h = '#' + CUR + (q.toString() ? '?' + q : '');
  if (location.hash !== h) history.replaceState(null, '', h);
}
function readHash() {
  const [sec, qs] = location.hash.slice(1).split('?');
  const q = new URLSearchParams(qs || '');
  if (q.get('mode')) ST.mode = q.get('mode');
  if (q.get('peran')) ST.peran = q.get('peran');
  if (q.get('u') && D.U[q.get('u')]) ST.unsur = q.get('u');
  if (q.get('y')) ST.year = Math.min(2045, Math.max(2026, +q.get('y')));
  if (q.get('m')) ST.pm = q.get('m');
  for (const [k] of FILTERS) if (q.get(k)) ST.f[k] = q.get(k);
  if (q.get('a') && D.stats.desa[q.get('a')]) ST.desaA = q.get('a');
  if (q.get('b') && D.stats.desa[q.get('b')]) ST.desaB = q.get('b');
  return sec && document.getElementById(sec) ? sec : null;
}
function initNav() {
  const secs = $$('section.sec');
  const io = new IntersectionObserver((ents) => {
    if (performance.now() < HOLD) return;
    for (const e of ents) if (e.isIntersecting) {
      CUR = e.target.id;
      $$('#nav .links a').forEach((a) => a.classList.toggle('active', a.dataset.sec === CUR));
      saveHash();
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  secs.forEach((s) => io.observe(s));
  $$('#nav .links a').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); document.getElementById(a.dataset.sec).scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth' }); }));
  const mo = new IntersectionObserver((ents) => { for (const e of ents) if (e.isIntersecting) ensureMap(e.target.id.replace('box-', '')); }, { rootMargin: '300px 0px' });
  ['ruang', 'program', 'risiko', 'cerita'].forEach((id) => mo.observe($('#box-' + id)));
}
function bindGlobal() {
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-p],[data-goto],[data-open],.card .x,[data-info],[data-mode],[data-peran]'); if (!t) return;
    if (t.matches('.card .x')) return closeCard();
    if (t.dataset.p) return openProgram(t.dataset.p);
    if (t.dataset.goto) return gotoUnsur(t.dataset.goto);
    if (t.dataset.open) return openUnsur(t.dataset.open);
    if (t.dataset.info) { const p = $('#info-' + t.dataset.info); const o = p.classList.toggle('open'); t.setAttribute('aria-expanded', o); if (o) renderInfo(t.dataset.info); return; }
    if (t.dataset.mode) return setMode(t.dataset.mode);
    if (t.dataset.peran) { ST.peran = t.dataset.peran; $$('[data-peran]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.peran === ST.peran)); renderLayerPanel(); applyRuang(); saveHash(); }
  });
  $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal' || e.target.closest('.modal .x')) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeModal(); if (cardEl().classList.contains('open')) closeCard(); } });
}

// ------------------------------------------------------------------ #cerita (M4): scrollytelling 6 langkah, angka dari cerita.json (Bab IV/VII)
let CER = null; let STEP = 0; const CSTEPS = [];
function landBox() {
  const b = [180, 90, -180, -90];
  for (const v of Object.values(D.stats.desa)) { b[0] = Math.min(b[0], v.bbox[0]); b[1] = Math.min(b[1], v.bbox[1]); b[2] = Math.max(b[2], v.bbox[2]); b[3] = Math.max(b[3], v.bbox[3]); }
  return b;
}
const lsw = (col, dash, w = 3) => `<span class="sw line" style="border-top:${w}px ${dash || 'solid'} ${col}"></span>`;
function ceritaSteps() {
  const K = CER; const ak = K.angka_kunci; const s2 = K.s2;
  const hc = { jangkar: 0, utama: 0, pendukung: 0 };
  for (const d of K.desa) hc[d.hierarki.startsWith('pendukung') ? 'pendukung' : d.hierarki] += 1;
  const T = (n) => K.teori.inti.find((t) => t.nama.includes(n));
  const pen = D.cerPen || [];
  const PEN = [['tepi_air', 'Hanya fungsi tepi air'], ['lindung', 'Penyangga/lindung'], ['tidak_simpul', 'Bukan untuk simpul'], ['boleh', 'Boleh simpul/fasilitas']];
  const penKey = { tepi_air: 'Penempatan: hanya fungsi tepi air', lindung: 'Penempatan: penyangga/lindung', tidak_simpul: 'Penempatan: bukan untuk simpul', boleh: 'Penempatan: boleh simpul/fasilitas' };
  const legPPP = ['PPP Pondokdadap', iconSw('i-ppp'), 'pt'];
  const legOlah = ['Koridor olahan', lsw(C('Koridor olahan'), 'solid', 4), 'line'];
  const legPasar = ['Koridor pemasaran', lsw(C('Koridor pemasaran'), 'dashed', 2), 'line'];
  const legWis = ['Rute wisata antarklaster', lsw(C('Rute wisata antarklaster'), 'dotted', 2), 'line'];
  const legPantai = ['Destinasi pantai', sw('pt', C('Destinasi pantai (konsep)'), '#fff'), 'pt'];
  return [
    { id: 1, tag: 'Diagnosis', h: 'Satu kutub menanggung semuanya', big: `${ak.nelayan_desa_pesisir_SW.persen}%`,
      body: `<p>${fmt(ak.nelayan_desa_pesisir_SW.tambakrejo, 0)} dari ${fmt(ak.nelayan_desa_pesisir_SW.total, 0)} nelayan desa pesisir Sumbermanjing Wetan ada di Tambakrejo, tempat PPP Pondokdadap dan TPI Sendang Biru. UMKM ikan hanya ${esc(ak.umkm_ikan.sw_empat_desa)} di empat desa pesisir SW.</p>`,
      teori: `${esc(T('Growth pole').nama)} — ${esc(T('Growth pole').sitasi)}: ${esc(T('Growth pole').peran.toLowerCase())}.`, src: 'Bab IV §6.1',
      layers: ['k-tamb', 'k-ppp', 'k-tpi'], box: () => D.stats.desa.Tambakrejo.bbox,
      leg: [['Tambakrejo (simpul jangkar)', sw('fill', C('Konsep: simpul jangkar')), 'fill'], legPPP, ['TPI Sendang Biru', iconSw('i-ppi'), 'pt']] },
    { id: 2, tag: 'Lapis batasan', h: 'Simpul itu juga yang paling rawan', big: `${fmt(ak.tsunami_tinggi_ha.persen_Tambakrejo, 1)}%`,
      body: `<p>Tambakrejo menanggung ${fmt(ak.tsunami_tinggi_ha.Tambakrejo)} ha tsunami kelas tinggi, ${fmt(ak.tsunami_tinggi_ha.persen_Tambakrejo, 1)}% dari ${fmt(ak.tsunami_tinggi_ha.SW)} ha di SW (Tabel 2.36). Di sekitar pantai, 11 dari 14 titik ≥ 90% Hutan Lindung dalam radius 500 m dan 12 dari 14 tanpa permukiman: pantai bukan tempat membangun.</p>
        <ul>${pen.map((p) => `<li>${esc(p.label)}: ${fmt(p.luas_ha, 0)} ha</li>`).join('')}</ul><p style="font-size:.88rem">Strategi 3: ${esc(K.strategi['3'])}.</p>`,
      teori: `${esc(T('Land-use').nama)} — ${esc(T('Land-use').sitasi)}: ${esc(T('Land-use').peran.toLowerCase())}.`, src: 'Bab IV §6.1, §4.3.2; Tabel 2.36; luas kelas penempatan = hitungan SHP studio Bab IV',
      layers: ['k-pen', 'k-pantai'], box: landBox,
      leg: [...PEN.map(([k, l]) => [l, sw('fill', C(penKey[k])), 'fill']), legPantai] },
    { id: 3, tag: 'Lapis struktur', h: 'Desa berbagi peran, dihubungkan koridor', big: `${hc.jangkar} · ${hc.utama} · ${hc.pendukung}`,
      body: `<p>${hc.jangkar} simpul jangkar, ${hc.utama} simpul utama, ${hc.pendukung} simpul pendukung. Koridor olahan mengalirkan bahan dari PPP ke desa pengolah; koridor pemasaran membawa hasil KUB desa ke PPP. ${ak.destinasi_pantai.di_luar_tambakrejo} dari ${ak.destinasi_pantai.total_tabel_3_7} destinasi pantai ada di luar Tambakrejo, dikelompokkan dalam klaster wisata barat, tengah, dan timur.</p>
        <ul>${K.desa.map((d) => `<li><b>${esc(d.desa)}</b> (${esc(d.hierarki)}): ${esc(d.peran)}</li>`).join('')}</ul>`,
      teori: `${esc(T('Regional network').nama)} — ${esc(T('Regional network').sitasi)}: ${esc(T('Regional network').peran.toLowerCase())}.`, src: 'Bab IV §4 (peran desa konsep); Tabel 2.19',
      layers: ['k-hier', 'k-kls', 'k-akses', 'k-wis', 'k-pasar', 'k-olah', 'k-pantai', 'k-ppp'], box: landBox,
      leg: [['Simpul jangkar', sw('fill', C('Konsep: simpul jangkar')), 'fill'], ['Simpul utama', sw('fill', C('Konsep: simpul utama')), 'fill'], ['Simpul pendukung', sw('fill', C('Konsep: simpul pendukung')), 'fill'],
        ['Klaster wisata', sw('fill', C('Klaster wisata') + '33', C('Klaster wisata')), 'fill'], legOlah, legPasar, legWis, legPantai] },
    { id: 4, tag: 'Lapis laut', h: 'Laut sehat sebagai dasar blue economy', big: 'Blue economy',
      body: `<ul>${K.integrasi_BE.map((r) => `<li><b>${esc(r.arah_kebijakan)}</b> (${esc(r.unsur.join(', '))}): ${esc(r.bentuk_di_wilayah)}</li>`).join('')}</ul>`,
      teori: K.teori.paradigma.map((t) => `${esc(t.nama)} — ${esc(t.sitasi)}: ${esc(t.peran)}`).join('<br>'), src: 'Bab IV (integrasi blue economy); Ditjen PSDKP (2025)',
      layers: ['k-ptp', 'k-ptpd', 'k-kkp', 'k-em', 'k-kar', 'k-ppp'], box: () => D.stats.bbox_wilayah,
      leg: [['Perikanan tangkap pelagis KPU-PT-P', sw('fill', C('KPU-PT-P')), 'fill'], ['Pelagis-demersal KPU-PT-PD', sw('fill', C('KPU-PT-PD')), 'fill'], ['KKP3K', sw('pat', DOTS(C('KK-PA-KKP3K'), '#fff')), 'fill'],
        ['Ekosistem mangrove EM/01', sw('fill', C('KK-PA-EM')), 'fill'], ['Terumbu karang', sw('fill', C('Terumbu karang')), 'fill'], legPPP] },
    { id: 5, tag: 'Skenario', h: 'S-2: tangkapan ditahan, nilai tambah dinaikkan', big: `${fmt(s2.wp_batas_ton / 1000, 2)} ribu ton`,
      body: `<p>S-2 menahan produksi tangkap WP di ${fmt(s2.wp_batas_ton)} ton mulai ${s2.batas_sejak} (dasar: ${esc(s2.dasar_batas)}); tahun 2025: ${fmt(s2.wp_2025_ton)} ton. Pertumbuhan datang dari nilai tambah: nilai PPP Rp${fmt(s2.ppp_nilai_2025_miliar, 1)} → Rp${fmt(s2.ppp_nilai_s2_miliar, 1)} miliar (harga tetap); puncak bulanan PPP ${fmt(s2.ppp_puncak_2025_ton, 0)} → ±${fmt(s2.ppp_puncak_s2_ton, 0)} ton.</p>
        <div class="chart" id="chart-s2" role="img" aria-label="Grafik proyeksi produksi tangkap S-0, S-1, S-2"></div>`,
      teori: 'S-0 tren CAGR (pembanding), S-1 business as usual, S-2 pertumbuhan terkendali (direkomendasikan).', src: s2.sumber,
      layers: ['k-olah', 'k-pasar', 'k-ppp', 'k-tpi', 'k-hier'], box: landBox,
      leg: [legOlah, legPasar, legPPP] },
    { id: 6, tag: 'Jelajahi sendiri', h: 'Konsep utuh', big: '',
      body: `<p><b>${esc(K.konsep.nama)}</b></p><p>${Object.entries(K.unsur).map(([k, u]) => `${k} ${esc(u.nama)} (strategi ${esc(u.strategi)})`).join(' · ')}</p>
        <div class="btns"><button class="btn small line" data-jump="ruang:struktur">Peta struktur</button><button class="btn small line" data-jump="ruang:pola">Peta pola</button>
        <button class="btn small line" data-jump="program">Mesin waktu program</button><button class="btn small line" data-jump="desa">Profil desa</button><button class="btn small line" data-jump="risiko">Risiko</button></div>`,
      teori: '', src: 'Bab IV (nama konsep, unsur U1–U4)',
      layers: ['k-hier', 'k-olah', 'k-pasar', 'k-wis', 'k-pantai', 'k-ppp', 'k-tpi', 'k-penline'], box: landBox,
      leg: [['Simpul jangkar / utama / pendukung', `${sw('fill', C('Konsep: simpul jangkar'))}${sw('fill', C('Konsep: simpul utama'))}${sw('fill', C('Konsep: simpul pendukung'))}`, 'fill'],
        legOlah, legWis, ['Batas kelas tsunami tinggi (hanya tepi air)', lsw(C('Penempatan: hanya fungsi tepi air'), 'solid', 2), 'line'], legPPP] },
  ];
}
async function renderCerita() {
  try { CER = await j('cerita.json'); const pen = await j('konsep_penempatan.geojson'); D.cerPen = pen.features.map((f) => f.properties); } catch (e) { $('#story-steps').innerHTML = '<p>data belum tersedia</p>'; return; }
  $('#cerita-lead').innerHTML = `<b>${esc(CER.konsep.nama)}</b>. Enam langkah dari diagnosis ke konsep. Angka hanya yang tertulis di Bab IV dan Bab VII.`;
  CSTEPS.length = 0; CSTEPS.push(...ceritaSteps());
  $('#story-steps').innerHTML = CSTEPS.map((s) => `<article class="step" data-step="${s.id}" id="step-${s.id}"><div class="no">Langkah ${s.id} · ${esc(s.tag)}</div><h3>${esc(s.h)}</h3>
    ${s.big ? `<div class="big">${s.big}</div>` : ''}${s.body}${s.teori ? `<div class="teori">${s.teori}</div>` : ''}<div class="src">Sumber: ${esc(s.src)}</div></article>`).join('');
  const io = new IntersectionObserver((ents) => { for (const e of ents) if (e.isIntersecting) setStep(+e.target.dataset.step); }, { rootMargin: '-40% 0px -50% 0px' });
  $$('.step').forEach((el) => io.observe(el));
  $('#story-steps').addEventListener('click', (e) => {
    const b = e.target.closest('[data-jump]'); if (!b) return;
    const [sec, mode] = b.dataset.jump.split(':'); if (mode) setMode(mode);
    document.getElementById(sec).scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth' });
  });
  drawS2(); renderSankey();
}
function drawS2() {
  const el = $('#chart-s2'); if (!el) return;
  const go = () => {
    if (!window.echarts) return; const s2 = CER.s2;
    const ch = echarts.getInstanceByDom(el) || echarts.init(el, null, { renderer: 'svg' });
    const ser = (k, n, w) => ({ name: n, type: 'line', data: s2.proyeksi.map((r) => r[k] / 1000), symbolSize: 5, lineStyle: { width: w, color: C('Skenario ' + n) }, itemStyle: { color: C('Skenario ' + n) } });
    ch.setOption({ animation: !REDUCED, grid: { left: 42, right: 12, top: 28, bottom: 24 }, legend: { top: 0, textStyle: { fontSize: 11 } },
      tooltip: { trigger: 'axis', valueFormatter: (v) => fmt(v, 2) + ' ribu ton' },
      xAxis: { type: 'category', data: s2.proyeksi.map((r) => r.tahun) }, yAxis: { type: 'value', name: 'ribu ton', nameTextStyle: { fontSize: 10 }, axisLabel: { fontSize: 10 } },
      series: [ser('S0', 'S-0', 1.5), ser('S1', 'S-1', 1.5), ser('S2', 'S-2', 3.2)] });
  };
  if (window.echarts) go(); else window.addEventListener('load', go, { once: true });
}
function renderSankey() {
  const el = $('#sankey');
  const go = () => {
    if (!window.echarts) return;
    const lab = (k) => (k === 'Penunjang' ? 'Penunjang RTRW' : (D.P.unsur_konsep[k].match(/^[A-E]\.\s*(U\d [^.]*)/) || [, k])[1]);
    const pk = { struktur: 'Peta Struktur', pola: 'Peta Pola', nonfisik: 'Nonfisik' };
    const L = {}; const add = (a, b) => { const k = a + '|' + b; L[k] = (L[k] || 0) + 1; };
    for (const p of D.P.program) { add(lab(p.unsur_konsep), 'Tahap ' + p.TAHAP_MULAI); add('Tahap ' + p.TAHAP_MULAI, pk[p.PETA]); }
    const ucol = (k) => C(k === 'Penunjang' ? 'Netral' : 'Unsur ' + k);
    const nodes = [...Object.keys(D.P.unsur_konsep).map((k) => ({ name: lab(k), itemStyle: { color: ucol(k) } })),
      ...TAHAP.map((t) => ({ name: 'Tahap ' + t, itemStyle: { color: C('Netral') } })), ...Object.values(pk).map((n) => ({ name: n, itemStyle: { color: C('Netral') } }))];
    const links = Object.entries(L).map(([k, v]) => { const [s, t] = k.split('|'); return { source: s, target: t, value: v }; });
    const ch = echarts.getInstanceByDom(el) || echarts.init(el, null, { renderer: 'svg' });
    ch.setOption({ animation: !REDUCED, tooltip: { trigger: 'item', formatter: (p) => (p.dataType === 'edge' ? `${p.data.source} → ${p.data.target}: ${p.data.value} program` : `${p.name}: ${p.value} program`) },
      series: [{ type: 'sankey', left: 10, right: MOBILE ? 90 : 130, top: 10, bottom: 10, nodeWidth: 14, nodeGap: 10, emphasis: { focus: 'adjacency' }, label: { fontSize: MOBILE ? 10 : 12, color: '#1F2933' },
        lineStyle: { color: 'source', opacity: .32, curveness: .5 }, data: nodes, links }] });
  };
  if (window.echarts) go(); else window.addEventListener('load', go, { once: true });
}
function buildCerita(map) {
  ['desa', 'batas', 'konsep_desa', 'konsep_penempatan', 'konsep_koridor', 'konsep_klaster', 'konsep_pantai', 'pola_laut', 'karang', 'unsur_titik'].forEach((n) => src(map, n));
  const L = (o) => map.addLayer(o); const K = ['get', 'KODE'];
  L({ id: 'k-laut', type: 'fill', source: 'pola_laut', paint: { 'fill-color': '#cfe3ee', 'fill-opacity': .55 } });
  L({ id: 'k-desa', type: 'fill', source: 'desa', paint: { 'fill-color': '#f3efe6', 'fill-opacity': .75 } });
  L({ id: 'k-pen', type: 'fill', source: 'konsep_penempatan', paint: { 'fill-color': ['match', ['get', 'kode'], 'tepi_air', C('Penempatan: hanya fungsi tepi air'), 'lindung', C('Penempatan: penyangga/lindung'), 'tidak_simpul', C('Penempatan: bukan untuk simpul'), C('Penempatan: boleh simpul/fasilitas')],
    'fill-opacity': ['match', ['get', 'kode'], 'boleh', .2, .6] } });
  L({ id: 'k-ptp', type: 'fill', source: 'pola_laut', filter: ['==', K, 'KPU-PT-P'], paint: { 'fill-color': C('KPU-PT-P'), 'fill-opacity': .75 } });
  L({ id: 'k-ptpd', type: 'fill', source: 'pola_laut', filter: ['==', K, 'KPU-PT-PD'], paint: { 'fill-color': C('KPU-PT-PD'), 'fill-opacity': .85 } });
  L({ id: 'k-kkp', type: 'fill', source: 'pola_laut', filter: ['in', 'KKP3K', K], paint: { 'fill-pattern': 'p-kkp' } });
  L({ id: 'k-em', type: 'fill', source: 'pola_laut', filter: ['in', 'EM/', K], paint: { 'fill-color': C('KK-PA-EM') } });
  L({ id: 'k-kar', type: 'fill', source: 'karang', paint: { 'fill-color': C('Terumbu karang'), 'fill-opacity': .9 } });
  const hier = ['match', ['get', 'hierarki'], 'jangkar', C('Konsep: simpul jangkar'), 'utama', C('Konsep: simpul utama'), C('Konsep: simpul pendukung')];
  L({ id: 'k-hier', type: 'fill', source: 'konsep_desa', paint: { 'fill-color': hier, 'fill-opacity': .5 } });
  L({ id: 'k-tamb', type: 'fill', source: 'konsep_desa', filter: ['==', ['get', 'desa'], 'Tambakrejo'], paint: { 'fill-color': C('Konsep: simpul jangkar'), 'fill-opacity': .45 } });
  L({ id: 'k-kls', type: 'fill', source: 'konsep_klaster', paint: { 'fill-color': C('Klaster wisata'), 'fill-opacity': .14, 'fill-outline-color': C('Klaster wisata') } });
  L({ id: 'k-dline', type: 'line', source: 'batas', filter: ['==', ['get', 'jenis'], 'desa'], paint: { 'line-color': '#90a4ae', 'line-width': .6 } });
  L({ id: 'k-penline', type: 'line', source: 'konsep_penempatan', filter: ['==', ['get', 'kode'], 'tepi_air'], paint: { 'line-color': C('Penempatan: hanya fungsi tepi air'), 'line-width': 1.4 } });
  const JN = ['get', 'jenis'];
  L({ id: 'k-akses', type: 'line', source: 'konsep_koridor', filter: ['==', JN, 'akses'], paint: { 'line-color': C('Akses pantai'), 'line-width': .9, 'line-opacity': .75 } });
  L({ id: 'k-wis', type: 'line', source: 'konsep_koridor', filter: ['==', JN, 'wisata'], layout: { 'line-cap': 'round' }, paint: { 'line-color': C('Rute wisata antarklaster'), 'line-width': 2, 'line-dasharray': [.5, 2] } });
  L({ id: 'k-olah', type: 'line', source: 'konsep_koridor', filter: ['==', JN, 'olahan'], layout: { 'line-cap': 'round' }, paint: { 'line-color': C('Koridor olahan'), 'line-width': 4, 'line-opacity': .9 } });
  L({ id: 'k-pasar', type: 'line', source: 'konsep_koridor', filter: ['==', JN, 'pemasaran'], paint: { 'line-color': C('Koridor pemasaran'), 'line-width': 1.6, 'line-dasharray': [3, 2] } });
  L({ id: 'k-pantai', type: 'circle', source: 'konsep_pantai', paint: { 'circle-color': C('Destinasi pantai (konsep)'), 'circle-radius': 4.5, 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } });
  L({ id: 'k-tpi', type: 'symbol', source: 'unsur_titik', filter: ['==', ['get', 'ID_FITUR'], 'TPI'], layout: { 'icon-image': 'i-ppi', 'icon-allow-overlap': true, 'icon-size': .9 } });
  L({ id: 'k-ppp', type: 'symbol', source: 'unsur_titik', filter: ['==', ['get', 'ID_FITUR'], 'PPP'], layout: { 'icon-image': 'i-ppp', 'icon-allow-overlap': true, 'icon-size': 1 } });
  map.on('click', 'k-pantai', (e) => { const p = e.features[0].properties; new maplibregl.Popup({ maxWidth: '260px' }).setLngLat(e.lngLat).setHTML(`<b>Pantai ${esc(p.pantai)}</b><br>Desa ${esc(p.desa)} · klaster ${esc(p.klaster)}${p.catatan && p.catatan !== 'None' ? '<br>' + esc(p.catatan) : ''}`).addTo(map); });
  applyStep(true);
}
const K_LAYERS = ['k-pen', 'k-ptp', 'k-ptpd', 'k-kkp', 'k-em', 'k-kar', 'k-hier', 'k-tamb', 'k-kls', 'k-penline', 'k-akses', 'k-wis', 'k-olah', 'k-pasar', 'k-pantai', 'k-tpi', 'k-ppp'];
function setStep(n) {
  if (n === STEP) return; STEP = n;
  $$('.step').forEach((el) => el.classList.toggle('on', +el.dataset.step === n));
  ensureMap('cerita'); applyStep(false);
}
function applyStep(instant) {
  const map = MAPS.cerita; const s = CSTEPS.find((x) => x.id === (STEP || 1)); if (!map || !s || !map.getLayer('k-ppp')) return;
  for (const l of K_LAYERS) map.setLayoutProperty(l, 'visibility', s.layers.includes(l) ? 'visible' : 'none');
  const b = s.box(); map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: MOBILE ? 20 : { top: 50, bottom: 40, left: 30, right: 30 }, duration: instant || REDUCED ? 0 : 1100, maxZoom: 13.5 });
  $('#title-cerita').innerHTML = `Langkah ${s.id}: ${esc(s.h)}<small>${esc(s.tag)}</small>`;
  const order = { pt: 0, line: 1, fill: 2 };
  $('#leg-cerita').innerHTML = [...s.leg].sort((a, c) => order[a[2]] - order[c[2]]).map(([l, w]) => `<div class="leg-row">${w}<span>${esc(l)}</span></div>`).join('') +
    `<div style="color:var(--muted);margin-top:.25rem">Simbologi: palette.json (studio Bab IV v2; BUKU HITAM)</div>`;
}

// ------------------------------------------------------------------ 3D satelit (bawaan 2D)
function set3D(on) {
  const map = MAPS.ruang; ST.d3 = on; $('#btn-3d').setAttribute('aria-pressed', on);
  if (!map || !map.getLayer('dasar')) return;
  if (on) {
    if (!map.getSource('citra')) map.addSource('citra', { type: 'raster', tileSize: 256, maxzoom: 18, attribution: 'Citra: Esri, Maxar, Earthstar Geographics',
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'] });
    if (!map.getLayer('citra')) map.addLayer({ id: 'citra', type: 'raster', source: 'citra' }, map.getStyle().layers[2]?.id);
    if (!map.getSource('dem')) map.addSource('dem', { type: 'raster-dem', encoding: 'terrarium', tileSize: 256, maxzoom: 14, attribution: 'Relief: Terrain Tiles (Mapzen, AWS)',
      tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'] });
    map.setLayoutProperty('citra', 'visibility', 'visible'); map.setLayoutProperty('dasar', 'visibility', 'none');
    map.setTerrain({ source: 'dem', exaggeration: 1.5 });
    map.dragRotate.enable(); map.touchZoomRotate.enableRotation();
    map.easeTo({ pitch: 60, duration: REDUCED ? 0 : 1200 });
  } else {
    map.setTerrain(null);
    if (map.getLayer('citra')) map.setLayoutProperty('citra', 'visibility', 'none');
    map.setLayoutProperty('dasar', 'visibility', 'visible');
    map.dragRotate.disable(); map.touchZoomRotate.disableRotation();
    map.easeTo({ pitch: 0, bearing: 0, duration: REDUCED ? 0 : 800 });
  }
}

// ------------------------------------------------------------------ mode presentasi (←/→/spasi, teks ≥ 24 px)
const PRES = { on: false, i: 0, stops: [] };
function presStops() {
  const pt = D.stats.program_tahap_mulai; const tk = D.stats.tsunami_kelas;
  return [
    { sec: 'beranda', t: CER ? CER.konsep.nama : 'Konsep', x: 'RZWP3K pesisir Kec. Sumbermanjing Wetan dan Gedangan: 23 desa, 139 indikasi program, 19 strategi, 4 tahap 2026–2045. Rencana studio, bukan dokumen berlaku.' },
    { sec: 'ruang', t: 'Peta Struktur Ruang', x: 'Nomor unsur sama dengan Peta IP cetak. Simpul jangkar Tambakrejo dengan PPP Pondokdadap dan TPI Sendang Biru; KNMP tampil sebagai program bersyarat.', go: () => setMode('struktur') },
    { sec: 'ruang', t: 'Peta Pola Ruang', x: 'Zona laut 0–12 mil dan pola ruang darat RTRW, ditambah kawasan baru: KPP, KPU-I, tambak, dan pergaraman.', go: () => setMode('pola') },
    { sec: 'program', t: 'Mesin waktu program', x: `Program mulai per tahap: Tahap I ${pt.I}, Tahap II ${pt.II}, Tahap III ${pt.III}, Tahap IV ${pt.IV}. Geser tahun untuk melihat unsur yang aktif.`, go: () => $('[data-pm="tahap"]')?.click() },
    { sec: 'desa', t: 'Profil desa', x: 'Peran, pola ruang darat, zona laut di depan desa, kelas tsunami, titik kumpul terdekat, dan program per tahap; dua desa bisa dibandingkan.' },
    { sec: 'risiko', t: 'Risiko tsunami dan evakuasi', x: `Kelas bahaya tsunami di wilayah: tinggi ${fmt(tk.tinggi, 0)} ha, sedang ${fmt(tk.sedang, 0)} ha, rendah ${fmt(tk.rendah, 0)} ha. Titik kumpul A–D dan shelter; jalur evakuasi indikatif.` },
    ...CSTEPS.map((s) => ({ sec: 'cerita', step: s.id, t: `Cerita ${s.id}/6 · ${s.h}`, x: s.body.replace(/<div class="(chart|btns)"[\s\S]*?<\/div>/g, '').replace(/<ul>[\s\S]*?<\/ul>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300) })),
    { sec: 'konflik', t: 'Konflik pemanfaatan ruang', x: 'Pulau Sempu (19.1), pasir besi Wonogoro (19.4), dan perairan Sendang Biru (19.2, 19.3): apa yang bertabrakan dan keputusan rencananya.' },
    { sec: 'tentang', t: 'Sumber dan unduhan', x: 'Pindai QR untuk membuka situs. Semua data, palet warna, dan cek data bisa diunduh.' },
  ];
}
function presGo(i) {
  PRES.i = Math.max(0, Math.min(PRES.stops.length - 1, i)); const s = PRES.stops[PRES.i];
  $('#p-n').textContent = `${PRES.i + 1} / ${PRES.stops.length}`; $('#p-title').textContent = s.t; $('#p-text').textContent = s.x;
  s.go?.();
  const target = s.step ? document.getElementById('step-' + s.step) : document.getElementById(s.sec);
  if (s.step) { target.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' }); setStep(s.step); }
  else window.scrollTo({ top: scrollY + target.getBoundingClientRect().top, behavior: REDUCED ? 'auto' : 'smooth' });
}
function presToggle(on) {
  PRES.on = on; $('#present').hidden = !on; document.body.classList.toggle('presenting', on);
  if (on) { PRES.stops = presStops(); presGo(0); $('#p-next').focus(); }
}
function initPresent() {
  $('#btn-present').addEventListener('click', () => presToggle(true));
  $('#p-next').addEventListener('click', () => presGo(PRES.i + 1));
  $('#p-prev').addEventListener('click', () => presGo(PRES.i - 1));
  $('#p-exit').addEventListener('click', () => presToggle(false));
  document.addEventListener('keydown', (e) => {
    if (!PRES.on || e.target.closest('input,select,textarea')) return;
    if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); presGo(PRES.i + 1); }
    else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); presGo(PRES.i - 1); }
    else if (e.key === 'Escape') presToggle(false);
  });
  $('#btn-3d').addEventListener('click', () => { const m = ensureMap('ruang'); const go = () => set3D(!ST.d3); if (m.getLayer('dasar') && m.isStyleLoaded()) go(); else m.once('load', go); });
}

// ------------------------------------------------------------------ mulai
BUILDERS.ruang = buildRuang; BUILDERS.program = buildProgram; BUILDERS.risiko = buildRisiko; BUILDERS.cerita = buildCerita;
(async function boot() {
  try { await loadData(); } catch (e) { document.body.insertAdjacentHTML('afterbegin', `<p style="padding:5rem 1rem;color:#b00">Gagal memuat data: ${esc(e.message)}</p>`); return; }
  const sec = readHash();
  if (sec) HOLD = performance.now() + 1700;
  $$('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === ST.mode));
  $$('[data-peran]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.peran === ST.peran));
  if (MOBILE) $('#lyr-drawer').removeAttribute('open');
  bindGlobal(); renderBeranda(); renderLayerPanel(); renderNonfisik(); renderNumbers(); initProgramUI(); renderDesa(); renderRisikoPanel(); renderKonflik(); renderTentang(); initSearch(); initPresent(); renderCerita(); initNav();
  if (sec) { CUR = sec; const jump = () => window.scrollTo({ top: scrollY + document.getElementById(sec).getBoundingClientRect().top, behavior: 'instant' }); jump(); [300, 900, 1500].forEach((t) => setTimeout(jump, t)); setTimeout(() => { HOLD = 0; saveHash(); }, 1700); if (sec === 'ruang' && ST.unsur) { const m = ensureMap('ruang'); m.once('idle', () => openUnsur(ST.unsur)); } }
})();
