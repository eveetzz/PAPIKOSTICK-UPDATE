# Dokumentasi Sistem Berjalan — Aplikasi Tes PAPI Kostick

Folder ini menjelaskan sistem **sebagaimana berjalan sekarang**: kode yang ada di repository, konfigurasi yang dibaca proses, dan perilaku yang dapat diverifikasi dari sumber. Tidak ada rancangan usulan, riwayat perubahan, atau catatan audit di sini.

## 1. Bentuk sistem

| Lapisan | Teknologi | Peran |
| --- | --- | --- |
| Antarmuka | React 19 + Vite 7 | Menampilkan halaman kandidat dan admin |
| Autentikasi | Firebase Authentication | Login email/password dan Google |
| API | Express 4, folder `server/` | Satu-satunya jalur tulis, skoring, deadline, email |
| Basis data | Cloud Firestore | Simpan profil, sesi, hasil, audit |
| Email | EmailJS, dipanggil server | Kirim undangan berisi kredensial awal |
| Skoring | `shared/scoring/` | Sumber tunggal algoritma untuk klien dan server |

Klien membaca Firestore langsung untuk tampilan realtime, tetapi seluruh penulisan melewati API. `firestore.rules` menolak semua tulis dari klien.

```mermaid
flowchart LR
    U[Kandidat / Admin] --> SPA[SPA React]
    SPA -->|Login, ID token| AUTH[Firebase Auth]
    SPA -->|Baca realtime| FS[(Cloud Firestore)]
    SPA -->|JSON + Bearer token| API[Express API]
    API -->|Admin SDK| FS
    API -->|Admin SDK| AUTH
    API -->|Kirim email| EJS[EmailJS]
    API -->|Baca JSON| DATA[shared/scoring/data]
```

## 2. Perintah utama

Dijalankan dari root proyek.

| Perintah | Fungsi |
| --- | --- |
| `npm install` | Pasang dependensi klien |
| `npm run server:install` | Pasang dependensi API |
| `npm run dev` | Jalankan klien di `http://localhost:5173` |
| `npm run server` | Jalankan API di `http://localhost:3000/api/v1` |
| `npm run test:scoring` | Jalankan 18 uji otomatis |
| `npm run build` | Build klien ke `dist/` |

`npm run dev` dan `npm run server` harus berjalan bersamaan. Rincian penyiapan ada di `OPERATIONS.md`.

## 3. Environment

Klien membaca `.env` di root. API membaca `server/.env`.

| Berkas | Variabel wajib | Keterangan |
| --- | --- | --- |
| `.env` | `VITE_FIREBASE_*` | Konfigurasi Firebase Web SDK |
| `.env` | `VITE_API_BASE_URL` | Default `http://localhost:3000/api/v1` |
| `server/.env` | `FIREBASE_SERVICE_ACCOUNT_PATH` | Path berkas service account |
| `server/.env` | `EMAILJS_*` | Hanya bila fitur undangan dipakai |

Bila kredensial Firebase Admin kosong, server tetap berjalan dan mencetak peringatan (`server/src/server.js:9-15`). Endpoint yang menyentuh Firebase akan gagal sampai kredensial diisi.

## 4. Daftar dokumen

| No | Berkas | Isi |
| --- | --- | --- |
| 1 | `ARCHITECTURE.md` | Komponen, alur request, batas kepercayaan, peta folder |
| 2 | `API_REFERENCE.md` | 22 endpoint: method, peran, request, response, galat |
| 3 | `AUTH_AND_RULES.md` | Verifikasi token, peran, kepemilikan data, aturan Firestore |
| 4 | `DATABASE.md` | Koleksi Firestore, field, penulis, indeks |
| 5 | `SCORING_ENGINE.md` | 90 soal menjadi 20 dimensi, kontrak fungsi |
| 6 | `CLIENT_INTEGRATION.md` | `apiClient` dan layanan klien |
| 7 | `OPERATIONS.md` | Penyiapan lokal, Postman, pemecahan masalah |
| 8 | `TESTING.md` | Uji otomatis, build, cakupan, butir belum dijalankan |

## 5. Prinsip yang dijaga

1. **Satu mesin skoring.** Klien dan server mengimpor `shared/scoring/` yang sama. Tidak ada salinan aturan.
2. **Klien tidak menulis.** `firestore.rules` menolak seluruh `write`. Server memakai Admin SDK yang melewati aturan.
3. **Kredensial awal tertutup.** Password sementara hanya di `user_credentials`, tidak dapat dibaca klien, dihapus setelah email terkirim.
4. **Deadline dari server.** `examService.createSession` menetapkan `deadline` dan menyimpannya; klien hanya menampilkan.
5. **Skor dihitung server.** `submitSession` memakai jawaban mentah, bukan angka dari klien.
6. **Signature layanan dipertahankan.** Komponen dan halaman tidak diubah; layanan klien mempertahankan nama dan bentuk pemanggilan.
