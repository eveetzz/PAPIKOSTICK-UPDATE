# OPERATIONS.md — Menjalankan dan Merawat Sistem

## 1. Tujuan

Langkah operasional untuk menjalankan klien dan API di satu komputer, menyiapkan kredensial, memeriksa kesehatan, memakai koleksi Postman, dan menangani gejala umum.

## 2. Prasyarat

| Kebutuhan | Nilai |
| --- | --- |
| Node.js | 20 atau lebih; diuji pada v26.13.0 |
| npm | 10 atau lebih |
| Proyek Firebase | Aktif, dengan Authentication dan Firestore |
| Service account | Berkas JSON dari Firebase Console |
| Akun EmailJS | Opsional, hanya untuk fitur undangan |

## 3. Instalasi

```bash
npm install
npm run server:install
```

`server:install` menjalankan `npm --prefix server install`.

## 4. Environment klien

Buat `.env` di root proyek:

```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_API_BASE_URL=http://localhost:3000/api/v1
```

Contoh lengkap ada di `.env.example`.

## 5. Environment server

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

Contoh lengkap ada di `server/.env.example`.

| Variabel | Wajib | Default | Keterangan |
| --- | --- | --- | --- |
| `FIREBASE_SERVICE_ACCOUNT_PATH` | salah satu | — | Path relatif terhadap direktori kerja |
| `FIREBASE_PROJECT_ID` | salah satu | — | Alternatif tanpa berkas |
| `FIREBASE_CLIENT_EMAIL` | salah satu | — | Alternatif tanpa berkas |
| `FIREBASE_PRIVATE_KEY` | salah satu | — | `\n` pada nilai diganti baris baru |
| `PORT` | tidak | `3000` | Port API |
| `CORS_ORIGIN` | tidak | dua origin lokal | Dipisah koma |
| `EMAILJS_*` | untuk undangan | — | Bila kosong, endpoint undangan gagal `500` |
| `EXAM_DURATION_MINUTES` | tidak | `15` | Durasi ujian |
| `EXAM_EXTRA_MINUTES` | tidak | `5` | Dicadangkan |

## 6. Service account

1. Buka Firebase Console > Project Settings > Service Accounts.
2. Pilih *Generate new private key*.
3. Simpan sebagai `server/secrets/service-account.json`.
4. Folder `secrets/` sudah masuk `server/.gitignore`.

Alternatif: isi tiga variabel `FIREBASE_*` di `server/.env` dan kosongkan `FIREBASE_SERVICE_ACCOUNT_PATH`.

## 7. Menjalankan

### 7.1 Terminal pertama — API

```bash
npm run server
```

Keluaran yang diharapkan:

```text
API PAPI Kostick berjalan di http://localhost:3000/api/v1
Versi konfigurasi skoring: rules-180-90
```

`npm run server` menjalankan `node --watch src/server.js` pada folder `server/`, sehingga server restart saat berkas berubah. Untuk tanpa pemantauan, pakai `npm run server:start`.

### 7.2 Terminal kedua — klien

```bash
npm run dev
```

Klien berjalan di `http://localhost:5173`. Pastikan origin itu ada pada `CORS_ORIGIN`.

### 7.3 Pemeriksaan kesehatan

```bash
curl http://localhost:3000/api/v1/health
```

```json
{ "success": true, "data": { "status": "ok" } }
```

Bila kredensial Firebase Admin kosong, server tetap berjalan dan mencetak peringatan. Endpoint yang menyentuh Firebase akan gagal sampai kredensial diisi.

## 8. Menerapkan aturan Firestore

```bash
firebase deploy --only firestore:rules
```

Perintah ini memerlukan Firebase CLI dan akses ke proyek. Tanpa langkah ini, aturan di repository belum berlaku pada proyek nyata.

## 9. Koleksi Postman

Berkas: `server/postman/psi-api.postman_collection.json`.

| Langkah | Tindakan |
| --- | --- |
| 1 | Impor berkas ke Postman |
| 2 | Isi variabel `baseUrl` dengan `http://localhost:3000/api/v1` |
| 3 | Isi variabel `token` dengan Firebase ID token akun admin |
| 4 | Jalankan request sesuai urutan kelompok |

Token dapat diambil dari konsol peramban saat login:

```js
await firebase.auth().currentUser.getIdToken();
```

Tanpa token, seluruh request selain kesehatan akan dijawab `401 UNAUTHENTICATED`.

## 10. Urutan demonstrasi

| Langkah | Tindakan | Hasil |
| --- | --- | --- |
| 1 | Jalankan API dan klien | Dua proses aktif |
| 2 | Login sebagai admin | Diarahkan ke dashboard |
| 3 | Buat kandidat baru | Akun Auth, `users`, dan `user_credentials` terbentuk |
| 4 | Kirim undangan | Email berisi password, kredensial dihapus |
| 5 | Login sebagai kandidat | Profil dan status terbaca |
| 6 | Mulai tes | Sesi dibuat, deadline dari server |
| 7 | Jawab dan submit | Hasil tersimpan, skor dari server |
| 8 | Buka hasil di admin | Hasil tampil, dapat direview |
| 9 | Bandingkan dua hasil | Modal komparasi |

## 11. Pemecahan masalah

| Gejala | Penyebab | Tindakan |
| --- | --- | --- |
| `Tidak dapat menghubungi server API.` | API belum berjalan | Jalankan `npm run server` |
| `401 UNAUTHENTICATED` | Token tidak dikirim atau kedaluwarsa | Login ulang |
| `403 FORBIDDEN` pada endpoint admin | Peran bukan `admin` | Periksa `users.role` |
| `403 FORBIDDEN` pada semua request | Origin tidak ada di `CORS_ORIGIN` | Tambahkan origin klien |
| Peringatan kredensial Firebase Admin | `server/.env` belum diisi | Isi service account |
| `EADDRINUSE` pada port 3000 | Port dipakai proses lain | Ubah `PORT` dan `VITE_API_BASE_URL` |
| `500 INTERNAL_ERROR` saat undangan | `EMAILJS_*` kosong | Isi kredensial EmailJS |
| `Kredensial sudah tidak tersedia` | Email sudah pernah terkirim | Gunakan reset password |
| `403 NO_ACTIVE_SESSION` | Kandidat membuka soal tanpa sesi | Klik Ikuti Tes lebih dulu |
| `409 SESSION_EXPIRED` | Deadline lewat | Admin melakukan reset progres |
| `422 INCOMPLETE_ANSWERS` | Jawaban kurang dari 90 tanpa `force` | Kirim `force: true` atau lengkapi jawaban |
| `409 EXAM_ALREADY_COMPLETED` | Status ujian sudah `completed` | Admin melakukan reset progres |
| Firestore meminta indeks | Query `exam_sessions` komposit | Buat indeks dari tautan galat |
| `412` atau galat izin Firestore | Aturan belum diterapkan | Jalankan `firebase deploy --only firestore:rules` |

## 12. Menghentikan

Tekan `Ctrl+C` pada kedua terminal. Tidak ada proses latar yang perlu dibersihkan.

## 13. Menjalankan uji

```bash
npm run test:scoring
```

Menjalankan seluruh uji pada `server/tests/` dengan `node --test`. Rincian hasil ada di `TESTING.md`.

## 14. Build produksi klien

```bash
npm run build
```

Hasil di `dist/`. Peringatan ukuran chunk di atas 500 kB adalah saran optimasi, bukan galat.

## 15. Batas operasional

1. Kedua proses dijalankan manual; belum ada skrip gabungan.
2. API hanya mendengarkan `localhost`.
3. Belum ada Docker atau konfigurasi kontainer.
4. Belum ada skrip pembuatan admin pertama; admin awal dibuat manual di Firebase Console atau melalui `POST /candidates` dengan token admin yang sudah ada.
