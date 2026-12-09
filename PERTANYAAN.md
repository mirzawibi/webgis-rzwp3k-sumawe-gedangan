# PERTANYAAN — WebGIS RZWP3K (PRD FINAL v2)

Hal yang tidak ada di sumber atau perlu keputusan kelompok. Situs menandainya sebagai `indikatif` / `data belum tersedia`, atau memakai pengganti sementara yang tertulis di bawah.

## A. Keputusan yang masih terbuka
1. **Peran simpul desa: versi Indikasi Program (Strategi 5–6) atau Bab VII §7.1.3.5?** Situs menampilkan sakelar dengan bawaan Indikasi Program, dan kedua versi diberi sumber. Setelah kelompok memutuskan, sakelar dihapus.
2. **Kategori Bab VII (Pusat/Berkembang/Menengah/Prioritas pemerataan) tidak punya warna di sumber.** Pada versi Bab VII, isi desa memakai abu-abu netral (#607d8b, opasitas 0,15) dan kategorinya ditulis di label desa. Perlu warna resmi bila versi ini dipilih.
3. **Titik PPP Pondokdadap** memakai `PPP_terkoreksi` (centroid KPP/01 hasil digitasi) dengan catatan "menunggu konfirmasi". Titik SHP asli tidak ditampilkan (keputusan PRD §2).

## B. Warna tanpa sumber di SUMBER_SIMBOLOGI.md
4. **Kelas bahaya tsunami** memakai warna studio Bab IV v2 (`style.py`): tinggi #dc2626, sedang #f97316, rendah #fde68a. Mohon konfirmasi atau beri warna resmi (mis. KRB BNPB).
5. **Banjir dan longsor kelas tinggi** (`bahaya_lain.geojson`, M3) sudah ada datanya tetapi belum ditampilkan di peta karena tidak ada sumber warna. Pengganti sementara di `palette.json`: #6b7280 dan #92400e.
6. **Warna nomor unsur** (#37474f lingkaran struktur, #00695c kotak pola) mengikuti `peta_ip.py` rev01, bukan sumber simbologi resmi.

7a. **Lapisan struktur dari `BAHAN WEBGIS/Strukturs`** (9 Des 2026): warna mengikuti BUKU HITAM, bentuk ikon mengikuti legenda studio. Tiga butir tidak punya warna di BUKU HITAM:
   - **KNMP**: #b33b35, diambil dari gambar legenda studio;
   - **Jalan lingkungan** dan **jalan lain/belum terklasifikasi**: Tabel L4.2 hanya memuat tol/arteri/kolektor/lokal. Sementara memakai warna jalan lokal (#b2b2ff) dengan garis lebih tipis atau putus.
7b. **Jaringan irigasi**: BUKU HITAM (Tabel L4.5 no. 10) hanya memberi satu warna (hitam). Gambar legenda studio memakai biru. Orde primer/sekunder/tersier dibedakan dengan gaya garis (tebal/putus/titik). Perlu konfirmasi apakah biru studio dipakai.

## C. Data dan metode
7. **Garis pantai.** `BAHAN WEBGIS/GarisPantai.shp` memuat ±1.045 km garis, termasuk banyak garis darat. Situs memakai tepi wilayah perencanaan yang bersinggungan dengan zona laut (penyangga 400 m) sebagai garis pantai. Perlu SHP garis pantai yang bersih bila ada.
8. **Program per desa** (#desa, filter desa di #program) dihitung dari unsur yang menyentuh desa (persinggungan geometri) ditambah kolom Lokasi xlsx yang menyebut nama desa. Akibatnya unsur laut yang luas (mis. KPU-PT-P) ikut masuk ke desa pesisir yang berbatasan dengannya. Tambakrejo mendapat 70 program. Perlu dicek apakah aturan ini sesuai.
9. **Zona laut "di depan" desa** memakai kolom `desa_terd` (desa terdekat) di `Pola_Ruang_Laut_Final.shp`, sehingga setiap zona hanya tercatat pada satu desa.
10. **Titik kumpul terdekat** diukur garis lurus dari batas desa. Nilai 0 m berarti titik kumpul ada di dalam desa. Ini bukan analisis waktu evakuasi.
11. **Fitur pembentuk unsur yang tidak ada di IP_Spasial.gpkg** (desa yang hanya menjadi lokasi unsur, mis. Segaran) diambil dari `peta_ip.py` (FEAT) agar setiap nomor unsur punya geometri. Lihat `data/cek_data.txt`.

12a. **KNMP: kelas tsunami tidak cocok.** Sheet Kesesuaian SHP no. 4 menyebut titik KNMP berada di "kelas tsunami + likuefaksi risiko tinggi". Indeks bahaya `Tsunami.shp` kelompok (yang dipakai #risiko) memberi kelas **sedang** di titik itu. Kemungkinan sheet memakai lapisan risiko gabungan, bukan bahaya tsunami saja. Kartu KNMP menampilkan keduanya. Mohon pastikan lapisan mana yang benar.
12b. **KNMP tidak punya program.** Sesuai keputusan pengguna, KNMP tampil sebagai titik bersyarat dengan kartu (Program di sini: 0). Jumlah program tetap 139. KNMP juga tampil di peta #program, tetapi tidak ikut mesin waktu.
12c. **Industri_Perikanan.shp**: titik PPP tidak ditampilkan karena dipakai `PPP_terkoreksi`. Titik PPI berimpit dengan titik TPI unsur Peta IP, jadi ikon PPI digambar dari titik unsur TPI. Empat titik "Desa Pengolahan Ikan" diberi label *Rencana pusat pertumbuhan* (Tambakrejo, Sitiarjo, Sidoasri, Gajahrejo), sesuai keputusan pengguna.

## D. Simpangan dari PRD
12. **Peta dasar.** CARTO sekarang meminta kunci API, jadi dipakai Esri World Light Gray Canvas (atribusi Esri, HERE, Garmin, OSM).
13. **Animasi.** Animasi beranda (garis pantai tergambar, angka berhitung) memakai CSS dan JS biasa, tanpa GSAP. Semuanya berhenti bila `prefers-reduced-motion`.
14. **M4 belum dibuat:** `#cerita` (scrollytelling), Sankey, mode presentasi, dan 3D satelit. `#konflik` sudah ada dalam bentuk kartu berisi program 19.1–19.4 dari xlsx. Teks "apa yang bertabrakan" belum ditulis karena tidak ada sumber naratifnya di data.
