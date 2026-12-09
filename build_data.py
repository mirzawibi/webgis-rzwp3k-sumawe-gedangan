# -*- coding: utf-8 -*-
"""build_data.py — data WebGIS RZWP3K Sumbermanjing Wetan–Gedangan (PRD FINAL v2 §3).

Sumber inti: hasil Peta IP rev02 (IP_Spasial.gpkg, program_fitur.csv, SUMBER_SIMBOLOGI.md) + xlsx.
Nomor unsur dan titik nomor diambil dengan menjalankan bagian data `peta_ip.py` (tanpa render peta),
keluarannya diarahkan ke `_tmp/pip/` sehingga folder Peta IP tidak berubah.
Semua keluaran: webgis/data/ (EPSG:4326, 6 desimal); luas dihitung di EPSG:32749.
Jalankan:  python build_data.py   (dari folder mana saja)
"""
import os, sys, re, json, math, shutil, time
from collections import OrderedDict, defaultdict
import pandas as pd, geopandas as gpd, numpy as np, openpyxl, shapely
from shapely.geometry import mapping, Point

T0 = time.time()
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))          # Pesisir_Pl
PIP = os.path.join(ROOT, 'Hasil Revisi Konsep', 'Peta IP')
BW = os.path.join(ROOT, 'BAHAN WEBGIS')
B4 = os.path.join(ROOT, 'Claude outputs', 'Bab_IV_v2')
ZIP = 'zip://' + os.path.join(ROOT, 'Hasil Revisi Konsep', 'Data SHP Revisi.zip') + '!'
XLSX = os.path.join(ROOT, 'Hasil Revisi Konsep', 'Indikasi Program (Revisi Konsep).xlsx')
GPKG = os.path.join(PIP, 'IP_Spasial.gpkg')
OUT = os.path.join(HERE, 'data')
TMP = os.path.join(HERE, '_tmp', 'pip')
os.makedirs(OUT, exist_ok=True); os.makedirs(TMP, exist_ok=True)
E, W = 32749, 4326
CK, FAIL, Q = [], [], []        # baris cek, kegagalan, pertanyaan/tanda


def ck(ok, msg):
    CK.append(('LULUS ' if ok else 'GAGAL ') + msg)
    if not ok:
        FAIL.append(msg)


def log(*a):
    print(f'[{time.time() - T0:5.0f}s]', *a, flush=True)

# ------------------------------------------------------------------ 0. bagian data peta_ip.py (nomor & titik nomor unsur)
src = open(os.path.join(PIP, 'peta_ip.py'), encoding='utf-8').read()
cut = src.index("ONLY = os.environ")
code = src[:cut]
for a, b in [("OUT = os.path.dirname(os.path.abspath(__file__))", f"OUT = r'{TMP}'"),
             ("ROOT = os.path.abspath(os.path.join(OUT, '..', '..'))", f"ROOT = r'{ROOT}'"),
             ("DIGIT = os.path.join(OUT, 'digitasi_citra.json')", f"DIGIT = r'{os.path.join(PIP, 'digitasi_citra.json')}'")]:
    assert code.count(a) == 1, a
    code = code.replace(a, b)
log('menjalankan bagian data peta_ip.py (keluaran ke _tmp/pip) ...')
NS = {'__name__': 'peta_ip_data'}
_stdout = sys.stdout
sys.stdout = open(os.devnull, 'w', encoding='utf-8')
try:
    exec(compile(code, 'peta_ip.py', 'exec'), NS)
finally:
    sys.stdout.close(); sys.stdout = _stdout
EL, FEAT, PR, SEC, PERAN = NS['EL'], NS['FEAT'], NS['PR'], NS['SEC'], NS['PERAN']
el_xy, el_geom = NS['el_xy'], NS['el_geom']
log('selesai;', len(EL), 'unsur')

# program_fitur.csv yang direproduksi harus sama dengan berkas Peta IP
pf = pd.read_csv(os.path.join(PIP, 'program_fitur.csv'), dtype=str, keep_default_na=False)
pf2 = pd.read_csv(os.path.join(TMP, 'program_fitur.csv'), dtype=str, keep_default_na=False)
ck(pf.equals(pf2), f'bagian data peta_ip.py mereproduksi program_fitur.csv Peta IP persis ({len(pf)} baris)')

# ------------------------------------------------------------------ util


def to_w(g):
    g = g.copy()
    if g.crs is None:
        g = g.set_crs(E)
    g['geometry'] = shapely.force_2d(g.geometry.values)
    return g.to_crs(W)


def rd(p):
    g = gpd.read_file(p)
    if g.crs is None:
        g = g.set_crs(E)
    g['geometry'] = shapely.force_2d(g.geometry.values)
    return g.to_crs(E)


def clean(v):
    if v is None:
        return None
    if isinstance(v, float) and (math.isnan(v) or math.isinf(v)):
        return None
    if isinstance(v, (np.integer,)):
        return int(v)
    if isinstance(v, (np.floating,)):
        return None if np.isnan(v) else float(v)
    return v


def rnd(o, n=6):
    if isinstance(o, float):
        return round(o, n)
    if isinstance(o, (list, tuple)):
        return [rnd(x, n) for x in o]
    return o


SIZES = {}


def write_geojson(g, name, props=None):
    """g dalam CRS apa pun → EPSG:4326, 6 desimal."""
    g = to_w(g)
    cols = props if props is not None else [c for c in g.columns if c != 'geometry']
    feats = []
    for _, r in g.iterrows():
        if r.geometry is None or r.geometry.is_empty:
            continue
        geom = mapping(r.geometry)
        geom = json.loads(json.dumps(geom), parse_float=lambda s: round(float(s), 6))
        feats.append({'type': 'Feature', 'properties': {c: clean(r[c]) for c in cols}, 'geometry': geom})
    fc = {'type': 'FeatureCollection', 'features': feats}
    p = os.path.join(OUT, name + '.geojson')
    with open(p, 'w', encoding='utf-8') as f:
        json.dump(fc, f, ensure_ascii=False, separators=(',', ':'))
    SIZES[name + '.geojson'] = os.path.getsize(p)
    return fc


def write_json(o, name):
    p = os.path.join(OUT, name)
    with open(p, 'w', encoding='utf-8') as f:
        json.dump(o, f, ensure_ascii=False, separators=(',', ':'))
    SIZES[name] = os.path.getsize(p)


def lonlat(xy):
    p = gpd.GeoSeries([Point(xy)], crs=E).to_crs(W).iloc[0]
    return [round(p.x, 6), round(p.y, 6)]


def polyonly(gs):
    """make_valid + ambil bagian poligon saja (buang garis/titik sisa)."""
    from shapely.ops import unary_union
    out = []
    for g in shapely.make_valid(np.asarray(gs.values)):
        if g is None or g.is_empty:
            out.append(None); continue
        if g.geom_type in ('Polygon', 'MultiPolygon'):
            out.append(g); continue
        ps = [x for x in getattr(g, 'geoms', []) if x.geom_type in ('Polygon', 'MultiPolygon')]
        out.append(unary_union(ps) if ps else None)
    return gpd.GeoSeries(out, index=gs.index, crs=gs.crs)


def ha(g):
    return round(g.area / 1e4, 2)

# ------------------------------------------------------------------ 1. dasar
wp = rd(os.path.join(BW, 'WilayahPerencanaan.shp'))
DESA = wp[['NAMOBJ', 'WADMKC', 'geometry']].rename(columns={'NAMOBJ': 'desa', 'WADMKC': 'kecamatan'})
DESA['LUAS_HA'] = ha(DESA.geometry)
kec = rd(os.path.join(BW, 'BatasAdministrasiKecamatan.shp'))
pant = rd(os.path.join(BW, 'GarisPantai.shp'))
b12 = rd(os.path.join(BW, 'BatasKawasanLaut12Mil.shp'))
WPU = DESA.union_all()
kec_in = kec[kec.intersects(WPU.buffer(-50))] if 'WADMKC' in kec else kec
def _b(jenis, nama, geom, kecamatan=None, luas=None):
    n = len(geom)
    return gpd.GeoDataFrame(dict(jenis=[jenis] * n, nama=list(nama) if not isinstance(nama, str) else [nama] * n,
                                 kecamatan=list(kecamatan) if kecamatan is not None else [None] * n,
                                 LUAS_HA=list(luas) if luas is not None else [None] * n), geometry=list(geom), crs=E)


_laut0 = rd(ZIP + 'Pola_Ruang_Laut_Final.shp')
COAST = DESA.union_all().boundary.intersection(_laut0.union_all().buffer(400))   # GarisPantai.shp memuat banyak garis darat; dipakai tepi wilayah yang berbatasan dengan laut
KNAME = 'WADMKC' if 'WADMKC' in kec.columns else 'NAMOBJ'
batas = pd.concat([_b('desa', DESA.desa, DESA.geometry.boundary, DESA.kecamatan, DESA.LUAS_HA),
                   _b('kecamatan', kec_in[KNAME], kec_in.geometry.boundary),
                   _b('garis_pantai', 'Garis pantai (tepi wilayah perencanaan yang berbatasan dengan laut)', [COAST]),
                   _b('batas_12mil', 'Batas kawasan laut 12 mil', b12.geometry.boundary if b12.geom_type.str.contains('Polygon').any() else b12.geometry)],
                  ignore_index=True)
batas['geometry'] = batas.geometry.simplify(3)
write_geojson(batas, 'batas')
dp = DESA.copy(); dp['geometry'] = dp.geometry.simplify(3)
write_geojson(dp, 'desa')                      # poligon desa (isi peran simpul, pencarian, #desa)
log('dasar')

# ------------------------------------------------------------------ 2. unsur bernomor
S, P = 'struktur', 'pola'
TAH = {1: 'I', 2: 'II', 3: 'III', 4: 'IV'}
KEY2NO = {k: e['no'] for k, e in EL.items()}
NO2KEY = {(e['peta'], e['no']): k for k, e in EL.items()}
GEO_OF = defaultdict(list)                     # fitur -> unsur yang dibentuknya
for k, e in EL.items():
    for f in e['geo']:
        GEO_OF[f].append(k)

lay = {l: gpd.read_file(GPKG, layer=l) for l in ['ip_poligon', 'ip_garis', 'ip_titik']}
have = set().union(*[set(g.ID_FITUR) for g in lay.values()])
missing = sorted({f for e in EL.values() for f in e['geo']} - have)
# fitur pembentuk unsur yang tidak ada di ip_* (mis. desa Segaran) diambil dari FEAT peta_ip
extra = defaultdict(list)
for f in missing:
    r = FEAT[f]; g = r['geometry']
    kind = 'ip_poligon' if 'Polygon' in g.geom_type else 'ip_garis' if 'Line' in g.geom_type else 'ip_titik'
    extra[kind].append(dict(ID_FITUR=f, nama=r.get('nama'), layer=r.get('layer'), status=r.get('status', 'ada'), sumber=r.get('sumber'), geometry=g))
if missing:
    Q.append(f'Fitur pembentuk unsur yang tidak ada di IP_Spasial.gpkg, diambil dari `peta_ip.py` (FEAT): {", ".join(missing)}')


def lbl(k):
    e = EL[k]
    return ('S' if e['peta'] == S else 'P') + str(e['no'])


UN = {}
for lname, fn in [('ip_poligon', 'unsur_poligon'), ('ip_garis', 'unsur_garis'), ('ip_titik', 'unsur_titik')]:
    g = lay[lname].copy()
    if extra.get(lname):
        g = pd.concat([g, gpd.GeoDataFrame(extra[lname], crs=E)], ignore_index=True)
    g = g.rename(columns={'UNSUR': 'UNSUR_PROG'})
    ks = [sorted(GEO_OF.get(f, []), key=lambda k: (EL[k]['peta'] != S, EL[k]['no'])) for f in g.ID_FITUR]
    g['UNSUR_KEY'] = ['; '.join(x) for x in ks]
    g['NO_UNSUR'] = ['; '.join(lbl(k) for k in x) for x in ks]
    g['PETA'] = ['; '.join(sorted({EL[k]['peta'] for k in x})) for x in ks]
    g['NAMA_UNSUR'] = ['; '.join(EL[k]['t'] for k in x) for x in ks]
    g['KELOMPOK'] = ['; '.join(sorted({EL[k]['sec'] for k in x if EL[k]['sec']})) for x in ks]
    if 'Polygon' in g.geom_type.iloc[0] or lname == 'ip_poligon':
        g['LUAS_GEOM_HA'] = ha(g.geometry)
        g['geometry'] = g.geometry.simplify(2)
    if lname == 'ip_garis':
        g['PANJANG_KM'] = (g.geometry.length / 1000).round(2)
        g['geometry'] = g.geometry.simplify(2)
    keep = [c for c in ['ID_FITUR', 'nama', 'layer', 'status', 'sumber', 'KODE_PROG', 'N_PROG', 'TAHAP_MULAI', 'PROG_THI', 'PROG_THII',
                        'PROG_THIII', 'PROG_THIV', 'UNSUR_PROG', 'UNSUR_KEY', 'NO_UNSUR', 'PETA', 'NAMA_UNSUR', 'KELOMPOK', 'DESA',
                        'HIRARKI', 'PERAN', 'SUMBER_PERAN', 'LUAS_HA', 'LUAS_GEOM_HA', 'PANJANG_KM'] if c in g.columns]
    UN[fn] = g
    write_geojson(g[keep + ['geometry']], fn, keep)
FID_FILE = {f: fn for fn, g in UN.items() for f in g.ID_FITUR}

# unsur.json: metadata unsur bernomor (nomor, nama, kelompok, program per tahap, rujukan silang, titik nomor)
unsur = []
for k, e in EL.items():
    geoms = [FEAT[f]['geometry'] for f in e['geo']]
    st = 'indikatif' if any(FEAT[f].get('status') == 'indikatif' for f in e['geo']) else 'ada'
    by = OrderedDict((TAH[t], [c for c in e['codes'] if PR[c]['tahap'] == t]) for t in (1, 2, 3, 4))
    polys = [g for f, g in zip(e['geo'], geoms) if 'Polygon' in g.geom_type and not f.startswith('D:')]
    lines = [g for g in geoms if 'Line' in g.geom_type]
    G = el_geom(e)
    desa_in = sorted(DESA[DESA.intersects(G.buffer(1))].desa) if not G.is_empty else []
    bb = gpd.GeoSeries([G], crs=E).to_crs(W).total_bounds
    xr = []
    for txt, tgt in e['xref']:
        xr.append(dict(teks=txt, ke=tgt, peta=EL[tgt]['peta'], no=EL[tgt]['no']))
    unsur.append(dict(
        key=k, peta=e['peta'], no=e['no'], nama=e['t'], kelompok=e['sec'], kelompok_nama=SEC.get(e['sec']) if e['sec'] else None,
        status=st, fitur=e['geo'], kode_zona=[f for f in e['geo'] if re.match(r'^(K[A-Z]|AL-)', f)],
        program=e['codes'], program_tahap=by, n_program=len(e['codes']),
        tahap_mulai=[TAH[t] for t in (1, 2, 3, 4) if by[TAH[t]]],
        rujukan_silang=xr, titik_nomor=lonlat(el_xy(e)), bbox=[round(float(v), 6) for v in bb],
        luas_ha=round(sum(g.area for g in polys) / 1e4, 2) if polys else None,
        panjang_km=round(sum(g.length for g in lines) / 1000, 2) if lines else None, desa=desa_in))
write_json(dict(kelompok=SEC, unsur=unsur), 'unsur.json')
log('unsur', len(unsur))

# ------------------------------------------------------------------ 3. lapisan khusus dari gpkg
spec = [('Kawasan_Pelabuhan_Perikanan', 'kpp'), ('Pelabuhan_Sendangbiru', 'pelabuhan'), ('Jalur_Evakuasi', 'evakuasi_jalur'), ('PPP_terkoreksi', 'ppp')]
for l, fn in spec:
    g = gpd.read_file(GPKG, layer=l)
    if 'status' in g.columns:
        g['STATUS'] = g['status']
    else:
        g['STATUS'] = 'indikatif'
    if fn == 'ppp':
        g['CATATAN'] = 'menunggu konfirmasi; titik = centroid KPP/01 hasil digitasi (titik SHP asli tidak ditampilkan)'
    if fn == 'kpp':
        g['LUAS_GEOM_HA'] = ha(g.geometry)
    write_geojson(g, fn)
# simpul: dua versi peran
sim = gpd.read_file(GPKG, layer='Simpul_Desa')
b7 = gpd.read_file(os.path.join(B4, 'output', 'atlas', 'data', 'simpul_desa.geojson')).set_index('desa')
sim['desa'] = sim.ID_FITUR.str.replace('SIM:', '', regex=False)
sim['PERAN_IP'] = sim.HIRARKI
sim['PERAN_IP_KET'] = sim.PERAN
sim['SUMBER_IP'] = 'Indikasi Program (Revisi Konsep).xlsx, Strategi 5–6 (peta_ip.py PERAN)'
sim['PERAN_B7'] = [b7.kategori_b7.get(d) for d in sim.desa]
sim['SKOR_B7'] = [clean(b7.skor_b7.get(d)) for d in sim.desa]
sim['ARAHAN_B7'] = [b7.arahan_b7.get(d) for d in sim.desa]
sim['SUMBER_B7'] = 'Bab VII §7.1.3.5 skor kelengkapan (Claude outputs/Bab_IV_v2/output/atlas/data/simpul_desa.geojson)'
sim['STATUS'] = sim.status
for d in sim.desa:
    if not b7.kategori_b7.get(d):
        Q.append(f'Peran Bab VII untuk simpul {d} tidak ada di simpul_desa.geojson (kategori_b7 kosong) → ditampilkan "data belum tersedia".')
write_geojson(sim, 'simpul', ['ID_FITUR', 'desa', 'nama', 'STATUS', 'sumber', 'PERAN_IP', 'PERAN_IP_KET', 'SUMBER_IP', 'PERAN_B7', 'SKOR_B7',
                              'ARAHAN_B7', 'SUMBER_B7', 'KODE_PROG', 'UNSUR'])
log('lapisan khusus')

# ------------------------------------------------------------------ 4. pola laut, ekosistem, unsur baru
laut = rd(ZIP + 'Pola_Ruang_Laut_Final.shp')
laut['LUAS_HA'] = ha(laut.geometry)
laut['LUAS_HA_SHP'] = gpd.read_file(ZIP + 'Pola_Ruang_Laut_Final.shp').LUAS_HA.values
laut['geometry'] = laut.geometry.simplify(2)
write_geojson(laut, 'pola_laut', ['KODE', 'KAWASAN', 'ZONA', 'SUBZONA', 'LUAS_HA', 'LUAS_HA_SHP', 'SUMBER', 'desa_terd'])
kar = rd(ZIP + 'Terumbu_Karang_Laut.shp'); kar['LUAS_HA'] = ha(kar.geometry); kar['geometry'] = kar.geometry.simplify(2)
write_geojson(kar, 'karang', ['NAMA', 'SUMBER', 'LUAS_HA'])
mig = rd(os.path.join(BW, 'Pola_Ruang_Laut_AlurMigrasi.shp'))
mig['LUAS_HA'] = ha(mig.geometry)
mig['CATATAN'] = 'sumber Perda Jatim 1/2018, perlu pemutakhiran'
mig['geometry'] = mig.geometry.simplify(5)
write_geojson(mig, 'migrasi', ['NAMOBJ', 'REMARK', 'SBDATA', 'LUAS_HA', 'CATATAN'])
sem = rd(ZIP + 'Sempadan_Pantai_100m.shp'); sem['LUAS_HA'] = ha(sem.geometry); sem['geometry'] = sem.geometry.simplify(2)
write_geojson(sem, 'sempadan', ['desa', 'LUAS_HA', 'KET'])
grm = rd(ZIP + 'Pergaraman_Darat.shp'); grm['LUAS_HA'] = ha(grm.geometry)
grm['KODE'] = ['KPU-G/01' if d == 'Gajahrejo' else 'KPU-G/02' if d == 'Sindurejo' else None for d in grm.desa]
write_geojson(grm, 'garam', ['KODE', 'desa', 'LUAS_HA', 'KET'])
pol = UN['unsur_poligon']
for fn, pre in [('tambak', 'KPU-BD-T'), ('industri', 'KPU-I')]:
    g = pol[pol.ID_FITUR.str.startswith(pre)].copy()
    g['KODE'] = g.ID_FITUR; g['LUAS_HA'] = g.LUAS_GEOM_HA; g['BARU'] = True
    write_geojson(g, fn, ['KODE', 'nama', 'status', 'sumber', 'LUAS_HA', 'BARU', 'NO_UNSUR'])
par = rd(ZIP + 'Pariwisata_Rev.shp')
write_geojson(par, 'wisata', [c for c in par.columns if c != 'geometry'])
tk = rd(ZIP + 'Titik_Kumpul_Evakuasi.shp')
write_geojson(tk, 'titik_kumpul', ['KODE', 'JENIS', 'PANTAI', 'SUMBER'])
log('pola laut')

# ------------------------------------------------------------------ 5. pola darat (dissolve per kelas per desa, coverage_simplify ±5 m)
darat = rd(os.path.join(BW, 'Pola_Ruang_Darat.shp'))
darat['geometry'] = polyonly(darat.geometry); darat = darat[darat.geometry.notna()]
ov = gpd.overlay(darat[['NAMOBJ', 'geometry']], DESA[['desa', 'geometry']], how='intersection', keep_geom_type=True)
dz = ov.dissolve(by=['NAMOBJ', 'desa'], as_index=False)
dz['LUAS_HA'] = ha(dz.geometry)
try:
    dz['geometry'] = shapely.coverage_simplify(dz.geometry.values, 5)
    simp = 'coverage_simplify 5 m'
except Exception as ex:   # bila cakupan tidak valid
    dz['geometry'] = dz.geometry.simplify(5)
    simp = f'simplify 5 m (coverage_simplify gagal: {ex})'
dz = dz[~dz.geometry.is_empty]
write_geojson(dz, 'pola_darat', ['NAMOBJ', 'desa', 'LUAS_HA'])
log('pola darat', len(dz), simp)

# ------------------------------------------------------------------ 6. struktur prasarana
jal = rd(os.path.join(BW, 'Strukturs', 'Jaringan_Jalan.shp'))
jal['geometry'] = jal.geometry.simplify(2)
write_geojson(jal, 'jalan', ['Kelas'])
tel = rd(os.path.join(BW, 'Strukturs', 'Jaringan_Telekomunikasi.shp'))
write_geojson(tel, 'telekom', [c for c in ['NAMOBJ', 'JNSRSR', 'STSJRN', 'REMARK'] if c in tel])
irg = rd(os.path.join(BW, 'Strukturs', 'Jaringan_Sumber_Daya_Air.shp')); irg['geometry'] = irg.geometry.simplify(2)
write_geojson(irg, 'irigasi', [c for c in ['NAMOBJ', 'JNSRSR', 'STSJRN', 'REMARK'] if c in irg])
# lapisan struktur tambahan (Strukturs: Industri_Perikanan, Pariwisata, Pergaraman, KNMP, Ketenagalistrikan)
irg['ORDE'] = irg['NAMOBJ'].str.replace('Jaringan Irigasi ', '', regex=False)
write_geojson(irg, 'irigasi', [c for c in ['NAMOBJ', 'ORDE', 'REMARK'] if c in irg])
ST_DIR = os.path.join(BW, 'Strukturs')
def _desa_dekat(g):   # desa yang memuat titik; bila titik di pantai/luar poligon: desa terdekat
    return DESA.loc[DESA.distance(g).idxmin(), 'desa']
ip_ = rd(os.path.join(ST_DIR, 'Industri_Perikanan.shp'))
KLS = {'PPI': 'ppi', 'Pusat Pengolahan Hasil Perikanan': 'pusat', 'Pembekuan Ikan': 'beku', 'Pengalengan Ikan': 'kaleng', 'Sarana Produksi Perikanan': 'sarana'}
ip_ = ip_[ip_.layer != 'PPP'].copy()        # titik PPP asli tidak ditampilkan (PRD §2: pakai PPP_terkoreksi)
ip_['KELAS'] = ip_.layer.map(KLS)
ip_['desa'] = [_desa_dekat(g) for g in ip_.geometry]
write_geojson(ip_, 'industri_titik', ['nama', 'layer', 'KELAS', 'desa'])
pw = rd(os.path.join(ST_DIR, 'Pariwisata.shp'))
pw['desa'] = [_desa_dekat(g) for g in pw.geometry]
write_geojson(pw, 'pariwisata_titik', ['Name', 'desa'])
pg_ = rd(os.path.join(ST_DIR, 'Pergaraman.shp'))
pg_['desa'] = [_desa_dekat(g) for g in pg_.geometry]
write_geojson(pg_, 'pergaraman_titik', ['Name', 'desa'])
li = rd(os.path.join(ST_DIR, 'Jaringan_Ketenagalistrikan.shp'))
li = li[li.Listrik == 'SUTR'].copy(); li['geometry'] = li.geometry.simplify(3)
write_geojson(li, 'listrik', ['Listrik'])
kn = rd(os.path.join(ST_DIR, 'KNMP.shp'))
_ks = openpyxl.load_workbook(XLSX)['Kesesuaian SHP']
_row = next(r for r in _ks.iter_rows(min_row=2, values_only=True) if r[1] and 'KNMP' in str(r[1]))
kn['desa'] = [_desa_dekat(g) for g in kn.geometry]
_tsr = rd(os.path.join(B4, 'data', 'bahaya_indeks', 'Tsunami.shp'))
kn['TSUNAMI'] = [({1: 'rendah', 2: 'sedang', 3: 'tinggi'}.get(int(_tsr[_tsr.contains(g)].gridcode.max())) if _tsr.contains(g).any() else 'di luar kelas') for g in kn.geometry]
kn['STATUS'] = 'bersyarat; tidak ada program KNMP di Indikasi Program (139 program tidak berubah)'
kn['DATA_SHP'] = _row[2]; kn['RUJUKAN'] = _row[3]; kn['STATUS_KELOMPOK'] = _row[4]; kn['TINDAK_LANJUT'] = _row[5]
kn['SUMBER'] = 'BAHAN WEBGIS/Strukturs/KNMP.shp; xlsx sheet Kesesuaian SHP no. 4'
write_geojson(kn, 'knmp', ['Nama', 'desa', 'TSUNAMI', 'STATUS', 'DATA_SHP', 'RUJUKAN', 'STATUS_KELOMPOK', 'TINDAK_LANJUT', 'SUMBER'])
log('struktur')
# ---- #cerita (M4): salin angka bersumber dari atlas Bab IV v2 (const K) dan konsep.json (Bab VII S-2); tidak menambah angka
_atl = open(os.path.join(B4, 'output', 'atlas', 'index.html'), encoding='utf-8').read()
_i = _atl.index('const K = ') + len('const K = ')
_K, _ = json.JSONDecoder().raw_decode(_atl[_i:])
_kj = json.load(open(os.path.join(B4, 'data', 'konsep.json'), encoding='utf-8'))
write_json(dict(
    _catatan='Disalin apa adanya dari Claude outputs/Bab_IV_v2/output/atlas/index.html (objek K: sumber Bab IV) dan Claude outputs/Bab_IV_v2/data/konsep.json (bab7.s2: Bab VII). Tidak ada angka baru.',
    konsep=_K['konsep'], unsur=_K['unsur'], angka_kunci=_K['angka_kunci'], angka_kunci_tab1=_K['angka_kunci_tab1'], desa=_K['desa'],
    tsunami_per_desa=_K['tsunami_per_desa_tabel_2_36'], komposisi_500m=_K['komposisi_500m'], teori=_K['teori'], integrasi_BE=_K['integrasi_BE'],
    kebijakan=_K['kebijakan'], strategi=_K['strategi'], cerita_atlas=_K['cerita'], s2=_kj['bab7']['s2']), 'cerita.json')

# ------------------------------------------------------------------ 7. bahaya
KELAS = {1: 'rendah', 2: 'sedang', 3: 'tinggi'}
ts = rd(os.path.join(B4, 'data', 'bahaya_indeks', 'Tsunami.shp'))
ts['geometry'] = polyonly(ts.geometry); ts = ts[ts.geometry.notna()]
tso = gpd.overlay(ts[['gridcode', 'geometry']], DESA[['desa', 'kecamatan', 'geometry']], how='intersection', keep_geom_type=True)
tsd = tso.dissolve(by=['gridcode', 'desa'], as_index=False)
tsd['KELAS'] = tsd.gridcode.map(KELAS); tsd['LUAS_HA'] = ha(tsd.geometry)
TS_E = tsd.copy()
tsd['geometry'] = tsd.geometry.simplify(4)
tsd['SUMBER'] = 'Indeks bahaya tsunami SHP kelompok (Bab_IV_v2/data/bahaya_indeks/Tsunami.shp); gridcode 1 rendah, 2 sedang, 3 tinggi'
write_geojson(tsd, 'krb_tsunami', ['KELAS', 'gridcode', 'desa', 'kecamatan', 'LUAS_HA', 'SUMBER'])
bl = []
for nm, f, kode in [('banjir', 'Banjir.shp', 2), ('longsor', 'Longsor.shp', 3)]:
    g = rd(os.path.join(B4, 'data', 'bahaya_indeks', f)); g = g[g.gridcode == kode]
    g['geometry'] = polyonly(g.geometry); g = g[g.geometry.notna()]
    o = gpd.overlay(g[['geometry']], DESA[['desa', 'geometry']], how='intersection', keep_geom_type=True).dissolve(by='desa', as_index=False)
    o['BAHAYA'] = nm; o['KELAS'] = 'tinggi'; o['LUAS_HA'] = ha(o.geometry); o['geometry'] = o.geometry.simplify(5)
    o['SUMBER'] = f'Indeks bahaya {nm} SHP kelompok ({f}, gridcode {kode} = tinggi)'
    bl.append(o)
write_geojson(pd.concat(bl, ignore_index=True), 'bahaya_lain', ['BAHAYA', 'KELAS', 'desa', 'LUAS_HA', 'SUMBER'])
log('bahaya')

# ------------------------------------------------------------------ 8. konsep (M4)
for f in ['koridor', 'klaster', 'desa_konsep', 'penempatan', 'pantai']:
    g = rd(os.path.join(B4, 'output', 'atlas', 'data', f + '.geojson'))
    if g.geom_type.str.contains('Polygon|Line').any():
        g['geometry'] = g.geometry.simplify(5)
    write_geojson(g, 'konsep_' + f.replace('desa_konsep', 'desa'))
log('konsep')

# ------------------------------------------------------------------ 9. program.json
ISU = {'3.1': 'Ketimpangan ekonomi', '3.2': 'Mata pencaharian', '3.3': 'Bencana', '3.4': 'Potensi sumber daya'}
ws = openpyxl.load_workbook(XLSX)['IP Berbasis Konsep']
PFU = pf.drop_duplicates('kode').set_index('kode')
FIT = pf[pf.id_fitur != ''].groupby('kode').id_fitur.apply(lambda s: sorted(set(s))).to_dict()
progs, cur_u, cur_s = [], None, None
UNSUR_NAMA, STRAT_NAMA = OrderedDict(), OrderedDict()


def num(v):
    try:
        return int(v)
    except (TypeError, ValueError):
        return v


for r in ws.iter_rows(min_row=4):
    a, b = r[0].value, r[1].value
    if a is None:
        continue
    if b is None:
        t = str(a).strip()
        m = re.match(r'^([A-E])\.\s*(U\d)?\s*(.*)$', t)
        if m:
            cur_u = m.group(2) or 'Penunjang'
            UNSUR_NAMA[cur_u] = t; cur_s = None
            continue
        m = re.match(r'^Strategi (\d+)', t)
        if m:
            cur_s = int(m.group(1)); STRAT_NAMA[cur_s] = t
        continue
    k = str(a).strip()
    yrs = [2026 + j for j in range(20) if r[6 + j].fill.fill_type]
    nama = b.strip()
    nom, rinc = (nama.split(': ', 1) + [''])[:2] if ': ' in nama else (nama, '')
    dasar = r[34].value or ''
    pre = []
    m = re.search(r'menunggu ([\d\.,\s P]+)', dasar)
    if m:
        pre = [x.strip() for x in m.group(1).split(',') if re.match(r'^(\d+|P)\.\d+$', x.strip())]
    u = PFU.loc[k] if k in PFU.index else None
    progs.append(OrderedDict(
        kode=k, nama=nama, nomenklatur=nom, rincian=rinc, lokasi=r[2].value, besaran=r[3].value, dana=r[4].value, instansi=r[5].value,
        kewenangan=r[30].value, kode_nomenklatur=r[31].value, program_nomenklatur=r[32].value, sub_kegiatan=r[33].value,
        isu=[x.strip() for x in str(r[26].value or '').split(',') if x.strip()], strategi=num(r[27].value), unsur_konsep=cur_u,
        rujukan=r[28].value, kode_asal=r[29].value, TAHUN_AKTIF=yrs, TAHAP_MULAI=TAH[1 if min(yrs) <= 2030 else 2 if min(yrs) <= 2035 else 3 if min(yrs) <= 2040 else 4],
        U=num(r[35].value), S=num(r[36].value), G=num(r[37].value), skor=num(r[38].value), prioritas=r[39].value, dasar_tahapan=dasar,
        prasyarat=pre, PETA=u['peta'] if u is not None else None,
        NO_UNSUR=(int(float(u['no_unsur'])) if u is not None and u['no_unsur'] else None),
        UNSUR_KEY=NO2KEY.get((u['peta'], int(float(u['no_unsur'])))) if u is not None and u['no_unsur'] else None,
        RUJUKAN_SILANG=(u['rujukan_silang'] or None) if u is not None else None,
        status_ruang=u['status'] if u is not None else None, fitur=FIT.get(k, [])))
write_json(dict(isu=ISU, unsur_konsep=UNSUR_NAMA, strategi=STRAT_NAMA, program=progs), 'program.json')
log('program', len(progs))

# ------------------------------------------------------------------ 10. palette.json (dari SUMBER_SIMBOLOGI.md) + kelas yang tampil
pal = OrderedDict()
for line in open(os.path.join(PIP, 'SUMBER_SIMBOLOGI.md'), encoding='utf-8'):
    c = [x.strip() for x in line.strip().strip('|').split('|')]
    if len(c) == 6 and re.match(r'^#[0-9a-f]{6}$', c[2]):
        pal[c[0]] = dict(hex=c[2], rgb=[int(x) for x in c[1].split(',')], sumber=c[3], rujukan=c[4], cara=c[5], asal='SUMBER_SIMBOLOGI.md')
EXTRA_SRC = 'studio Bab IV v2 (Claude outputs/Bab_IV_v2/src/style.py) — tidak ada di SUMBER_SIMBOLOGI.md'
extra_pal = OrderedDict([
    ('Tsunami tinggi', ('#dc2626', EXTRA_SRC)), ('Tsunami sedang', ('#f97316', EXTRA_SRC)), ('Tsunami rendah', ('#fde68a', EXTRA_SRC)),
    ('Nomor unsur struktur', ('#37474f', 'peta_ip.py rev01 (lingkaran nomor Peta Struktur/Tahap)')),
    ('Nomor unsur pola', ('#00695c', 'peta_ip.py rev01 (kotak nomor Peta Pola/Tahap)')),
])
BH = 'BUKU HITAM (Pedoman Pemetaan RZ WP-3-K, KKP 2016)'
for k, h, src_, ref, cara in [
        ('PPI / TPI', '#000000', BH, 'Tabel L4.10 D.1 Pelabuhan Perikanan, hlm. 221', 'ikon ikan (bentuk dari legenda studio)'),
        ('Rencana pusat pertumbuhan (desa pengolahan ikan)', '#ee6000', BH, 'Tabel L4.8 no. 9 Industri Kelautan dan Perikanan, hlm. 214', 'ikon rumah'),
        ('Industri pembekuan ikan', '#ee6000', BH, 'Tabel L4.8 no. 9b Industri Pembekuan, hlm. 214', 'ikon kristal es'),
        ('Industri pengalengan ikan', '#ee6000', BH, 'Tabel L4.8 no. 9b Industri Pengalengan, hlm. 215', 'ikon kaleng'),
        ('Sarana produksi perikanan', '#ee6000', BH, 'Tabel L4.8 no. 9a Industri Pengolahan Perikanan, hlm. 214 (sarana produksi pengolahan ikan)', 'ikon kotak'),
        ('Jaringan listrik SUTR', '#267300', BH, 'Tabel L4.3 B.5 Jaringan distribusi, hlm. 188', 'garis putus'),
        ('Jaringan irigasi primer', '#000000', BH, 'Tabel L4.5 no. 10 Jaringan Irigasi, hlm. 191', 'garis tebal'),
        ('Jaringan irigasi sekunder', '#000000', BH, 'Tabel L4.5 no. 10 Jaringan Irigasi, hlm. 191', 'garis putus'),
        ('Jaringan irigasi tersier', '#000000', BH, 'Tabel L4.5 no. 10 Jaringan Irigasi, hlm. 191', 'garis titik-titik'),
        ('Jalan lingkungan', '#b2b2ff', 'TIDAK ADA di BUKU HITAM — sementara warna Jalan lokal (lihat PERTANYAAN.md)', 'Tabel L4.2 hanya tol/arteri/kolektor/lokal', 'garis tipis'),
        ('Jalan lain / belum terklasifikasi', '#b2b2ff', 'TIDAK ADA di BUKU HITAM — sementara warna Jalan lokal (lihat PERTANYAAN.md)', 'Tabel L4.2 hanya tol/arteri/kolektor/lokal', 'garis putus tipis'),
        ('KNMP (Kampung Nelayan Merah Putih)', '#b33b35', 'TIDAK ADA di BUKU HITAM — warna dari legenda studio (gambar pengguna, 9 Des 2026)', '', 'ikon bintang')]:
    pal[k] = dict(hex=h, rgb=[int(h[i:i + 2], 16) for i in (1, 3, 5)], sumber=src_, rujukan=ref, cara=cara, asal='tambahan build_data.py (Strukturs)')
ST4 = 'studio Bab IV v2 (Claude outputs/Bab_IV_v2/src/style.py, 32_peta_konsep_v3.py) — tidak ada di SUMBER_SIMBOLOGI.md'
for k, h, ref, cara in [
        ('Koridor olahan', '#ea580c', 'PALET U3_aliran_nilai; C_OLAH', 'garis tebal'),
        ('Koridor pemasaran', '#7c2d12', 'C_PASAR', 'garis putus'),
        ('Rute wisata antarklaster', '#7c3aed', 'PALET wisata_pantai', 'garis titik-titik'),
        ('Akses pantai', '#7c3aed', 'PALET wisata_pantai (akses, tipis)', 'garis tipis'),
        ('Klaster wisata', '#7c3aed', 'PALET wisata_pantai', 'isian transparan'),
        ('Destinasi pantai (konsep)', '#7c3aed', 'PALET wisata_pantai', 'titik'),
        ('Penempatan: hanya fungsi tepi air', '#dc2626', 'ATURAN_PENEMPATAN tepi_air', 'isian'),
        ('Penempatan: penyangga/lindung', '#15803d', 'ATURAN_PENEMPATAN lindung', 'isian'),
        ('Penempatan: bukan untuk simpul', '#a16207', 'ATURAN_PENEMPATAN tidak_simpul', 'isian'),
        ('Penempatan: boleh simpul/fasilitas', '#0f766e', 'ATURAN_PENEMPATAN boleh', 'isian'),
        ('Konsep: simpul jangkar', '#1d4ed8', 'PALET U1_jangkar', 'isian desa'),
        ('Konsep: simpul utama', '#0f766e', 'PALET U2_simpul_desa', 'isian desa'),
        ('Konsep: simpul pendukung', '#5eead4', 'PALET U2_pendukung', 'isian desa'),
        ('Unsur U1', '#1d4ed8', 'UNSUR_WARNA U1', 'grafik'), ('Unsur U2', '#0f766e', 'UNSUR_WARNA U2', 'grafik'),
        ('Unsur U3', '#ea580c', 'UNSUR_WARNA U3', 'grafik'), ('Unsur U4', '#dc2626', 'UNSUR_WARNA U4', 'grafik'), ('Netral', '#64748b', 'PALET netral', 'grafik'),
        ('Skenario S-0', '#94a3b8', 'netral (grafik)', 'garis'), ('Skenario S-1', '#64748b', 'PALET netral', 'garis'), ('Skenario S-2', '#ea580c', 'PALET U3_aliran_nilai', 'garis tebal')]:
    pal[k] = dict(hex=h, rgb=[int(h[i:i + 2], 16) for i in (1, 3, 5)], sumber=ST4, rujukan=ref, cara=cara, asal='tambahan build_data.py (#cerita)')
Q.append('Warna lapisan konsep #cerita (koridor, klaster, penempatan, hierarki konsep, skenario) diambil dari studio Bab IV v2, bukan SUMBER_SIMBOLOGI.md.')
Q.append('KNMP tidak ada di BUKU HITAM; warna #b33b35 diambil dari gambar legenda studio. Jalan lingkungan dan jalan lain/belum terklasifikasi tidak ada di Tabel L4.2; sementara memakai warna jalan lokal dengan garis lebih tipis/putus.')
for k, (h, s) in extra_pal.items():
    rgb = [int(h[i:i + 2], 16) for i in (1, 3, 5)]
    pal[k] = dict(hex=h, rgb=rgb, sumber=s, rujukan='', cara='', asal='tambahan build_data.py')
# lapisan bahaya lain & konsep: tanpa sumber warna → abu-abu netral, ditandai
for k in ['Banjir tinggi', 'Longsor tinggi']:
    pal[k] = dict(hex='#6b7280' if 'Banjir' in k else '#92400e', rgb=None, sumber='TIDAK ADA SUMBER — sementara (lihat PERTANYAAN.md)', rujukan='',
                  cara='arsir', asal='tambahan build_data.py')
for k in pal:
    if pal[k]['rgb'] is None:
        h = pal[k]['hex']; pal[k]['rgb'] = [int(h[i:i + 2], 16) for i in (1, 3, 5)]
Q.append('Warna kelas tsunami (tinggi/sedang/rendah) tidak ada di SUMBER_SIMBOLOGI.md; dipakai warna studio Bab IV v2 (style.py). Mohon konfirmasi atau beri warna resmi.')
Q.append('Warna banjir/longsor kelas tinggi (#risiko, M3) tidak punya sumber; sementara abu-abu (#6b7280) dan cokelat (#92400e) dengan arsir.')
# kelas tampil → kunci palette
KELAS_PAL = OrderedDict()
for kode in laut.KODE:
    KELAS_PAL['laut:' + kode] = ('KPU-W' if kode.startswith('KPU-W') else 'KK-PA-KKP3K' if 'KKP3K' in kode else 'KK-PA-EM' if 'EM' in kode else kode)
for n in sorted(dz.NAMOBJ.unique()):
    KELAS_PAL['darat:' + n] = n
for kel in ['Arteri', 'Kolektor', 'Lokal', 'Lingkungan', 'Belum Terklasifikasi']:
    KELAS_PAL['jalan:' + kel] = {'Arteri': 'Jalan arteri', 'Kolektor': 'Jalan kolektor', 'Lokal': 'Jalan lokal', 'Lingkungan': 'Jalan lingkungan'}.get(kel, 'Jalan lain / belum terklasifikasi')
KELAS_PAL.update({'industri:ppi': 'PPI / TPI', 'industri:pusat': 'Rencana pusat pertumbuhan (desa pengolahan ikan)', 'industri:beku': 'Industri pembekuan ikan', 'industri:kaleng': 'Industri pengalengan ikan', 'industri:sarana': 'Sarana produksi perikanan', 'knmp': 'KNMP (Kampung Nelayan Merah Putih)', 'listrik': 'Jaringan listrik SUTR', 'irigasi:Primer': 'Jaringan irigasi primer', 'irigasi:Sekunder': 'Jaringan irigasi sekunder', 'irigasi:Tersier': 'Jaringan irigasi tersier', 'pariwisata_titik': 'Destinasi pantai', 'pergaraman_titik': 'Pergaraman'})
KELAS_PAL.update({'karang': 'Terumbu karang', 'migrasi': 'Alur migrasi', 'sempadan': 'Sempadan pantai', 'garam': 'Pergaraman',
                  'tambak': 'Kawasan Perikanan Budi Daya', 'industri': 'Kawasan Peruntukan Industri', 'kpp': 'Pelabuhan perikanan (PPP/TPI, KPP)',
                  'pelabuhan': 'Pelabuhan lokal (Sendangbiru)', 'ppp': 'Pelabuhan perikanan (PPP/TPI, KPP)', 'evakuasi': 'Jalur evakuasi',
                  'telekom': 'Menara telekomunikasi', 'irigasi': 'Jaringan irigasi', 'titik_kumpul': 'Titik kumpul / shelter',
                  'wisata': 'Destinasi pantai', 'sempu_struktur': 'Cagar Alam (peta struktur/tahap)', 'simpul:jangkar': 'Simpul jangkar',
                  'simpul:utama': 'Simpul utama', 'simpul:pendukung': 'Simpul pendukung', 'tsunami:tinggi': 'Tsunami tinggi',
                  'tsunami:sedang': 'Tsunami sedang', 'tsunami:rendah': 'Tsunami rendah', 'banjir': 'Banjir tinggi', 'longsor': 'Longsor tinggi',
                  'nomor:struktur': 'Nomor unsur struktur', 'nomor:pola': 'Nomor unsur pola', 'tahap:I': 'Tahap I', 'tahap:II': 'Tahap II',
                  'tahap:III': 'Tahap III', 'tahap:IV': 'Tahap IV', 'latar': 'Laut latar / batas 12 mil / garis pantai'})
write_json(dict(warna=pal, kelas=KELAS_PAL), 'palette.json')

# ------------------------------------------------------------------ 10b. turunan M2–M3: QR, peta lokasi, penyangga, desa, garis pantai SVG
URL = 'https://mirzawibi.github.io/webgis-rzwp3k-sumawe-gedangan/'
import qrcode
qrcode.make(URL, box_size=8, border=2).save(os.path.join(OUT, 'qr.png'))
SIZES['qr.png'] = os.path.getsize(os.path.join(OUT, 'qr.png'))
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
kab = rd(os.path.join(BW, 'BatasAdministrasiKabupaten.shp'))
fig, ax = plt.subplots(figsize=(2.4, 1.6), dpi=150)
jt = kab[kab.WADMPR == 'Jawa Timur'] if 'WADMPR' in kab else kab
jt.plot(ax=ax, color='#e5e7eb', edgecolor='#9ca3af', lw=.3)
kab[kab.WADMKK == 'Malang'].plot(ax=ax, color='#f6c77d', edgecolor='#9ca3af', lw=.3)
DESA.dissolve().plot(ax=ax, color='#c0392b')
ax.set_axis_off(); fig.patch.set_alpha(0); plt.tight_layout(pad=0)
fig.savefig(os.path.join(OUT, 'lokasi.png'), transparent=True); plt.close(fig)
SIZES['lokasi.png'] = os.path.getsize(os.path.join(OUT, 'lokasi.png'))
# penyangga jalan kaki 500/1.000 m di sekitar titik kumpul/shelter (indikatif)
bf = []
for d in (500, 1000):
    g = tk.copy(); g['geometry'] = g.geometry.buffer(d, 32); g['JARAK_M'] = d
    g['KET'] = 'indikatif, bukan analisis waktu evakuasi'
    bf.append(g)
bf = pd.concat(bf, ignore_index=True)
write_geojson(bf, 'penyangga_tk', ['KODE', 'JENIS', 'JARAK_M', 'KET'])
# garis pantai sebagai path SVG (beranda)
gp = COAST.simplify(40)   # garis pantai = tepi wilayah yang berbatasan dengan laut
x0, y0, x1, y1 = gp.bounds
sc = 1000 / (x1 - x0)
parts = []
for ln in getattr(gp, 'geoms', [gp]):
    xy = list(ln.coords)
    if len(xy) < 2:
        continue
    parts.append('M' + 'L'.join(f'{(x - x0) * sc:.1f},{(y1 - y) * sc:.1f}' for x, y in xy))
write_json(dict(w=1000, h=round((y1 - y0) * sc, 1), d=' '.join(parts)), 'pantai_svg.json')
# per desa: zona laut di depannya, titik kumpul terdekat, program
desa_info = OrderedDict()
tkc = tk.copy()
for r in DESA.itertuples():
    c = r.geometry.representative_point()
    dists = tkc.geometry.distance(r.geometry)
    i = dists.idxmin()
    pr_d = sorted({p['kode'] for p in progs if (p['UNSUR_KEY'] and r.desa in next(u['desa'] for u in unsur if u['key'] == p['UNSUR_KEY']))
                   or (p['lokasi'] and re.search(r'\b' + re.escape(r.desa) + r'\b', str(p['lokasi'])))},
                  key=lambda k: [float(x) if x.isdigit() else 999 for x in k.replace('P.', '999.').split('.')])
    desa_info[r.desa] = dict(kecamatan=r.kecamatan, luas_ha=r.LUAS_HA,
                             zona_laut=sorted(laut[laut.desa_terd == r.desa].KODE.tolist()),
                             titik_kumpul_terdekat=dict(kode=tkc.KODE[i], jenis=tkc.JENIS[i], jarak_m=round(float(dists[i]))),
                             program=pr_d, titik=lonlat(c.coords[0]),
                             bbox=[round(float(v), 6) for v in gpd.GeoSeries([r.geometry], crs=E).to_crs(W).total_bounds])
label_laut = [dict(kode=r.KODE, titik=lonlat(r.geometry.representative_point().coords[0])) for r in laut.itertuples()]
# ------------------------------------------------------------------ 11. stats.json
pg = pd.DataFrame(progs)
st = OrderedDict()
st['program_peta'] = pg.PETA.value_counts().to_dict()
st['program_tahap_mulai'] = {t: int((pg.TAHAP_MULAI == t).sum()) for t in ['I', 'II', 'III', 'IV']}
st['program_tahap_peta'] = {t: pg[pg.TAHAP_MULAI == t].PETA.value_counts().to_dict() for t in ['I', 'II', 'III', 'IV']}
st['program_isu'] = {i: int(pg.isu.apply(lambda x: i in x).sum()) for i in ISU}
st['program_kewenangan'] = pg.kewenangan.value_counts().to_dict()
st['program_unsur_konsep'] = pg.unsur_konsep.value_counts().to_dict()
st['program_prioritas'] = pg.prioritas.astype(str).value_counts().to_dict()
st['luas_laut'] = {r.KODE: r.LUAS_HA for r in laut.itertuples()}
st['luas_kpu_w_total'] = round(laut[laut.KODE.str.startswith('KPU-W')].LUAS_HA.sum(), 2)
st['luas_darat_kelas'] = dz.groupby('NAMOBJ').LUAS_HA.sum().round(2).to_dict()
st['luas_darat_desa_kelas'] = {d: g.set_index('NAMOBJ').LUAS_HA.to_dict() for d, g in dz.groupby('desa')}
st['luas_desa'] = DESA.set_index('desa').LUAS_HA.to_dict()
st['tsunami_desa_kelas'] = {d: g.set_index('KELAS').LUAS_HA.to_dict() for d, g in TS_E.groupby('desa')}
st['tsunami_kelas'] = TS_E.groupby('KELAS').LUAS_HA.sum().round(2).to_dict()
# keterpaparan: fitur titik (simpul, PPP, TPI, pelabuhan, titik kumpul, pantai) per kelas tsunami
pts = UN['unsur_titik'][['ID_FITUR', 'nama', 'geometry']]
TSK = TS_E.dissolve(by='KELAS', as_index=False)
expo = defaultdict(list)
for r in pts.itertuples():
    k = [kk for kk, g in zip(TSK.KELAS, TSK.geometry) if g.contains(r.geometry)]
    expo[k[0] if k else 'di luar'].append(r.nama)
st['keterpaparan_titik'] = dict(expo)
st['keterpaparan_desa_pemukiman'] = {}
perm = dz[dz.NAMOBJ.str.contains('Permukiman')]
for kel, g in zip(TSK.KELAS, TSK.geometry):
    st['keterpaparan_desa_pemukiman'][kel] = round(perm.geometry.intersection(g).area.sum() / 1e4, 2)
st['desa'] = desa_info
st['label_laut'] = label_laut
st['bbox_wilayah'] = [round(float(v), 6) for v in to_w(pd.concat([DESA[['geometry']], laut[['geometry']]])).total_bounds]
st['ukuran_data_byte'] = {}
write_json(st, 'stats.json')

# ------------------------------------------------------------------ 12. cek wajib (§3)
codes = [p['kode'] for p in progs]
ck(len(codes) == 139 and len(set(codes)) == 139, f'total program 139, kode unik: {len(codes)} / {len(set(codes))}')
pc = pg.PETA.value_counts().to_dict()
ck((pc.get('struktur'), pc.get('pola'), pc.get('nonfisik')) == (45, 59, 35), f'struktur/pola/nonfisik = {pc.get("struktur")}/{pc.get("pola")}/{pc.get("nonfisik")} (45/59/35)')
tm = st['program_tahap_mulai']
ck([tm[t] for t in ['I', 'II', 'III', 'IV']] == [72, 35, 22, 10], f'mulai per tahap {tm} (72/35/22/10)')
sr = pg.status_ruang.value_counts().to_dict()
ck((sr.get('ada'), sr.get('sebagian'), sr.get('nonfisik')) == (92, 12, 35), f'status ruang ada/sebagian/nonfisik = {sr.get("ada")}/{sr.get("sebagian")}/{sr.get("nonfisik")} (92/12/35)')
tahun_ok = all(p['TAHAP_MULAI'] == PR[p['kode']]['tahap'] and True or TAH[PR[p['kode']]['tahap']] == p['TAHAP_MULAI'] for p in progs)
ck(all(TAH[PR[p['kode']]['tahap']] == p['TAHAP_MULAI'] for p in progs), 'TAHAP_MULAI program.json = tahap peta_ip.py untuk semua kode')
geo_ids = set().union(*[set(g.ID_FITUR) for g in UN.values()])
bad = [f"{p['kode']}→{p['UNSUR_KEY']}" for p in progs if p['NO_UNSUR'] and (not p['UNSUR_KEY'] or not set(EL[p['UNSUR_KEY']]['geo']) & geo_ids)]
ck(not bad, f'setiap NO_UNSUR di program.json punya geometri di file unsur ({sum(1 for p in progs if p["NO_UNSUR"])} program); gagal: {bad}')
nomis = [u['key'] for u in unsur if not set(u['fitur']) <= geo_ids]
ck(not nomis, f'semua fitur pembentuk {len(unsur)} unsur ada di unsur_*.geojson; kurang: {nomis}')
same = all(sorted(u['program']) == sorted(p['kode'] for p in progs if p['UNSUR_KEY'] == u['key']) for u in unsur)
ck(same, 'daftar program per unsur (unsur.json) = program.json (NO_UNSUR)')


def tol(v, ref):
    return abs(v - ref) <= ref * 0.005


kw = st['luas_kpu_w_total']; kw7 = st['luas_laut']['KPU-W/07']; kl = float(kar.LUAS_HA.sum()); gl = float(grm.LUAS_HA.sum())
ck(tol(kw, 196.72), f'luas KPU-W total {kw} ha (±196,72)')
ck(tol(kw7, 156.72), f'luas KPU-W/07 {kw7} ha (±156,72)')
ck(tol(kl, 2833.76), f'luas terumbu karang {kl:.2f} ha (±2.833,76)')
ck(tol(gl, 40.53), f'luas pergaraman {gl:.2f} ha (±40,53)')
nopal = [k for k, v in KELAS_PAL.items() if v not in pal]
ck(not nopal, f'setiap kelas tampil punya entri palette.json ({len(KELAS_PAL)} kelas); tanpa entri: {nopal}')
big = {k: v for k, v in SIZES.items() if v > 6 * 1024 * 1024}
ck(not big, f'setiap file ≤ 6 MB; terbesar {max(SIZES, key=SIZES.get)} {max(SIZES.values()) / 1e6:.2f} MB')
st['ukuran_data_byte'] = SIZES
write_json(st, 'stats.json')
tot = sum(SIZES.values())

with open(os.path.join(OUT, 'cek_data.txt'), 'w', encoding='utf-8') as f:
    f.write(f'CEK DATA WebGIS — {time.strftime("%Y-%m-%d %H:%M")} (build_data.py)\n' + '=' * 70 + '\n')
    f.write('\n'.join(CK) + '\n\n')
    f.write(f'Ukuran data total: {tot / 1e6:.2f} MB ({len(SIZES)} file)\n')
    for k, v in sorted(SIZES.items(), key=lambda x: -x[1]):
        f.write(f'  {k:32s} {v / 1e6:7.3f} MB\n')
    f.write(f'\nPola darat: {simp}\nHASIL: {"LULUS SEMUA" if not FAIL else "GAGAL " + str(len(FAIL))}\n')
with open(os.path.join(HERE, '_tmp', 'tanda_build.json'), 'w', encoding='utf-8') as f:
    json.dump(Q, f, ensure_ascii=False, indent=1)
print('\n'.join(CK))
print(f'total {tot / 1e6:.2f} MB; tanda: {len(Q)}')
if FAIL:
    sys.exit('CEK GAGAL: ' + '; '.join(FAIL))
log('selesai')
