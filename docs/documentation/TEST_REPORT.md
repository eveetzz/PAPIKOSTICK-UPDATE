# TEST_REPORT.md — Laporan Pengujian

## 1. Tujuan

Mencatat pengujian yang benar-benar dijalankan pada pekerjaan ini, lengkap dengan perintah, keluaran, dan kesimpulan. Pengujian yang belum dijalankan ditandai dengan jelas.

## 2. Ruang lingkup

Mencakup uji unit mesin skoring, pemeriksaan build klien, pemeriksaan titik akhir dasar, dan telaah statis. Tidak mencakup pengujian dengan data Firebase produksi, pengujian beban, atau pengujian penetrasi.

## 3. Lingkungan pengujian

| Aspek | Nilai |
| --- | --- |
| Sistem operasi | Windows |
| Node.js | v26.13.0 |
| Peramban | tidak dipakai pada uji otomatis |
| Firebase | tidak dihubungi pada uji unit |
| Data | berkas lokal di `shared/scoring/data/` |
| Tanggal | 12 Desember 2026 |

## 4. Uji unit mesin skoring dan lapisan HTTP

### 4.1 Perintah

```bash
npm run test:scoring
```

Setara dengan:

```bash
node --test server/tests/
```

Terdapat dua berkas uji: `server/tests/scoring.test.js` (12 uji mesin skoring) dan `server/tests/api.test.js` (6 uji lapisan HTTP yang tidak memerlukan kredensial Firebase).

### 4.2 Hasil mesin skoring

| No | Uji | Keluaran | Status |
| --- | --- | --- | --- |
| 1 | Data soal berisi 90 nomor unik 1–90 | 90 nomor | PASS |
| 2 | Data aturan 180 entri, 20 dimensi | sesuai | PASS |
| 3 | Setiap dimensi memiliki 9 aturan | sesuai | PASS |
| 4 | Soal 81 pilihan A menambah G dan L | G=1, L=1 | PASS |
| 5 | Soal 81 pilihan B tidak menambah poin | total 0 | PASS |
| 6 | Seluruh jawaban A menghasilkan total 91 | 91 | PASS |
| 7 | Seluruh jawaban B menghasilkan total 89 | 89 | PASS |
| 8 | Jawaban kosong menghasilkan semua nol | 0 | PASS |
| 9 | Jawaban tidak valid diabaikan | 0 | PASS |
| 10 | `countAnswers` hanya menghitung A dan B | 2 dari 4 | PASS |
| 11 | `generateReport` menghasilkan 20 entri berlabel | 20 | PASS |
| 12 | `getTopTraits` mengecualikan Z, E, K | maksimal 3 | PASS |

### 4.3 Hasil lapisan HTTP

| No | Uji | Hasil | Status |
| --- | --- | --- | --- |
| 13 | `GET /api/v1/health` mengembalikan status ok | 200, header `X-Request-Id` ada | PASS |
| 14 | Endpoint terlindungi menolak tanpa token | 401 `UNAUTHENTICATED` | PASS |
| 15 | Token palsu ditolak sebelum menyentuh Firestore | 401 `UNAUTHENTICATED` | PASS |
| 16 | Rute tidak dikenal mengembalikan 404 seragam | 404 `NOT_FOUND` | PASS |
| 17 | `X-Request-Id` dari klien dipakai ulang | header sama | PASS |
| 18 | Origin di luar daftar CORS ditolak | bukan 200 | PASS |

### 4.4 Ringkasan

```
tests 18
pass 18
fail 0
duration_ms 1083.5573
```

Kesimpulan: seluruh uji mesin skoring dan lapisan HTTP lulus.

## 5. Pemeriksaan build klien

### 5.1 Perintah

```bash
npm run build
```

### 5.2 Hasil

```
vite v7.1.12 building for production...
✓ 3426 modules transformed.
dist/index.html                     0.73 kB
dist/assets/index--O2aPnPY.css     46.71 kB │ gzip: 9.16 kB
dist/assets/index-B0PfLNhO.js   3,139.35 kB │ gzip: 971.62 kB
✓ built in 14.76s
```

Kesimpulan: build berhasil. Peringatan ukuran chunk di atas 500 kB bersifat saran optimasi, bukan galat.

Catatan: peringatan `DEP0205` muncul dari alat Vite, bukan dari kode aplikasi.

## 6. Pemeriksaan titik akhir dasar

Server dijalankan dengan `PORT=3999` untuk menghindari bentrok port.

| No | Permintaan | Hasil | Status |
| --- | --- | --- | --- |
| 1 | `GET /api/v1/health` | `{"success":true,"data":{"status":"ok"}}` | PASS |
| 2 | `GET /api/v1/config/questions` tanpa token | `401` | PASS |
| 3 | `GET /api/v1/tidak-ada` | `404` dengan kode `NOT_FOUND` | PASS |
| 4 | Impor 14 modul server dan `shared/scoring/index.js` | Semua berhasil dimuat | PASS |

Kesimpulan: rakitan Express dapat dimuat, seluruh modul server dapat diimpor, dan middleware autentikasi menolak permintaan tanpa token.

## 7. Telaah statis

| No | Pemeriksaan | Cara | Hasil |
| --- | --- | --- | --- |
| 1 | Tidak ada operasi tulis Firestore di klien | `grep` untuk `setDoc`, `updateDoc`, `deleteDoc`, `writeBatch`, `addDoc` di `src/` | Tidak ditemukan |
| 2 | Tidak ada impor ke `src/data` | `grep` untuk `../data` dan `./data` | Tidak ditemukan |
| 3 | Jumlah endpoint | hitung `router.get/post/put/patch/delete` | 21 pada router, ditambah `/health` menjadi 22 |
| 4 | Signature layanan dipertahankan | baca ulang pemanggil di `src/pages`, `src/components` | Sesuai |
| 5 | Kunci EmailJS tidak lagi di klien | `grep` `VITE_EMAILJS` di `src/` | Tidak ditemukan |

## 8. Pengujian yang belum dijalankan

| No | Uji | Alasan | Status |
| --- | --- | --- | --- |
| 1 | Login nyata dengan akun Firebase | Butuh proyek Firebase aktif | NOT EXECUTED |
| 2 | Buat kandidat lewat API | Butuh service account | NOT EXECUTED |
| 3 | Kirim email undangan | Butuh kredensial EmailJS | NOT EXECUTED |
| 4 | Alur ujian penuh di peramban | Butuh akun dan sesi | NOT EXECUTED |
| 5 | Submit dan penyimpanan hasil | Butuh Firestore | NOT EXECUTED |
| 6 | Aturan Firestore dengan emulator | Emulator belum disiapkan | NOT EXECUTED |
| 7 | Komparasi kandidat di UI | Butuh data hasil | NOT EXECUTED |
| 8 | Ekspor PDF | Butuh data hasil | NOT EXECUTED |
| 9 | Uji beban dan konkurensi | Di luar cakupan | NOT EXECUTED |
| 10 | Uji penetrasi | Di luar cakupan | NOT EXECUTED |
| 11 | Uji dengan data peserta nyata | Tidak ada data berlabel | NOT EXECUTED |

## 9. Rencana pengujian lanjutan

| Prioritas | Uji | Cara |
| --- | --- | --- |
| Tinggi | Alur ujian ujung ke ujung | Jalankan API dan klien, login kandidat, selesaikan 90 soal |
| Tinggi | Aturan Firestore | Emulator Firestore dengan `firestore.rules` |
| Tinggi | Buat dan hapus kandidat | Postman dengan token admin |
| Sedang | Undangan email | Postman dengan kredensial EmailJS uji |
| Sedang | Komparasi hasil | Postman dengan dua hasil nyata |
| Rendah | Uji komponen | React Testing Library |

## 10. Kesimpulan

| Aspek | Status |
| --- | --- |
| Mesin skoring | Terverifikasi, 12 uji lulus |
| Lapisan HTTP | Terverifikasi, 6 uji lulus |
| Build klien | Terverifikasi, berhasil |
| Titik akhir dasar | Terverifikasi, 2 dari 22 diperiksa |
| Alur ujung ke ujung | Belum dijalankan |
| Keamanan aturan | Belum dijalankan |

Angka 91 dan 89 pada seluruh jawaban A dan B adalah hasil eksekusi nyata, bukan perkiraan.

## 11. Keterbatasan

1. Tidak ada pengujian terhadap Firebase produksi.
2. Uji endpoint otomatis terbatas pada jalur yang tidak memerlukan Firebase: kesehatan, penolakan token, rute tidak dikenal, dan CORS.
3. Tidak ada pengukuran kinerja.
4. Peringatan ukuran bundel belum ditangani.
