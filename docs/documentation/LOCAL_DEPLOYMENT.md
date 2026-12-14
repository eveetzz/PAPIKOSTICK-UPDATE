# LOCAL_DEPLOYMENT.md — Menjalankan Sistem Secara Lokal

## 1. Tujuan

Menjelaskan langkah operasional untuk menjalankan API dan klien di satu komputer, termasuk pemeriksaan awal, urutan menjalankan, dan pemecahan masalah yang umum.

## 2. Ruang lingkup

Mencakup prasyarat, penyiapan kredensial, dua proses yang harus berjalan, pemeriksaan kesehatan, dan daftar gejala beserta penyebab. Tidak mencakup deployment publik.

## 3. Ringkasan

| Komponen | Alamat | Perintah |
| --- | --- | --- |
| API Express | `http://localhost:3000/api/v1` | `npm run server` |
| Klien Vite | `http://localhost:5173` | `npm run dev` |

Keduanya harus berjalan bersamaan. Klien memanggil API untuk semua operasi tulis.

## 4. Prasyarat

| Kebutuhan | Nilai |
| --- | --- |
| Node.js | 20 atau lebih (diuji pada v26.13.0) |
| npm | 10 atau lebih |
| Proyek Firebase | Aktif, dengan Auth dan Firestore |
| Service account | Berkas JSON dari Firebase Console |
| Akun EmailJS | Opsional, untuk fitur undangan |

## 5. Penyiapan sekali jalan

### 5.1 Dependensi

```bash
npm install
npm --prefix server install
```

### 5.2 Environment klien

Buat `.env` di root:

```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_API_BASE_URL=http://localhost:3000/api/v1
```

### 5.3 Environment server

Buat `server/.env`:

```env
FIREBASE_SERVICE_ACCOUNT_PATH=./secrets/service-account.json
PORT=3000
CORS_ORIGIN=http://localhost:5173,http://localhost:4173
EMAILJS_SERVICE_ID=
EMAILJS_TEMPLATE_ID=
EMAILJS_PUBLIC_KEY=
EMAILJS_PRIVATE_KEY=
EXAM_DURATION_MINUTES=15
EXAM_EXTRA_MINUTES=5
```

### 5.4 Service account

1. Buka Firebase Console > Project Settings > Service Accounts.
2. Pilih *Generate new private key*.
3. Simpan sebagai `server/secrets/service-account.json`.
4. Pastikan folder `secrets/` tidak masuk Git (sudah ada di `server/.gitignore`).

Alternatif tanpa berkas: isi `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, dan `FIREBASE_PRIVATE_KEY` pada `server/.env`.

## 6. Menjalankan

### 6.1 Terminal pertama — API

```bash
npm run server
```

Keluaran yang diharapkan:

```text
API PAPI Kostick berjalan di http://localhost:3000/api/v1
Versi konfigurasi skoring: rules-180-90
```

### 6.2 Terminal kedua — klien

```bash
npm run dev
```

### 6.3 Pemeriksaan kesehatan

```bash
curl http://localhost:3000/api/v1/health
```

```json
{ "success": true, "data": { "status": "ok" } }
```

Bila `FIREBASE_*` belum diisi, server tetap berjalan dan mencetak peringatan. Endpoint yang menyentuh Firebase akan gagal sampai kredensial diisi.

## 7. Menerapkan aturan Firestore

```bash
firebase deploy --only firestore:rules
```

Perintah ini memerlukan Firebase CLI dan akses ke proyek. Belum dijalankan pada pekerjaan ini.

## 8. Urutan demonstrasi

| Langkah | Tindakan | Hasil |
| --- | --- | --- |
| 1 | Jalankan API dan klien | Dua proses aktif |
| 2 | Login sebagai admin | Diarahkan ke dashboard |
| 3 | Buat kandidat baru | Akun Auth dan dokumen `users` terbentuk |
| 4 | Kirim undangan | Email berisi password, kredensial dihapus |
| 5 | Login sebagai kandidat | Profil dan status ujian terbaca |
| 6 | Mulai tes | Sesi dibuat, timer dari server |
| 7 | Jawab dan submit | Hasil tersimpan, skor dari server |
| 8 | Buka hasil di admin | Hasil tampil, dapat direview |
| 9 | Bandingkan dua hasil | Modal komparasi |

## 9. Pemecahan masalah

| Gejala | Penyebab | Tindakan |
| --- | --- | --- |
| `Tidak dapat menghubungi server API` | API belum berjalan | Jalankan `npm run server` |
| `401 UNAUTHENTICATED` | Token kedaluwarsa atau tidak dikirim | Login ulang |
| `403 FORBIDDEN` | Peran bukan admin | Periksa `users.role` |
| `Kredensial Firebase Admin belum diatur` | `server/.env` belum diisi | Isi service account |
| `EADDRINUSE` pada port 3000 | Port dipakai proses lain | Ubah `PORT` |
| CORS ditolak | Origin klien tidak terdaftar | Tambahkan ke `CORS_ORIGIN` |
| `NO_ACTIVE_SESSION` | Belum memulai sesi | Klik Ikuti Tes |
| `SESSION_EXPIRED` | Deadline lewat | Admin melakukan reset |
| Email gagal terkirim | `EMAILJS_*` kosong | Isi kredensial EmailJS |
| Indeks Firestore diminta | Query komposit `uid` + `status` | Buat indeks dari tautan galat |

## 10. Menghentikan

Tekan `Ctrl+C` pada kedua terminal. Tidak ada proses latar yang perlu dibersihkan.

## 11. Keterbatasan

1. Kedua proses harus dijalankan manual; belum ada skrip gabungan.
2. API hanya mendengarkan `localhost`.
3. Belum ada Docker atau konfigurasi kontainer.
4. Belum ada skrip pembuatan admin pertama.
