# PROJECT_OVERVIEW.md — Gambaran Umum Sistem

> **Catatan revisi (Desember 2026).** Dokumen ini adalah hasil audit awal dan
> menggambarkan kondisi **EXISTING**, sebelum lapisan API Express ditambahkan.
> Kondisi setelah implementasi dijelaskan di dokumen terpisah.
> Arsitektur setelah implementasi: `ARCHITECTURE.md`.
> Perubahan berkas: `CHANGE_LOG.md` dan `MIGRATION_NOTES.md`.

## 1. Tujuan dokumentasi

Menjelaskan tujuan, ruang lingkup, aktor, fitur, teknologi, arsitektur singkat, integrasi eksternal, dan batasan aplikasi tes PAPI Kostick berdasarkan kondisi repository `psi-app`.

## 2. Ruang lingkup

Dokumen ini mencakup seluruh lapisan aplikasi: antarmuka React, autentikasi Firebase, penyimpanan Cloud Firestore, pemanggilan Identity Toolkit REST, pengiriman email EmailJS, satu Cloud Function, dan file konfigurasi JSON lokal.

Di luar ruang lingkup: validitas psikometri instrumen PAPI Kostick, kebijakan rekrutmen institusi, dan infrastruktur produksi Firebase di luar repository.

## 3. Hasil audit

### 3.1 Identitas aplikasi

| Aspek | Temuan | Bukti |
| --- | --- | --- |
| Nama paket | `psi-app` | `package.json:3` |
| Judul halaman | `psi-app` | `index.html:13` |
| Homepage | `https://eveetzz.github.io/papikostic-upj` | `package.json:2` |
| Institusi tampil di UI | Universitas Pembangunan Jaya (logo `upj.png`, footer "Prodi Sistem Informasi UPJ") | `src/auth/Login.jsx:5`, `src/auth/Login.jsx:137` |
| Kontak di UI | `jaya.assessmentcenter@upj.ac.id` | `src/components/exam/ResultScreen.jsx:42` |
| Domain aplikasi | "tes PAPI Kostick" untuk assessment center | `src/components/exam/ResultScreen.jsx:42`, `src/pages/Index.jsx:96` |

### 3.2 Aktor

| Aktor | Identifikasi di kode | Hak akses | Bukti |
| --- | --- | --- | --- |
| Kandidat / peserta tes | `role: "user"` pada dokumen `users` | Mengikuti tutorial, memulai tes, menjawab 90 soal, melihat hasil ringkas | `src/App.jsx:28-34`, `src/store/authStore.js:37` |
| Administrator / HRD | `role: "admin"` pada dokumen `users` | Dashboard, kelola pengguna, impor kandidat, kirim email, lihat hasil, bandingkan kandidat, ekspor PDF | `src/App.jsx:37-45`, `src/components/admin/AddUser.jsx:141-142` |
| Publik | Tanpa sesi | Halaman login dan registrasi | `src/App.jsx:24-25`, `src/components/security/AuthGuard.jsx:50-54` |

Catatan: pembatasan hak akses dilakukan di sisi klien melalui `AuthGuard` dan `ProtectedLayout`. Tidak ada pemeriksaan peran di sisi server yang dapat diverifikasi dari repository.

### 3.3 Fitur utama

| Fitur | Status | Bukti |
| --- | --- | --- |
| Registrasi email/password | Aktif | `src/auth/Register.jsx:12-20`, `src/store/authStore.js:22-47` |
| Login email/password | Aktif | `src/auth/Login.jsx:17-26`, `src/store/authStore.js:49-72` |
| Login Google | Sebagian aktif: tidak membuat dokumen `users` | `src/store/authStore.js:74-82` |
| Logout | Aktif | `src/store/authStore.js:84-92` |
| Proteksi rute berbasis peran | Aktif di sisi klien | `src/components/security/AuthGuard.jsx:42-69`, `src/components/security/ProtectedLayout.jsx:14-16` |
| Tutorial sebelum tes | Aktif, ditandai `localStorage.tutorialDone` | `src/pages/Index.jsx:24-45`, `src/pages/TutorialScreen.jsx:16` |
| Mulai tes dengan batas waktu | Aktif, deadline dihitung di klien | `src/pages/Index.jsx:54-66`, `src/services/fetchData.js:114-125` |
| Pengerjaan 90 soal | Aktif, data dari JSON lokal | `shared/scoring/data/questions.json`, `src/services/fetchJson.js:1-9` |
| Autosimpan jawaban sementara | Aktif di `localStorage` | `src/pages/Quiz.jsx:41-44`, `:113-117` |
| Perhitungan skor 20 dimensi | Aktif di klien | `src/utils/calculateScore.js:3-68` |
| Interpretasi hasil | Aktif di klien | `src/utils/generateReport.js:3-39`, `shared/scoring/data/traits.json` |
| Penyimpanan hasil | Aktif | `src/services/fetchData.js:79-102` |
| Dashboard statistik admin | Aktif | `src/pages/admin/DashboardAdmin.jsx:50-147` |
| Kelola pengguna (CRUD) | Aktif, dengan catatan keamanan | `src/pages/admin/ManageUser.jsx:53-290`, `src/services/manageUser.js:18-156` |
| Impor kandidat dari Excel | Aktif | `src/components/import/ImportUser.jsx:19-45`, `src/services/importService.js:6-49` |
| Kirim email massal | Aktif | `src/services/emailService.js:10-54` |
| Lihat hasil per kandidat | Aktif | `src/pages/admin/DetailTestResult.jsx:16-20` |
| Bandingkan kandidat | Aktif, komparasi di klien | `src/pages/admin/TestResult.jsx:229-258`, `src/components/test-results/CompareModal.jsx` |
| Ekspor hasil ke PDF | Aktif | `src/components/export/UserReportPDF.jsx`, `src/components/export/PreviewPDF.jsx` |
| Penandaan hasil sudah direview | Aktif | `src/services/manageUser.js:115-124` |
| Reset progres kandidat | Aktif | `src/services/manageUser.js:126-155` |
| Cloud Function `setAdminRole` | Tidak aktif, tidak dipanggil frontend | `functions/index.js:38-53` |
| API backend sendiri | Belum ditemukan | Lihat `API_DOCUMENTATION.md` |
| Halaman detail hasil sebagai rute | Tidak aktif sebagai rute: dirender inline | `src/pages/admin/TestResult.jsx:237-249` |

### 3.4 Tabel teknologi

| Komponen | Teknologi | Fungsi | Bukti Implementasi |
| --- | --- | --- | --- |
| UI | React 19.1.1 | Komponen antarmuka | `package.json:22-25` |
| Build tool | Vite 7.1.7 | Dev server dan bundling, `base: '/papikostic-upj/'` | `package.json:42`, `vite.config.js:8` |
| Routing | react-router-dom 7.9.5 | Rute publik, user, dan admin | `package.json:26`, `src/App.jsx:1-56` |
| Styling | Tailwind CSS 4.1.16 via `@tailwindcss/vite` | Utility CSS | `package.json:16`, `vite.config.js:3-7` |
| Ikon | lucide-react 0.554.0 | Ikon antarmuka | `package.json:21` |
| Notifikasi | sweetalert2 11.26.25 | Dialog konfirmasi dan alert | `package.json:28` |
| Autentikasi | Firebase Auth 12.4.0 | Login, registrasi, sesi | `package.json:19`, `src/firebase.js:2,20` |
| Basis data | Cloud Firestore 12.4.0 | Penyimpanan dokumen | `package.json:19`, `src/firebase.js:3,21` |
| REST tambahan | Identity Toolkit REST `accounts:signUp` | Pembuatan akun oleh admin | `src/services/manageUser.js:52-61` |
| Email | `@emailjs/browser` 4.4.1 | Pengiriman email ujian | `package.json:14`, `src/services/emailService.js:4` |
| Berkas Excel | xlsx 0.18.5 | Impor kandidat | `package.json:30`, `src/services/importService.js:2` |
| PDF | `@react-pdf/renderer` 4.5.1 | Ekspor laporan hasil | `package.json:15`, `src/components/export/UserReportPDF.jsx:1-8` |
| Tangkap gambar | html-to-image 1.11.13 | Mengubah grafik menjadi PNG untuk PDF | `package.json:20`, `src/pages/admin/TestResult.jsx:24` |
| Grafik | chart.js 4.5.1, react-chartjs-2 5.3.1, recharts 3.6.0 | Visualisasi radar dan bar | `package.json:17-18,27` |
| Tanggal | date-fns 4.1.0 | Format jarak waktu | `package.json:18`, `src/pages/admin/DashboardAdmin.jsx:15-16` |
| Cloud Functions | firebase-functions 7.0.0, firebase-admin 13.6.0, Node 24 | Satu fungsi `setAdminRole` | `functions/package.json:11-18`, `functions/index.js:34-53` |
| Deployment UI | gh-pages 6.3.0 | Publikasi ke GitHub Pages | `package.json:9,38` |
| Bahasa | JavaScript (JSX) | Tanpa TypeScript | `src/**/*.jsx` |

### 3.5 Integrasi layanan eksternal

| Layanan | Arah | Data yang dikirim | Bukti |
| --- | --- | --- | --- |
| Firebase Authentication | Dua arah | Email, password, token sesi | `src/store/authStore.js:2-12` |
| Cloud Firestore | Dua arah | Profil, hasil tes, konfigurasi | `src/services/*.js` |
| Identity Toolkit REST | Keluar | Email, password, API key | `src/services/manageUser.js:52-61` |
| EmailJS | Keluar | Nama, email, password kandidat | `src/services/emailService.js:27-38` |
| Google Fonts | Masuk | Tidak ada data pengguna | `index.html:7-12` |
| GitHub Pages | Deployment | Bundel statis | `package.json:9`, `vite.config.js:8` |

### 3.6 Struktur arsitektur saat ini (ringkas)

```text
Browser
  React SPA (Vite build, statis di GitHub Pages)
    ├─ Firebase Auth SDK ──────► Firebase Authentication
    ├─ Firestore SDK ──────────► Cloud Firestore
    ├─ fetch() ────────────────► Identity Toolkit REST (accounts:signUp)
    └─ EmailJS SDK ────────────► EmailJS
Cloud Functions (functions/index.js)
    └─ setAdminRole — tidak dipanggil frontend
```

Detail diagram ada di `SYSTEM_ARCHITECTURE.md`.

### 3.7 Batasan sistem yang ditemukan

1. **Tidak ada API backend sendiri.** Logika bisnis dan otorisasi berjalan di klien.
2. **Password disimpan plaintext** pada dokumen `users` (`src/services/manageUser.js:76`) dan dikirim melalui EmailJS (`src/services/emailService.js:30`).
3. **Aturan Firestore tidak ada di repository.** `firebase.json` hanya mengonfigurasi `functions`.
4. **Sumber soal ganda dan tidak konsisten.** Aplikasi memakai `shared/scoring/data/*.json`, sementara `config/*.json`, `papi_scoring_rules.json`, dan pembaca Firestore tidak dipakai.
5. **`calculateScore` memakai 180 aturan.** Soal 81 pilihan A memiliki dua aturan, yaitu ke G dan ke L, sehingga total penambahan menjadi 91. Pilihan B tidak memiliki aturan sehingga totalnya 89. Setelah konfirmasi penyusun instrumen, pola ini adalah **desain yang disengaja**, bukan duplikasi data (`shared/scoring/data/scoringRules.json`).
6. **Rentang interpretasi tidak lengkap.** Dimensi G memakai rentang 3–4 dan 5–7, sehingga skor 0–2 dan 8–9 tidak mendapat interpretasi (`shared/scoring/data/traits.json`, entri `G`). Dimensi X memakai kunci salah `msx` pada segmen 4–5.
7. **Deadline ujian dihitung di klien** dan disimpan ke Firestore, sehingga dapat dimanipulasi (`src/pages/Index.jsx:56-60`).
8. **Tidak ada pengujian otomatis.** Tidak ada berkas `*.test.*`, `*.spec.*`, maupun skrip `test` di `package.json`.
9. **Fungsi `setAdminRole` tidak berfungsi** karena bug operator pada `functions/index.js:39`.
10. **Google login tidak membuat dokumen `users`**, sehingga status peran jatuh ke default di UI.

## 4. Penjelasan teknis

Aplikasi adalah Single Page Application. Saat dibuka, `src/main.jsx` memasang `App`, yang membungkus seluruh rute dengan `AuthGuard`. `AuthGuard` memanggil `checkAuth`, berlangganan `onAuthStateChanged`, lalu membaca dokumen `users/{uid}` untuk memperoleh `role` dan `userData`. Nilai itu disediakan lewat React Context dan dipakai `ProtectedLayout` untuk membatasi rute.

Semua operasi data dilakukan langsung dari browser ke Firestore atau Firebase Auth. Penyimpanan hasil tes, pembacaan daftar kandidat, perubahan status review, hingga penghapusan dokumen dijalankan dengan SDK klien. Karena itu, tidak ada batas kepercayaan antara klien dan basis data selain aturan keamanan Firestore yang tidak tersedia di repository.

Alur bisnis inti: kandidat login, membuka tutorial, memulai tes, menjawab 90 pasang pernyataan, lalu menekan submit. Skor dihitung di browser dengan `calculateScore`, diubah menjadi laporan dengan `generateReport`, dan disimpan ke `user_results`. Administrator melihat hasil itu di `TestResult`, menandai review, dan dapat membandingkan kandidat atau mengekspor PDF.

## 5. Diagram atau tabel terkait

Diagram arsitektur, komponen, alur data, dan deployment ada di `SYSTEM_ARCHITECTURE.md`. Pemetaan teknologi ke berkas ada pada tabel 3.4.

## 6. Referensi file sumber

| Topik | Berkas |
| --- | --- |
| Metadata proyek | `package.json`, `vite.config.js`, `index.html`, `firebase.json` |
| Inisialisasi Firebase | `src/firebase.js` |
| Autentikasi | `src/store/authStore.js`, `src/auth/Login.jsx`, `src/auth/Register.jsx` |
| Otorisasi klien | `src/components/security/AuthGuard.jsx`, `src/components/security/ProtectedLayout.jsx` |
| Rute | `src/App.jsx` |
| Data soal dan aturan | `shared/scoring/data/questions.json`, `scoringRules.json`, `traits.json`, `analysisRules.json` |
| Skoring | `src/utils/calculateScore.js`, `generateReport.js`, `getTopTraits.js` |
| Layanan data | `src/services/manageUser.js`, `fetchData.js`, `emailService.js`, `importService.js` |
| Halaman kandidat | `src/pages/Index.jsx`, `Quiz.jsx`, `TutorialScreen.jsx` |
| Halaman admin | `src/pages/admin/DashboardAdmin.jsx`, `ManageUser.jsx`, `TestResult.jsx`, `DetailTestResult.jsx` |
| Cloud Function | `functions/index.js`, `functions/package.json` |

## 7. Keterbatasan dan hal yang belum dapat diverifikasi

1. **Belum dapat diverifikasi dari kode sumber:** aturan keamanan Firestore produksi. Bukti yang dibutuhkan: isi `firestore.rules` di konsol Firebase atau file aturan di repository.
2. **Belum dapat diverifikasi dari kode sumber:** apakah `setAdminRole` pernah dideploy. Bukti yang dibutuhkan: keluaran `firebase functions:list` atau tangkapan layar konsol.
3. **Belum dapat diverifikasi dari kode sumber:** apakah data produksi memuat dokumen pada koleksi `questions`, `scoring_rules`, `traitDefinitions`, dan `app_config`. Bukti yang dibutuhkan: ekspor skema Firestore.
4. **Belum dapat diverifikasi dari kode sumber:** identitas resmi institusi "Universitas x" pada judul skripsi. Kode hanya menunjukkan UPJ. Bukti yang dibutuhkan: konfirmasi pembimbing.
5. **Belum dapat diverifikasi dari kode sumber:** kebenaran psikometri rentang interpretasi pada `traits.json`. Bukti yang dibutuhkan: manual PAPI Kostick resmi dan validasi psikolog.
6. **Belum dapat diverifikasi dari kode sumber:** jumlah pengguna dan hasil tes aktual. Bukti yang dibutuhkan: ringkasan data dari pengelola sistem.
