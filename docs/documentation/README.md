# Dokumentasi Teknis — Aplikasi Tes PAPI Kostick

Folder ini memuat dokumentasi teknis aplikasi tes PAPI Kostick untuk proses rekrutmen. Isi dokumen dibagi menjadi dua lapis:

1. **Dokumentasi sistem berjalan (post-implementation).** Menggambarkan sistem setelah lapisan API Express ditambahkan.
2. **Dokumentasi audit awal.** Catatan temuan sebelum implementasi, dipertahankan sebagai jejak analisis dan bahan Bab III.

## Informasi repository

| Item | Nilai |
| --- | --- |
| Root proyek | `psi-app` |
| Frontend | React 19 + Vite 7, JavaScript (JSX) |
| Backend | Express 4 (folder `server/`) |
| Autentikasi | Firebase Authentication (tetap di klien) |
| Basis data | Cloud Firestore, diakses klien untuk baca dan server untuk tulis |
| Email | EmailJS, dipanggil dari server |
| Mesin skoring | Modul bersama `shared/scoring/` |
| Tanggal implementasi | Desember 2026 |
| Status | API berjalan lokal, 22 endpoint, 18 uji otomatis lulus |

## Daftar dokumen

Dokumen dibagi dua kelompok. **Kelompok A** menggambarkan sistem setelah implementasi. **Kelompok B** adalah hasil audit awal yang dipertahankan sebagai jejak analisis.

### Kelompok A — kondisi setelah implementasi

| No | Berkas | Isi | Bab skripsi |
| --- | --- | --- | --- |
| 1 | `ARCHITECTURE.md` | Komponen, batas kepercayaan, alur data | BAB IV |
| 2 | `API_REFERENCE.md` | Referensi 22 endpoint: request, response, galat | BAB IV |
| 3 | `DATABASE_SCHEMA.md` | Skema koleksi setelah implementasi | BAB IV |
| 4 | `SCORING_ENGINE.md` | Mesin skoring bersama `shared/scoring/` | BAB IV |
| 5 | `SECURITY_AND_RULES.md` | Autentikasi, otorisasi, aturan Firestore | BAB IV, BAB V |
| 6 | `IMPLEMENTATION_GUIDE.md` | Struktur kode dan verifikasi cepat | BAB IV |
| 7 | `LOCAL_DEPLOYMENT.md` | Cara menjalankan dan memecahkan masalah | BAB IV |
| 8 | `MIGRATION_NOTES.md` | Perubahan per berkas layanan klien | BAB IV |
| 9 | `CHANGE_LOG.md` | Daftar perubahan berkas dan alasannya | BAB IV |
| 10 | `TEST_REPORT.md` | Keluaran uji nyata dan hasil build | BAB V |
| 11 | `KNOWN_ISSUES.md` | Batasan yang tersisa dan alasan diterima | BAB V |
| 12 | `THESIS_MAPPING.md` | Pemetaan hasil kerja ke struktur bab | BAB I-V |

### Kelompok B — hasil audit awal

| No | Berkas | Isi | Bab skripsi |
| --- | --- | --- | --- |
| 13 | `PROJECT_OVERVIEW.md` | Tujuan, aktor, fitur, teknologi, pembagian kerja | BAB I, BAB III |
| 14 | `SYSTEM_ARCHITECTURE.md` | Arsitektur existing | BAB III |
| 15 | `SYSTEM_ANALYSIS.md` | Proses bisnis berjalan, diagram aktivitas dan sequence | BAB III |
| 16 | `DATABASE_DOCUMENTATION.md` | Struktur koleksi Firestore sebelum implementasi | BAB III |
| 17 | `API_DOCUMENTATION.md` | Jalur komunikasi data sebelum implementasi | BAB III |
| 18 | `PAPI_SCORING_DOCUMENTATION.md` | Algoritma 90 soal menjadi 20 dimensi | BAB III, BAB IV |
| 19 | `SECURITY_AUDIT.md` | Temuan keamanan, prioritas, rekomendasi | BAB III, BAB V |
| 20 | `TESTING_DOCUMENTATION.md` | Uji yang dijalankan dan rencana uji | BAB V |
| 21 | `DEVELOPMENT_GAP_ANALYSIS.md` | Kesenjangan sebelum dan sesudah implementasi | BAB I, BAB V |
| 22 | `PROPOSED_API_DESIGN.md` | Rancangan API dan status implementasinya | BAB III |
| 23 | `THESIS_EVIDENCE_MAPPING.md` | Pemetaan bukti ke struktur bab | BAB I-V |

## Urutan membaca

1. `PROJECT_OVERVIEW.md` — gambaran sistem.
2. `SYSTEM_ARCHITECTURE.md` lalu `ARCHITECTURE.md` — bentuk sistem sebelum dan sesudah.
3. `SYSTEM_ANALYSIS.md` — proses bisnis.
4. `DATABASE_DOCUMENTATION.md` lalu `DATABASE_SCHEMA.md` — model data.
5. `API_DOCUMENTATION.md` dan `API_REFERENCE.md` — jalur dan kontrak data.
6. `PAPI_SCORING_DOCUMENTATION.md` dan `SCORING_ENGINE.md` — inti perhitungan.
7. `SECURITY_AUDIT.md` dan `SECURITY_AND_RULES.md` — risiko dan kontrol.
8. `TEST_REPORT.md` dan `TESTING_DOCUMENTATION.md` — bukti pengujian.
9. `MIGRATION_NOTES.md` dan `CHANGE_LOG.md` — apa yang berubah.
10. `IMPLEMENTATION_GUIDE.md` dan `LOCAL_DEPLOYMENT.md` — cara menjalankan.
11. `KNOWN_ISSUES.md` — batasan.
12. `DEVELOPMENT_GAP_ANALYSIS.md`, `THESIS_MAPPING.md`, dan `THESIS_EVIDENCE_MAPPING.md` — kaitan ke skripsi.

## Konvensi status

| Status | Arti |
| --- | --- |
| **Aktif** | Dipanggil alur aplikasi dan terhubung layanan nyata |
| **Sebagian aktif** | Didefinisikan dan dipanggil, tetapi tidak lengkap |
| **Tidak aktif** | Didefinisikan tanpa pemanggil |
| **Belum ditemukan** | Tidak ada bukti implementasi |
| **PROPOSED** | Rancangan yang belum dikerjakan |
| **DITERIMA** | Risiko diketahui dan dipilih untuk tidak diperbaiki |

## Konvensi penandaan

- **EXISTING** menandai kondisi yang ada di repository.
- **IMPLEMENTED** menandai kode yang sudah dibuat pada pekerjaan ini.
- **PROPOSED / BELUM DIIMPLEMENTASIKAN** menandai rancangan.
- **Belum dapat diverifikasi dari kode sumber** menandai hal yang butuh bukti luar.
- Referensi kode memakai format `path/file:baris`.
- Nilai rahasia (API key, password, token, isi `.env`) tidak ditampilkan.

## Batasan umum

1. Audit awal bersifat statis; aplikasi tidak dijalankan terhadap Firebase produksi.
2. API berjalan lokal (`localhost:3000`), belum dideploy ke URL publik.
3. Aturan Firestore disediakan di repository (`firestore.rules`) tetapi belum diterapkan ke proyek Firebase.
4. Tidak ada data uji berlabel dari psikolog.
5. Angka skor berasal dari simulasi lokal memakai data di `shared/scoring/data/`.
