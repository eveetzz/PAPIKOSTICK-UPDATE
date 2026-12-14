# THESIS_EVIDENCE_MAPPING.md — Pemetaan Bukti untuk Skripsi

## 1. Tujuan dokumentasi

Memetakan setiap klaim yang akan ditulis dalam skripsi ke bukti yang dapat diperiksa di repository. Dokumen ini memisahkan klaim yang terverifikasi dari klaim yang masih membutuhkan bukti tambahan, sehingga naskah tidak memuat pernyataan tanpa dasar.

## 2. Ruang lingkup

Mencakup pemetaan untuk bagian latar belakang, rumusan masalah, landasan teori, analisis sistem berjalan, perancangan, implementasi, pengujian, dan kesimpulan. Tidak mencakup penyusunan naskah skripsi itu sendiri.

## 3. Hasil audit

### 3.1 Tabel pemetaan klaim ke bukti

| No | Klaim untuk skripsi | Bukti di repository | Dokumen rujukan | Status |
| --- | --- | --- | --- | --- |
| 1 | Aplikasi berupa SPA React dengan Vite | `package.json:13-43`, `vite.config.js` | `PROJECT_OVERVIEW.md` | Terverifikasi |
| 2 | Aplikasi dideploy sebagai situs statis | `package.json:9`, `vite.config.js` | `SYSTEM_ARCHITECTURE.md` | Terverifikasi |
| 3 | Backend aplikasi berupa Firebase BaaS | `src/firebase.js:1-24` | `SYSTEM_ARCHITECTURE.md` | Terverifikasi |
| 4 | Tidak ada API backend milik aplikasi | Tidak ditemukan server, router, atau endpoint aplikasi | `API_DOCUMENTATION.md` 3.1 | Terverifikasi |
| 5 | Autentikasi memakai Firebase Auth | `src/store/authStore.js:22-108` | `API_DOCUMENTATION.md` 3.4 | Terverifikasi |
| 6 | Peran dibaca dari dokumen `users.role` | `src/store/authStore.js:60-65`, `AuthGuard.jsx:25` | `SECURITY_AUDIT.md` 3.5 | Terverifikasi |
| 7 | Otorisasi hanya diterapkan di klien | `ProtectedLayout.jsx:14-16` | `SECURITY_AUDIT.md` 3.5 | Terverifikasi |
| 8 | Tidak ada aturan keamanan Firestore di repository | `firebase.json:1-16` | `DATABASE_DOCUMENTATION.md` 3.11 | Terverifikasi |
| 9 | Password disimpan plaintext | `src/services/manageUser.js:76` | `SECURITY_AUDIT.md` 3.2 | Terverifikasi |
| 10 | Password dikirim melalui EmailJS | `src/services/emailService.js:27-38` | `SECURITY_AUDIT.md` 3.3 | Terverifikasi |
| 11 | Koleksi aktif hanya `users` dan `user_results` | `manageUser.js`, `fetchData.js` | `DATABASE_DOCUMENTATION.md` 3.1 | Terverifikasi |
| 12 | Instrumen berisi 90 pasang pernyataan | `shared/scoring/data/questions.json` (90 entri) | `PAPI_SCORING_DOCUMENTATION.md` 3.2 | Terverifikasi |
| 13 | Skoring mencakup 20 dimensi | `src/utils/calculateScore.js:6-27` | `PAPI_SCORING_DOCUMENTATION.md` 3.6 | Terverifikasi |
| 14 | Terdapat 180 aturan pemetaan | `shared/scoring/data/scoringRules.json` (180 entri) | `PAPI_SCORING_DOCUMENTATION.md` 3.4 | Terverifikasi |
| 15 | Aturan soal 81 pilihan A menambah dua dimensi, disengaja | `shared/scoring/data/scoringRules.json` entri `Q81_A_1` dan `Q81_A_2` | `SCORING_ENGINE.md` 6 | Terverifikasi |
| 16 | Total poin semua jawaban A adalah 91 | Uji otomatis `server/tests/scoring.test.js` | `TEST_REPORT.md` 4.2 | Terverifikasi |
| 17 | Total poin semua jawaban B adalah 89 | Uji otomatis `server/tests/scoring.test.js` | `TEST_REPORT.md` 4.2 | Terverifikasi |
| 18 | Interpretasi dihitung di klien | `src/utils/generateReport.js:3-39` | `PAPI_SCORING_DOCUMENTATION.md` 3.8 | Terverifikasi |
| 19 | Label analisis hanya dua rentang | `shared/scoring/data/analysisRules.json` | `PAPI_SCORING_DOCUMENTATION.md` 3.9 | Terverifikasi |
| 20 | Terdapat celah rentang interpretasi | `traits.json` entri G, T, V, X | `PAPI_SCORING_DOCUMENTATION.md` 3.11 | Terverifikasi |
| 21 | Deadline ujian ditentukan klien | `src/pages/Index.jsx:56-60` | `SECURITY_AUDIT.md` 3.12 | Terverifikasi |
| 22 | Jawaban disimpan sementara di `localStorage` | `src/pages/Quiz.jsx:113-117` | `SYSTEM_ANALYSIS.md` 4.8 | Terverifikasi |
| 23 | Hasil disimpan satu dokumen per submit | `src/services/fetchData.js:88-98` | `DATABASE_DOCUMENTATION.md` 3.3 | Terverifikasi |
| 24 | Galat penyimpanan hasil tidak diteruskan | `src/services/fetchData.js:99-101` | `SECURITY_AUDIT.md` 3.1 SEC-13 | Terverifikasi |
| 25 | Tidak ada pengujian otomatis | `package.json:6-12`, tidak ada berkas uji | `TESTING_DOCUMENTATION.md` 3.1 | Terverifikasi |
| 26 | Cloud Function `setAdminRole` tidak berfungsi | `functions/index.js:39` | `SECURITY_AUDIT.md` 3.11 | Terverifikasi |
| 27 | Fitur impor kandidat memakai XLSX | `src/services/importService.js:6-21` | `SYSTEM_ANALYSIS.md` 4.5 | Terverifikasi |
| 28 | Perbandingan kandidat dihitung di klien | `src/components/test-results/CompareModal.jsx` | `SYSTEM_ANALYSIS.md` 4.13 | Terverifikasi |
| 29 | Ekspor PDF dibuat di klien | `src/components/export/UserReportPDF.jsx` | `SYSTEM_ANALYSIS.md` 4.13 | Terverifikasi |
| 30 | Tidak ada log audit | Tidak ditemukan kode atau koleksi log | `SECURITY_AUDIT.md` 3.1 SEC-14 | Terverifikasi |

### 3.2 Klaim yang memerlukan bukti tambahan

| No | Klaim yang direncanakan | Alasan belum dapat dipakai | Bukti yang dibutuhkan |
| --- | --- | --- | --- |
| 1 | Sistem telah memenuhi kebutuhan rekrutmen universitas | Tidak ada SOP atau wawancara dalam repository | SOP HRD dan catatan wawancara |
| 2 | Hasil tes telah divalidasi psikolog | Tidak ada dokumen validasi | Berita acara validasi instrumen |
| 3 | Aturan Firestore membatasi akses sesuai peran | Berkas aturan tidak ada di repository | `firestore.rules` produksi |
| 4 | Sistem telah diuji dengan pengguna nyata | Tidak ada laporan pengujian | Dokumen UAT dan daftar peserta |
| 5 | Terdapat jumlah tertentu kandidat di produksi | Tidak ada akses data produksi | Ekspor agregat dari konsol Firebase |
| 6 | Aplikasi sudah dipakai institusi tertentu | Tidak ada bukti operasional | Surat keterangan atau tangkapan dashboard |
| 7 | Password kandidat diterima melalui email | Bergantung isi template EmailJS | Tangkapan template EmailJS |
| 8 | Backend usulan layak dari sisi biaya | Belum ada perhitungan biaya | Estimasi biaya Cloud Functions |

### 3.3 Pemetaan ke bab skripsi

| Bab | Isi yang didukung | Dokumen sumber |
| --- | --- | --- |
| Bab 1 Latar belakang | Kondisi aplikasi existing, tidak adanya API backend, risiko integritas hasil | `PROJECT_OVERVIEW.md`, `DEVELOPMENT_GAP_ANALYSIS.md` |
| Bab 1 Rumusan masalah | Kesenjangan arsitektur, keamanan, dan integritas | `DEVELOPMENT_GAP_ANALYSIS.md` 3.2 |
| Bab 2 Landasan teori | PAPI Kostick, REST API, Firebase, RBAC | `PAPI_SCORING_DOCUMENTATION.md`, `PROPOSED_API_DESIGN.md` |
| Bab 3 Analisis sistem berjalan | Proses bisnis, aktor, alur, masalah | `SYSTEM_ANALYSIS.md` |
| Bab 3 Analisis kebutuhan | Matriks kesenjangan dan prioritas | `DEVELOPMENT_GAP_ANALYSIS.md` |
| Bab 3 Perancangan basis data | Struktur koleksi dan relasi logis | `DATABASE_DOCUMENTATION.md` |
| Bab 3 Perancangan API | Endpoint, kontrak, status code, matriks izin | `PROPOSED_API_DESIGN.md` |
| Bab 3 Perancangan keamanan | Temuan dan rekomendasi | `SECURITY_AUDIT.md` |
| Bab 4 Implementasi | Kode existing yang relevan | `SYSTEM_ARCHITECTURE.md`, `API_DOCUMENTATION.md` |
| Bab 5 Pengujian | Hasil uji statis dan rancangan uji | `TESTING_DOCUMENTATION.md` |
| Bab 5 Kesimpulan | Ringkasan temuan dan rekomendasi | `README.md` |

### 3.4 Daftar artefak bukti yang dapat dilampirkan

| Artefak | Bentuk | Sumber |
| --- | --- | --- |
| Potongan kode penulisan password | Tangkapan kode `manageUser.js:73-84` | Repository |
| Potongan kode pengiriman email | Tangkapan kode `emailService.js:27-38` | Repository |
| Potongan kode skoring | Tangkapan kode `calculateScore.js:3-68` | Repository |
| Hasil uji statis | Keluaran Node.js 15 baris | `TESTING_DOCUMENTATION.md` 3.2 |
| Simulasi skor | Objek skor 20 dimensi | `PAPI_SCORING_DOCUMENTATION.md` 4.3 |
| Diagram arsitektur | Mermaid existing dan proposed | `SYSTEM_ARCHITECTURE.md` |
| ERD | Mermaid | `DATABASE_DOCUMENTATION.md` 3.8 |
| Daftar endpoint usulan | Tabel | `PROPOSED_API_DESIGN.md` 4.6.1 |
| Matriks temuan keamanan | Tabel 19 temuan | `SECURITY_AUDIT.md` 3.1 |
| Matriks kesenjangan | Tabel 14 baris | `DEVELOPMENT_GAP_ANALYSIS.md` 3.2 |

### 3.5 Peringatan penggunaan bukti

| Peringatan | Penjelasan |
| --- | --- |
| Jangan menyebut fitur usulan sebagai fitur existing | Endpoint di `PROPOSED_API_DESIGN.md` belum ada |
| Jangan mengklaim pengujian yang belum dijalankan | Hanya ST-01 sampai ST-15 dan SM-01 sampai SM-02 yang dijalankan |
| Jangan menyebut nilai rahasia | API key, service ID, dan template ID tidak dimuat dalam dokumen |
| Jangan mengklaim aturan Firestore | Aturan tidak tersedia di repository |
| Jangan menyebut angka produksi | Tidak ada akses data produksi pada audit |

## 4. Penjelasan teknis

Bukti dalam dokumen ini dikumpulkan melalui pembacaan kode statis dan eksekusi Node.js terhadap berkas JSON lokal. Tidak ada permintaan jaringan, tidak ada penulisan ke Firebase, dan tidak ada perubahan kode aplikasi. Karena itu, seluruh klaim berstatus terverifikasi merujuk pada perilaku kode, bukan pada perilaku sistem produksi.

Pemisahan tiga tingkat bukti dipakai agar naskah dapat dinilai secara metodologis:

1. **Terverifikasi dari kode.** Dapat ditunjukkan dengan `path:line` dan, bila relevan, keluaran eksekusi.
2. **Terverifikasi dari eksekusi lokal.** Dihasilkan dari berkas data repository, misalnya jumlah entri dan total poin.
3. **Belum dapat diverifikasi.** Memerlukan dokumen atau akses di luar repository, misalnya aturan Firestore dan SOP HRD.

Setiap klaim pada naskah sebaiknya menyebut tingkat buktinya. Klaim tingkat ketiga tidak boleh ditulis sebagai fakta, melainkan sebagai asumsi atau kebutuhan validasi.

## 5. Diagram atau tabel terkait

```mermaid
flowchart LR
    A[Klaim skripsi] --> B{Tingkat bukti}
    B -->|kode| C[path:line]
    B -->|eksekusi lokal| D[Keluaran Node.js]
    B -->|belum tersedia| E[Dokumen luar repo]
    C --> F[Bab 3 dan Bab 4]
    D --> F
    E --> G[Daftar bukti yang dibutuhkan]
```

| Kebutuhan | Lokasi |
| --- | --- |
| Pemetaan klaim | Bagian 3.1 |
| Klaim butuh bukti | Bagian 3.2 |
| Pemetaan bab | Bagian 3.3 |
| Artefak lampiran | Bagian 3.4 |
| Peringatan | Bagian 3.5 |

## 6. Referensi file sumber

| Kelompok bukti | Berkas |
| --- | --- |
| Arsitektur | `package.json`, `vite.config.js`, `firebase.json`, `src/firebase.js` |
| Autentikasi dan otorisasi | `src/store/authStore.js`, `src/components/security/*.jsx` |
| Kandidat | `src/services/manageUser.js`, `importService.js`, `emailService.js` |
| Ujian dan skoring | `src/pages/Quiz.jsx`, `src/utils/calculateScore.js`, `generateReport.js`, `getTopTraits.js` |
| Data | `shared/scoring/data/questions.json`, `scoringRules.json`, `traits.json`, `analysisRules.json` |
| Server | `functions/index.js` |
| Dokumen audit | Seluruh berkas pada `docs/documentation/` (Kelompok B) |

## 7. Keterbatasan dan hal yang belum dapat diverifikasi

1. **Belum dapat diverifikasi dari kode sumber:** kesesuaian instrumen dengan manual resmi PAPI Kostick. Bukti yang dibutuhkan: manual dan validasi psikolog.
2. **Belum dapat diverifikasi dari kode sumber:** kondisi produksi, termasuk aturan Firestore dan data aktual. Bukti yang dibutuhkan: akses konsol Firebase.
3. **Belum dapat diverifikasi dari kode sumber:** kebutuhan institusi terhadap alur rekrutmen. Bukti yang dibutuhkan: SOP dan wawancara.
4. **Belum dapat diverifikasi dari kode sumber:** riwayat pengembangan dan alasan perubahan data. Bukti yang dibutuhkan: riwayat Git lengkap dan catatan pengembang.
5. **Belum dapat diverifikasi dari kode sumber:** apakah naskah skripsi mensyaratkan implementasi API atau cukup perancangan. Bukti yang dibutuhkan: arahan pembimbing.
