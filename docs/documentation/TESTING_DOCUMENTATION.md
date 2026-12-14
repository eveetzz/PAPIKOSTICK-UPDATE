# TESTING_DOCUMENTATION.md — Dokumentasi Pengujian

> **Catatan revisi (Desember 2026).** Dokumen ini adalah hasil audit awal, sebelum lapisan API diimplementasikan. Setelah konfirmasi penyusun instrumen, beberapa butir dikoreksi:
>
> 1. Aturan soal 81 pilihan A yang menambah dua dimensi (G dan L) adalah **desain yang disengaja**. Pilihan B tidak menambah poin. Total seluruh jawaban A = 91 dan seluruh jawaban B = 89 adalah perilaku yang benar, bukan kegagalan.
> 2. Data JSON aktif kini berada di `shared/scoring/data/`, bukan `src/data/`.
> 3. API backend kini ada di `server/` dan memiliki 18 uji otomatis yang lulus. Hasil uji nyata dicatat di `TEST_REPORT.md`.
>
> Butir ST-07, ST-08, ST-09, SM-01, SM-02, SC-01, SC-02, dan SC-03 di bawah dipertahankan sebagai jejak audit; statusnya sudah dikoreksi.

## 1. Tujuan dokumentasi

Mendokumentasikan kondisi pengujian pada repository, membedakan pengujian yang benar-benar dijalankan dari pengujian yang baru dirancang, serta menyediakan rancangan test case yang dapat dieksekusi kemudian.

## 2. Ruang lingkup

Mencakup unit testing, integration testing, API testing, functional testing, authentication testing, database testing, validasi skoring, dan penanganan galat. Tidak mencakup pengujian beban, pengujian penetrasi, dan pengujian perangkat fisik.

## 3. Hasil audit

### 3.1 Kondisi pengujian yang ada

| Jenis pengujian | Bukti di repository | Status |
| --- | --- | --- |
| Unit test | Tidak ada berkas `*.test.*` atau `*.spec.*` | Tidak ditemukan |
| Integration test | Tidak ada | Tidak ditemukan |
| API test | Tidak ada | Tidak ditemukan |
| Functional test | Tidak ada | Tidak ditemukan |
| Authentication test | Tidak ada | Tidak ditemukan |
| Database test | Tidak ada | Tidak ditemukan |
| Validasi skoring otomatis | Tidak ada | Tidak ditemukan |
| Error handling test | Tidak ada | Tidak ditemukan |
| Skrip `test` pada npm | Tidak ada di `package.json` | Tidak ditemukan |
| Framework pengujian | Tidak ada di dependensi | Tidak ditemukan |
| Test Firebase Functions | `firebase-functions-test` terpasang sebagai devDependency | Terpasang, tidak dipakai |

Bukti ketiadaan:

- `package.json:6-12` hanya memuat `dev`, `predeploy`, `deploy`, `build`, `preview`.
- `package.json:13-43` tidak memuat Jest, Vitest, Mocha, Playwright, Cypress, atau Testing Library.
- `functions/package.json:19-21` memuat `firebase-functions-test`, tetapi tidak ada berkas uji di `functions/`.

### 3.2 Pengujian statis yang benar-benar dijalankan pada audit ini

Pengujian berikut dijalankan dengan Node.js terhadap berkas data lokal. Tidak ada akses ke Firebase, tidak ada penulisan data, dan tidak ada panggilan jaringan. Hasilnya adalah fakta terverifikasi, bukan rancangan.

| ID | Fitur | Skenario | Input | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- | --- | --- |
| ST-01 | Data soal | Hitung jumlah soal | `shared/scoring/data/questions.json` | 90 entri | 90 entri | PASS |
| ST-02 | Data soal | Periksa keunikan nomor | `shared/scoring/data/questions.json` | 90 nomor unik | 90 nomor unik | PASS |
| ST-03 | Aturan skoring | Hitung jumlah aturan | `shared/scoring/data/scoringRules.json` | 180 entri | 180 entri | PASS |
| ST-04 | Dimensi | Hitung jumlah dimensi | `shared/scoring/data/traits.json` | 20 dimensi | 20 dimensi | PASS |
| ST-05 | Konsistensi | Semua `trait` pada aturan ada di `traits.json` | Kedua berkas | Tidak ada kode tak dikenal | Semua kode dikenal | PASS |
| ST-06 | Distribusi | Setiap dimensi memiliki 9 aturan | `scoringRules.json` | 20 × 9 | 20 × 9 | PASS |
| ST-07 | Aturan soal 81 | Cari kunci `number` + `answer` ganda | `scoringRules.json` | Tidak ada duplikasi | `81_A` muncul 2 kali, disengaja | PASS (dikoreksi) |
| ST-08 | Total poin | Jumlah aturan dengan `answer = A` | `scoringRules.json` | 91 sesuai desain | 91 | PASS (dikoreksi) |
| ST-09 | Total poin | Jumlah aturan dengan `answer = B` | `scoringRules.json` | 89 sesuai desain | 89 | PASS (dikoreksi) |
| ST-10 | Label analisis | Cakupan rentang 0–9 | `analysisRules.json` | Semua nilai tercakup | Semua tercakup | PASS |
| ST-11 | Interpretasi | Cakupan rentang 0–9 per dimensi | `traits.json` | Semua nilai tercakup | Celah pada G 0–2 dan 8–9, T 7–9, V 8–9, X 4–5 | FAIL |
| ST-12 | Struktur data | Kunci field interpretasi valid | `traits.json` | Semua memakai `min` dan `max` | Dimensi X indeks 2 memakai `msx`, `max` hilang | FAIL |
| ST-13 | Tumpang tindih | Deteksi rentang yang beririsan | `traits.json` | Tidak ada irisan | N 4 dan 6, Z 6 beririsan | FAIL |
| ST-14 | Cakupan nomor | Setiap nomor 1–90 memiliki aturan | `scoringRules.json` | Semua ada | Semua ada | PASS |
| ST-15 | Berkas lama | Pastikan berkas lama tidak diimpor | `fetchJson.js`, `Quiz.jsx`, `calculateScore.js` | Tidak ada impor | Tidak ada impor | PASS |

Catatan: ST-08 dan ST-09 semula memakai batas 90 karena dianggap satu pilihan per pasangan. Setelah konfirmasi penyusun instrumen, soal 81 pilihan A memang menambah dua dimensi, sehingga batas yang benar adalah 91 untuk A dan 89 untuk B. Status di atas sudah dikoreksi.

### 3.3 Simulasi skor yang dijalankan

Simulasi memakai fungsi yang sama secara logika dengan `calculateScore`, dijalankan di Node.js terhadap berkas lokal.

| ID | Skenario | Input | Actual Result | Status |
| --- | --- | --- | --- | --- |
| SM-01 | Semua jawaban A | 90 kunci bernilai `"A"` | Total 91 poin, G = 8, L = 8 | Sesuai desain, PASS |
| SM-02 | Semua jawaban B | 90 kunci bernilai `"B"` | Total 89 poin | Sesuai desain, PASS |
| SM-03 | Jawaban campuran | 45 A dan 45 B | Total bergantung nomor yang dijawab A; soal 81 A menambah 2 poin | Belum diuji menyeluruh |

SM-03 ditandai belum diuji karena tidak ada data peserta nyata untuk dibandingkan.

### 3.4 Ketiadaan pengujian yang tidak dapat diklaim

Dokumen ini **tidak** mengklaim:

- Pengujian fungsional antarmuka sudah dilakukan.
- Pengujian integrasi dengan Firebase produksi sudah dilakukan.
- Pengujian autentikasi dengan akun nyata sudah dilakukan.
- Pengujian API sudah dilakukan, karena API backend belum ada.
- Pengujian beban atau keamanan sudah dilakukan.

Semua test case pada bagian 4 berstatus **NOT EXECUTED** kecuali yang sudah tercatat di bagian 3.2 dan 3.3.

## 4. Penjelasan teknis dan rancangan test case

### 4.1 Rancangan pengujian fungsional

| ID | Fitur | Skenario | Input | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- | --- | --- |
| FT-01 | Registrasi | Daftar dengan email baru dan password valid | Email baru, password ≥ 6 karakter, nama | Akun dibuat, dokumen `users` terbentuk dengan `role: "user"` | Belum dijalankan | NOT EXECUTED |
| FT-02 | Registrasi | Daftar dengan email yang sudah terdaftar | Email terdaftar | Pesan galat, tidak ada dokumen baru | Belum dijalankan | NOT EXECUTED |
| FT-03 | Registrasi | Verifikasi tujuan navigasi setelah daftar | Pendaftaran berhasil | Diarahkan ke `/Login` | Kode mengarah ke `/auth/Login` yang tidak terdaftar | NOT EXECUTED, indikasi cacat |
| FT-04 | Login | Login kandidat valid | Email dan password benar | Masuk ke `/Index` | Belum dijalankan | NOT EXECUTED |
| FT-05 | Login | Login admin valid | Akun dengan `role: admin` | Diarahkan ke `/admin/dashboard` | Belum dijalankan | NOT EXECUTED |
| FT-06 | Login | Login password salah | Password salah | Pesan "Login gagal" | Belum dijalankan | NOT EXECUTED |
| FT-07 | Login Google | Klik tombol Google | Akun Google | Masuk dan diarahkan | Berpotensi galat karena `e` tidak didefinisikan | NOT EXECUTED, indikasi cacat |
| FT-08 | Tutorial | Klik tombol tes sebelum tutorial | Belum menyelesaikan tutorial | Peringatan tampil, tes tidak dimulai | Belum dijalankan | NOT EXECUTED |
| FT-09 | Tutorial | Selesaikan tutorial | Membuka `/Tutorial` | `localStorage.tutorialDone = "true"` | Belum dijalankan | NOT EXECUTED |
| FT-10 | Mulai tes | Klik Ikuti Tes | Tutorial selesai, status `-` | `examStatus = in_progress`, waktu tercatat, masuk `/Quiz` | Belum dijalankan | NOT EXECUTED |
| FT-11 | Mulai tes | Klik Ikuti Tes setelah selesai | `examStatus = completed` | Tombol nonaktif | Belum dijalankan | NOT EXECUTED |
| FT-12 | Pengerjaan | Pilih jawaban A pada soal | Klik pilihan A | Jawaban tersimpan di state dan `localStorage` | Belum dijalankan | NOT EXECUTED |
| FT-13 | Pengerjaan | Pindah soal lewat sidebar | Pilih nomor soal | Soal berubah, jawaban tetap | Belum dijalankan | NOT EXECUTED |
| FT-14 | Submit | Submit dengan jawaban lengkap | 90 jawaban | Dokumen `user_results` terbentuk, layar selesai tampil | Belum dijalankan | NOT EXECUTED |
| FT-15 | Submit | Submit dengan jawaban kurang | 89 jawaban | Peringatan, submit ditolak | Belum dijalankan | NOT EXECUTED |
| FT-16 | Submit | Waktu habis dengan jawaban lengkap | Deadline lewat | Submit otomatis | Belum dijalankan | NOT EXECUTED |
| FT-17 | Submit | Waktu habis dengan jawaban kurang | Deadline lewat | Tawaran 5 menit tambahan | Belum dijalankan | NOT EXECUTED |
| FT-18 | Guard ujian | Buka `/Quiz` setelah selesai | `examStatus = completed` | Dialihkan ke `/index` | Belum dijalankan | NOT EXECUTED |
| FT-19 | Admin | Tambah pengguna | Nama, email, password, role | Akun dan dokumen terbentuk | Belum dijalankan | NOT EXECUTED |
| FT-20 | Admin | Tambah pengguna dengan email duplikat | Email terdaftar | Pesan galat dari Identity Toolkit | Belum dijalankan | NOT EXECUTED |
| FT-21 | Admin | Ubah pengguna | Nama dan role baru | Dokumen berubah, email Auth tidak berubah | Belum dijalankan | NOT EXECUTED |
| FT-22 | Admin | Hapus pengguna | Pilih pengguna, konfirmasi | Dokumen `users` hilang, akun Auth masih ada | Belum dijalankan | NOT EXECUTED |
| FT-23 | Admin | Reset progres | Pilih pengguna, konfirmasi | `examStatus = "-"`, `user_results` dihapus, `emailSentAt` dipertahankan | Belum dijalankan | NOT EXECUTED |
| FT-24 | Admin | Impor XLSX valid | Berkas dengan kolom Nama, Email | Baris baru tampil di pratinjau | Belum dijalankan | NOT EXECUTED |
| FT-25 | Admin | Impor XLSX duplikat | Email sudah ada | Baris ditandai TERDAFTAR dan dilewati | Belum dijalankan | NOT EXECUTED |
| FT-26 | Admin | Kirim email | Pilih pengguna, konfirmasi | Email terkirim, `emailSentAt` terisi | Belum dijalankan | NOT EXECUTED |
| FT-27 | Admin | Kirim email ke pengguna yang sudah dikirimi | Baris terkunci | Baris tidak dapat dipilih | Belum dijalankan | NOT EXECUTED |
| FT-28 | Admin | Lihat hasil | Buka `/admin/test-result` | Daftar hasil tampil | Belum dijalankan | NOT EXECUTED |
| FT-29 | Admin | Bandingkan dua kandidat | Pilih dua baris, klik Compare | Modal perbandingan tampil | Belum dijalankan | NOT EXECUTED |
| FT-30 | Admin | Ekspor PDF | Pilih hasil, ekspor | Berkas PDF berisi laporan dan grafik | Belum dijalankan | NOT EXECUTED |
| FT-31 | Admin | Tandai sudah direview | Ubah status | `users.hasReviewed` berubah | Belum dijalankan | NOT EXECUTED |
| FT-32 | Admin | Cari kandidat | Ketik nama | Daftar terfilter | Belum dijalankan | NOT EXECUTED |

### 4.2 Rancangan pengujian autentikasi dan otorisasi

| ID | Fitur | Skenario | Input | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- | --- | --- |
| AT-01 | Proteksi rute | Akses `/Index` tanpa login | Tanpa sesi | Dialihkan ke `/Login` | Belum dijalankan | NOT EXECUTED |
| AT-02 | Proteksi rute | Akses `/admin/dashboard` sebagai kandidat | Sesi `role: user` | Dialihkan ke `/` | Belum dijalankan | NOT EXECUTED |
| AT-03 | Proteksi rute | Akses `/Quiz` sebagai admin | Sesi `role: admin` | Dialihkan ke `/` | Belum dijalankan | NOT EXECUTED |
| AT-04 | Sesi | Tutup tab lalu buka kembali | Persistensi sesi | Sesi berakhir karena `browserSessionPersistence` | Belum dijalankan | NOT EXECUTED |
| AT-05 | Logout | Klik logout | Sesi aktif | Sesi berakhir, `tutorialDone` terhapus | Belum dijalankan | NOT EXECUTED |
| AT-06 | Perubahan role | Ubah role di Firestore saat sesi aktif | Sesi berjalan | Perubahan berlaku setelah muat ulang | Belum dijalankan | NOT EXECUTED |
| AT-07 | Akses langsung SDK | Panggil Firestore dari konsol sebagai kandidat | Sesi kandidat | Harus ditolak aturan | Tidak dapat diuji, aturan tidak tersedia | NOT EXECUTED |

### 4.3 Rancangan pengujian basis data

| ID | Fitur | Skenario | Input | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- | --- | --- |
| DB-01 | Struktur `users` | Buat pengguna baru | Data form lengkap | 12 field sesuai dokumentasi | Belum dijalankan | NOT EXECUTED |
| DB-02 | Struktur `user_results` | Submit hasil | Jawaban lengkap | 8 field, `submittedAt` bertipe Timestamp | Belum dijalankan | NOT EXECUTED |
| DB-03 | Relasi | Ambil hasil lalu cocokkan ke `users` | UID yang sama | Data penggabungan lengkap | Belum dijalankan | NOT EXECUTED |
| DB-04 | Yatim | Hapus dokumen `users` lalu baca hasil | UID terhapus | Hasil tetap ada, nama jatuh ke salinan di hasil | Belum dijalankan | NOT EXECUTED |
| DB-05 | Duplikasi hasil | Submit dua kali | Dua submit | Dua dokumen berbeda | Belum dijalankan | NOT EXECUTED |
| DB-06 | Batch reset | Reset progres | Pengguna dengan tiga hasil | Semua hasil terhapus, field direset | Belum dijalankan | NOT EXECUTED |
| DB-07 | Query email | Impor 100 email | Berkas besar | Query dibagi per 30 | Belum dijalankan | NOT EXECUTED |

### 4.4 Rancangan pengujian API

Karena API backend belum ada, pengujian API hanya dapat menyasar endpoint pihak ketiga dan fungsi internal.

| ID | Fitur | Skenario | Input | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- | --- | --- |
| AP-01 | Identity Toolkit | `signUp` dengan email baru | Body valid | `localId` dikembalikan | Belum dijalankan | NOT EXECUTED |
| AP-02 | Identity Toolkit | `signUp` dengan email duplikat | Email terdaftar | `error.message = EMAIL_EXISTS` | Belum dijalankan | NOT EXECUTED |
| AP-03 | Identity Toolkit | `signUp` dengan password lemah | Password pendek | Galat dari layanan | Belum dijalankan | NOT EXECUTED |
| AP-04 | Identity Toolkit | `signUp` tanpa API key | Query key dihapus | Galat otorisasi | Belum dijalankan | NOT EXECUTED |
| AP-05 | EmailJS | Kirim satu email | Parameter valid | Permintaan diterima | Belum dijalankan | NOT EXECUTED |
| AP-06 | Cloud Function | Panggil `setAdminRole` sebagai admin | Token admin | `message` sukses | Kemungkinan selalu `permission-denied` | NOT EXECUTED, indikasi cacat |
| AP-07 | Cloud Function | Panggil `setAdminRole` tanpa auth | Tanpa token | `permission-denied` | Belum dijalankan | NOT EXECUTED |

### 4.5 Rancangan validasi skoring

| ID | Fitur | Skenario | Input | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- | --- | --- |
| SC-01 | Skoring | Semua jawaban A | 90 x A | Total 91 | 91 | Sudah diuji, PASS (dikoreksi) |
| SC-02 | Skoring | Semua jawaban B | 90 x B | Total 89 | 89 | Sudah diuji, PASS (dikoreksi) |
| SC-03 | Skoring | Nomor 81 pilihan A | `{"81":"A"}` | Dua dimensi, G dan L, masing-masing 1 poin | G = 1, L = 1 | Sudah diuji, PASS (dikoreksi) |
| SC-04 | Interpretasi | Skor 0 pada dimensi G | `score = 0` | Interpretasi tersedia | `"-"` | Sudah diuji, FAIL |
| SC-05 | Interpretasi | Skor 8 pada dimensi G | `score = 8` | Interpretasi tersedia | `"-"` | Sudah diuji, FAIL |
| SC-06 | Interpretasi | Skor 4 pada dimensi X | `score = 4` | Interpretasi tersedia | `"-"` karena kunci `msx` | Sudah diuji, FAIL |
| SC-07 | Interpretasi | Skor 4 pada dimensi N | `score = 4` | Satu interpretasi deterministik | Cocok pada dua rentang, yang pertama dipakai | Sudah diuji, perilaku tidak deterministik secara spesifikasi |
| SC-08 | Top traits | Report berisi Z, E, K | Skor tinggi pada Z | Z tidak masuk top traits | Belum dijalankan | NOT EXECUTED |
| SC-09 | Top traits | Report hanya 2 dimensi valid | 2 elemen | Mengembalikan 2 elemen | Belum dijalankan | NOT EXECUTED |
| SC-10 | Label | Skor 4 dan 5 | Skor berurutan | `LOW` lalu `HIGH` | Belum dijalankan | NOT EXECUTED |

### 4.6 Rancangan pengujian penanganan galat

| ID | Fitur | Skenario | Input | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- | --- | --- |
| EH-01 | `saveResult` | Firestore menolak penulisan | Aturan menolak | Pengguna mendapat pesan gagal | Hanya `console.error`, pengguna tetap melihat layar selesai | Sudah ditelaah dari kode, indikasi cacat |
| EH-02 | `startExam` | Koneksi terputus | Offline | Pengguna diberi tahu | Hanya `console.error` | Sudah ditelaah dari kode, indikasi cacat |
| EH-03 | `generateReport` | Kode dimensi tidak ada di `traits` | Kode asing | Dilewati tanpa galat | Perilaku sesuai kode | Sudah ditelaah dari kode, PASS |
| EH-04 | `getDuration` | `startTime` kosong | `null` | `"00:00"` | Perilaku sesuai kode | Sudah ditelaah dari kode, PASS |
| EH-05 | Impor | Berkas bukan XLSX | Berkas teks | Pesan galat | `reject` dengan pesan | Sudah ditelaah dari kode, PASS |
| EH-06 | Impor | Kolom Email kosong | Baris tanpa email | Baris dilewati | `filter(Boolean)` | Sudah ditelaah dari kode, PASS |
| EH-07 | Login | Kredensial salah | Password salah | Pesan galat | `login` melempar, `Login` menampilkan pesan | Sudah ditelaah dari kode, PASS |
| EH-08 | Registrasi | Email sudah ada | Email terdaftar | Pesan galat | `register` mengembalikan `success: false`, UI tidak memeriksanya | Sudah ditelaah dari kode, indikasi cacat |

### 4.7 Rekomendasi infrastruktur pengujian

| Kebutuhan | Rekomendasi | Alasan |
| --- | --- | --- |
| Unit test fungsi murni | Vitest | Selaras dengan Vite, tanpa konfigurasi tambahan berat |
| Uji komponen | React Testing Library | Menguji alur form dan guard |
| Uji aturan Firestore | Firebase Emulator Suite | Menguji otorisasi tanpa menyentuh produksi |
| Uji Cloud Functions | `firebase-functions-test` yang sudah terpasang | Sudah ada di `functions/package.json:20` |
| Uji API usulan | Supertest atau Playwright API | Setelah API backend tersedia |
| Integrasi CI | GitHub Actions | Repository sudah memakai GitHub |

## 5. Diagram atau tabel terkait

```mermaid
flowchart LR
    A[Pengujian saat ini] --> B[Statis data JSON]
    A --> C[Telaah kode]
    A --> D[Tidak ada uji otomatis]
    E[Pengujian usulan] --> F[Vitest unit]
    E --> G[RTL komponen]
    E --> H[Emulator Firestore]
    E --> I[Uji Functions]
    E --> J[Uji API]
```

| Kebutuhan | Lokasi |
| --- | --- |
| Hasil uji statis | Bagian 3.2 |
| Simulasi skor | Bagian 3.3 |
| Rancangan fungsional | Bagian 4.1 |
| Rancangan autentikasi | Bagian 4.2 |
| Rancangan basis data | Bagian 4.3 |
| Rancangan API | Bagian 4.4 |
| Rancangan skoring | Bagian 4.5 |
| Rancangan galat | Bagian 4.6 |

## 6. Referensi file sumber

| Topik | Berkas |
| --- | --- |
| Skrip npm | `package.json:6-12` |
| Dependensi | `package.json:13-43` |
| Dependensi Functions | `functions/package.json:15-21` |
| Data yang diuji | `shared/scoring/data/questions.json`, `scoringRules.json`, `traits.json`, `analysisRules.json` |
| Kode skoring | `src/utils/calculateScore.js`, `generateReport.js`, `getTopTraits.js` |
| Kode layanan | `src/services/fetchData.js`, `manageUser.js`, `emailService.js`, `importService.js` |
| Guard | `src/components/security/AuthGuard.jsx`, `ProtectedLayout.jsx`, `ExamGuard.jsx` |

## 7. Keterbatasan dan hal yang belum dapat diverifikasi

1. **Belum dapat diverifikasi dari kode sumber:** hasil pengujian fungsional pada lingkungan nyata. Bukti yang dibutuhkan: eksekusi test case bagian 4.1 dan tangkapan layar.
2. **Belum dapat diverifikasi dari kode sumber:** hasil pengujian dengan data peserta asli. Bukti yang dibutuhkan: data jawaban dan skor acuan yang divalidasi psikolog.
3. **Belum dapat diverifikasi dari kode sumber:** perilaku aturan Firestore terhadap operasi tulis. Bukti yang dibutuhkan: uji dengan emulator memakai aturan produksi.
4. **Belum dapat diverifikasi dari kode sumber:** apakah pernah ada pengujian manual yang didokumentasikan di luar repository. Bukti yang dibutuhkan: dokumen pengujian terpisah dari tim.
5. **Belum dapat diverifikasi dari kode sumber:** apakah `firebase-functions-test` pernah dipakai. Bukti yang dibutuhkan: riwayat commit atau berkas uji yang tidak masuk repository.
