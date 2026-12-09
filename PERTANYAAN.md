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

## C. Data dan metode
7. **Garis pantai.** `BAHAN WEBGIS/GarisPantai.shp` memuat ±1.045 km garis, termasuk banyak garis darat. Situs memakai tepi wilayah perencanaan yang bersinggungan dengan zona laut (penyangga 400 m) sebagai garis pantai. Perlu SHP garis pantai yang bersih bila ada.
8. **Program per desa** (#desa, filter desa di #program) dihitung dari unsur yang menyentuh desa (persinggungan geometri) ditambah kolom Lokasi xlsx yang menyebut nama desa. Akibatnya unsur laut yang luas (mis. KPU-PT-P) ikut masuk ke desa pesisir yang berbatasan dengannya. Tambakrejo mendapat 70 program. Perlu dicek apakah aturan ini sesuai.
9. **Zona laut "di depan" desa** memakai kolom `desa_terd` (desa terdekat) di `Pola_Ruang_Laut_Final.shp`, sehingga setiap zona hanya tercatat pada satu desa.
10. **Titik kumpul terdekat** diukur garis lurus dari batas desa. Nilai 0 m berarti titik kumpul ada di dalam desa. Ini bukan analisis waktu evakuasi.
11. **Fitur pembentuk unsur yang tidak ada di IP_Spasial.gpkg** (desa yang hanya menjadi lokasi unsur, mis. Segaran) diambil dari `peta_ip.py` (FEAT) agar setiap nomor unsur punya geometri. Lihat `data/cek_data.txt`.

## D. Simpangan dari PRD
12. **Peta dasar.** CARTO sekarang meminta kunci API, jadi dipakai Esri World Light Gray Canvas (atribusi Esri, HERE, Garmin, OSM).
13. **Animasi.** Animasi beranda (garis pantai tergambar, angka berhitung) memakai CSS dan JS biasa, tanpa GSAP. Semuanya berhenti bila `prefers-reduced-motion`.
14. **M4 belum dibuat:** `#cerita` (scrollytelling), Sankey, mode presentasi, dan 3D satelit. `#konflik` sudah ada dalam bentuk kartu berisi program 19.1–19.4 dari xlsx. Teks "apa yang bertabrakan" belum ditulis karena tidak ada sumber naratifnya di data.
