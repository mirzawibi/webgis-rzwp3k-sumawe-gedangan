# WebGIS RZWP3K Pesisir Sumbermanjing Wetan–Gedangan

**Jejaring Simpul Perikanan–Wisata Pesisir Peka-Risiko Bertumpu Pelabuhan untuk Blue Economy**

Rencana studio RZWP3K (tugas studio Semester 5) — **bukan dokumen berlaku**.

Situs satu halaman (MapLibre GL, ECharts, tanpa build tool) yang menampilkan struktur ruang, pola ruang darat–laut,
139 indikasi program Tahap I–IV (2026–2045), profil desa, dan risiko tsunami.

- Data: `data/` dibuat oleh `build_data.py` dari Peta Indikasi Program rev02 (`IP_Spasial.gpkg`, `program_fitur.csv`,
  `SUMBER_SIMBOLOGI.md`), xlsx Indikasi Program, BAHAN WEBGIS (RTRW Kab. Malang 2024), dan Data SHP Revisi.
- Cek data wajib: `data/cek_data.txt`.
- Nomor unsur sama dengan nomor pada Peta IP Struktur Ruang dan Pola Ruang cetak.
- Data EPSG:32749 (luas), disajikan EPSG:4326 / Web Mercator.
