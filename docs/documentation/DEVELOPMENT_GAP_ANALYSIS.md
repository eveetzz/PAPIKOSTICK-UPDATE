# DEVELOPMENT_GAP_ANALYSIS.md — Analisis Kesenjangan

> **Catatan revisi (Desember 2026).** Dokumen ini adalah hasil audit awal dan
> menggambarkan kondisi **EXISTING**, sebelum lapisan API Express ditambahkan.
> Kondisi setelah implementasi dijelaskan di dokumen terpisah.
> Status kesenjangan setelah implementasi: `CHANGE_LOG.md` dan `KNOWN_ISSUES.md`.

## 1. Tujuan dokumentasi

Membandingkan kondisi sistem existing dengan kebutuhan skripsi yang berfokus pada pengembangan backend aplikasi tes PAPI Kostick berbasis API untuk proses rekrutmen. Dokumen memisahkan fakta audit dari rekomendasi pengembangan.

## 2. Ruang lingkup

Mencakup sepuluh area: arsitektur backend, pengembangan API, autentikasi dan otorisasi, pengelolaan kandidat, pengolahan jawaban, algoritma skoring, interpretasi hasil, perbandingan kandidat, keamanan, dan pengujian.

## 3. Hasil audit

### 3.1 Fakta kondisi existing

| Area | Kondisi aktual | Bukti |
| --- | --- | --- |
| Arsitektur | SPA statis + Firebase BaaS, tanpa server aplikasi | `package.json:9`, `src/firebase.js:1-24` |
| API | Tidak ada API backend sendiri | `API_DOCUMENTATION.md` bagian 3.1 |
| Autentikasi | Firebase Auth, email/password dan Google | `src/store/authStore.js` |
| Otorisasi | Hanya di klien, role dari Firestore | `AuthGuard.jsx:25`, `ProtectedLayout.jsx:14-16` |
| Kandidat | CRUD oleh admin, impor XLSX, kirim email | `manageUser.js`, `importService.js`, `emailService.js` |
| Jawaban | Disimpan di `localStorage` lalu dikirim sekali saat submit | `Quiz.jsx:113-117`, `:233` |
| Skoring | Dihitung di klien | `calculateScore.js:3-68` |
| Interpretasi | Dihitung di klien dari JSON lokal | `generateReport.js:3-39` |
| Perbandingan | Dihitung di klien dari data hasil | `CompareModal.jsx` |
| Keamanan | Password plaintext, tanpa aturan Firestore di repo | `manageUser.js:76`, `firebase.json` |
| Pengujian | Tidak ada uji otomatis | `package.json:6-12` |

### 3.2 Matriks kesenjangan

| Kebutuhan | Kondisi Existing | Kesenjangan | Solusi Usulan | Prioritas |
| --- | --- | --- | --- | --- |
| Arsitektur backend berbasis API | Tidak ada server aplikasi; klien langsung ke Firebase | Tidak ada lapisan yang dapat memvalidasi, mencatat, dan membatasi operasi | Bangun lapisan API (Cloud Functions v2 atau layanan terpisah) sebagai satu-satunya jalur tulis data sensitif | Tinggi |
| Pengembangan API | Tidak ada endpoint milik aplikasi | Tidak ada kontrak API yang dapat diuji dan didokumentasikan | Definisikan REST API ber-versi dengan OpenAPI, implementasikan bertahap | Tinggi |
| Autentikasi | Firebase Auth di klien | Tidak ada verifikasi token di server karena server tidak ada | Middleware verifikasi ID token pada setiap endpoint | Tinggi |
| Otorisasi | Pemeriksaan peran di klien saja | Operasi sensitif dapat dipanggil di luar UI | Pemeriksaan peran di server dan aturan Firestore berbasis role | Tinggi |
| Pengelolaan kandidat | CRUD langsung dari klien, hapus tidak menyentuh Auth | Siklus hidup akun tidak utuh | Endpoint kandidat dengan operasi create, update, deactivate, delete yang juga menangani Auth | Tinggi |
| Pengolahan jawaban | Jawaban hanya di `localStorage`, dikirim sekali | Tidak ada penyimpanan bertahap, tidak ada pemulihan lintas perangkat, rawan manipulasi | Endpoint simpan jawaban bertahap dengan token sesi ujian, validasi di server | Tinggi |
| Algoritma skoring | Dihitung di klien | Hasil tidak dapat dipercaya untuk rekrutmen | Pindahkan mesin skoring ke server, gunakan konfigurasi ber-versi | Tinggi |
| Interpretasi hasil | Dihitung di klien, rentang tidak lengkap | Inkonsistensi data dan hasil `"-"` | Validasi kelengkapan rentang, hitung interpretasi di server, simpan versi aturan | Sedang |
| Perbandingan kandidat | Dihitung di klien dari seluruh hasil | Tidak ada endpoint khusus, data seluruh hasil dikirim ke klien | Endpoint komparasi dengan parameter kandidat terpilih | Sedang |
| Keamanan kredensial | Password plaintext dan dikirim email | Risiko pengambilalihan akun | Hapus field password, gunakan tautan aktivasi atau reset | Kritis |
| Aturan basis data | Tidak ada `firestore.rules` di repo | Tidak dapat diaudit dan direproduksi | Simpan aturan di repo, tolak secara default, uji dengan emulator | Kritis |
| Audit log | Tidak ada | Operasi admin tidak dapat ditelusuri | Koleksi log append-only yang ditulis server | Sedang |
| Pengujian | Tidak ada uji otomatis | Regresi tidak terdeteksi | Vitest, React Testing Library, emulator Firestore, uji Functions | Tinggi |
| Dokumentasi teknis | README bawaan template Vite | Tidak menggambarkan sistem | Dokumen ini dan folder `docs/` | Rendah |

### 3.3 Kesenjangan terhadap judul skripsi

Judul menekankan "pengembangan backend aplikasi berbasis API". Kondisi repository belum memenuhi unsur tersebut:

| Unsur judul | Terpenuhi? | Penjelasan |
| --- | --- | --- |
| Backend | Tidak | Tidak ada server aplikasi; backend sepenuhnya BaaS |
| Berbasis API | Tidak | Tidak ada API buatan sendiri |
| Tes PAPI Kostick | Ya | Instrumen 90 soal dan skoring 20 dimensi tersedia |
| Proses rekrutmen | Sebagian | Ada pengelolaan kandidat, hasil, dan review, tetapi belum ada tahapan seleksi lanjutan |
| Universitas | Sebagian | UI menampilkan UPJ; identitas pada judul perlu dikonfirmasi |

Implikasi: pekerjaan pengembangan backend API bukan penambahan opsional, melainkan inti yang belum ada. Tanpa itu, judul belum tercermin pada implementasi.

## 4. Penjelasan teknis

### 4.1 Mengapa lapisan API diperlukan

Ada tiga alasan teknis yang dapat dibuktikan dari kode:

1. **Integritas hasil.** Skor dihitung di klien (`calculateScore.js`), deadline ditentukan klien (`Index.jsx:56-60`), dan hasil ditulis klien (`fetchData.js:89`). Tidak ada titik yang dapat memverifikasi bahwa hasil berasal dari proses yang sah.
2. **Batas kepercayaan.** Klien menulis langsung ke koleksi `users` dan `user_results`. Tanpa aturan yang dapat diaudit, tidak ada jaminan pembatasan.
3. **Siklus hidup akun.** `deleteUser` hanya menghapus dokumen, bukan akun Auth (`manageUser.js:106-113`). Operasi semacam ini memerlukan Admin SDK, yang hanya tersedia di server.

### 4.2 Urutan pengembangan yang disarankan

| Tahap | Pekerjaan | Alasan urutan |
| --- | --- | --- |
| 0 | Amankan kredensial: hapus password plaintext, ganti alur email | Risiko tertinggi, perubahan kecil |
| 1 | Simpan dan terapkan `firestore.rules` | Menutup celah akses tanpa mengubah arsitektur |
| 2 | Bangun kerangka API dan middleware token | Fondasi untuk seluruh endpoint |
| 3 | Pindahkan operasi kandidat ke API | Menggantikan `manageUser` dari klien |
| 4 | Pindahkan mesin skoring dan sesi ujian ke API | Menjamin integritas hasil |
| 5 | Pindahkan interpretasi dan komparasi | Menyatukan sumber kebenaran |
| 6 | Tambahkan log audit dan pengujian | Menutup kebutuhan evaluasi skripsi |

### 4.3 Pemisahan fakta dan rekomendasi

| Jenis | Isi |
| --- | --- |
| Fakta | Bagian 3.1 dan seluruh dokumen audit lain |
| Rekomendasi | Bagian 3.2 kolom solusi, bagian 4.1 dan 4.2, serta `PROPOSED_API_DESIGN.md` |

Rekomendasi belum diimplementasikan dan tidak boleh ditulis sebagai fitur yang sudah ada.

## 5. Diagram atau tabel terkait

```mermaid
flowchart LR
    subgraph Sekarang
        A[Klien] --> B[Firestore]
        A --> C[Firebase Auth]
        A --> D[Identity Toolkit]
        A --> E[EmailJS]
    end
    subgraph Target
        F[Klien] --> G[API]
        G --> H[Firestore]
        G --> I[Firebase Auth Admin]
        G --> J[Mesin skoring]
        G --> K[Log audit]
        G --> L[Email]
    end
    Sekarang -.->|migrasi bertahap| Target
```

| Kebutuhan | Lokasi |
| --- | --- |
| Fakta existing | Bagian 3.1 |
| Matriks kesenjangan | Bagian 3.2 |
| Kesenjangan judul | Bagian 3.3 |
| Urutan pengembangan | Bagian 4.2 |
| Rancangan endpoint | `PROPOSED_API_DESIGN.md` |

## 6. Referensi file sumber

| Topik | Berkas |
| --- | --- |
| Arsitektur | `src/firebase.js`, `package.json`, `firebase.json` |
| Otorisasi | `src/components/security/AuthGuard.jsx`, `ProtectedLayout.jsx` |
| Kandidat | `src/services/manageUser.js`, `importService.js`, `emailService.js` |
| Ujian dan skoring | `src/pages/Quiz.jsx`, `src/utils/calculateScore.js`, `generateReport.js` |
| Perbandingan | `src/components/test-results/CompareModal.jsx` |
| Pengujian | `package.json` |

## 7. Keterbatasan dan hal yang belum dapat diverifikasi

1. **Belum dapat diverifikasi dari kode sumber:** kebutuhan resmi HRD terhadap alur rekrutmen. Bukti yang dibutuhkan: SOP dan wawancara dengan HRD.
2. **Belum dapat diverifikasi dari kode sumber:** apakah judul skripsi mengharuskan API khusus atau menerima BaaS sebagai backend. Bukti yang dibutuhkan: arahan pembimbing.
3. **Belum dapat diverifikasi dari kode sumber:** batas waktu dan sumber daya pengembangan yang tersedia. Bukti yang dibutuhkan: rencana kerja penelitian.
4. **Belum dapat diverifikasi dari kode sumber:** apakah institusi pada judul sama dengan UPJ. Bukti yang dibutuhkan: konfirmasi tertulis.
5. **Belum dapat diverifikasi dari kode sumber:** apakah ada rencana integrasi dengan sistem kepegawaian kampus. Bukti yang dibutuhkan: dokumen integrasi.
