# IMPLEMENTATION_GUIDE.md — Panduan Implementasi dan Menjalankan

## 1. Tujuan

Menjelaskan cara menjalankan sistem setelah implementasi, mengatur konfigurasi, memahami struktur kode baru, dan memverifikasi bahwa semuanya berjalan.

## 2. Ruang lingkup

Mencakup prasyarat, konfigurasi environment, perintah menjalankan, struktur folder, dan langkah verifikasi. Tidak mencakup deployment produksi karena API dijalankan lokal.

## 3. Prasyarat

| Kebutuhan | Versi | Catatan |
| --- | --- | --- |
| Node.js | 20 atau lebih | Dipakai Vite 7 dan Express |
| npm | 10 atau lebih | Manajemen paket |
| Proyek Firebase | aktif | Auth dan Firestore |
| Service account | berkas JSON | Untuk Admin SDK |
| Akun EmailJS | opsional | Hanya bila fitur undangan dipakai |

## 4. Konfigurasi

### 4.1 Environment klien

Berkas `.env` di root proyek.

```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_API_BASE_URL=http://localhost:3000/api/v1
```

### 4.2 Environment server

Berkas `server/.env`.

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

Alternatif tanpa berkas service account: isi `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, dan `FIREBASE_PRIVATE_KEY`.

### 4.3 Berkas rahasia

| Berkas | Lokasi | Status git |
| --- | --- | --- |
| `.env` | root | diabaikan |
| `server/.env` | `server/` | diabaikan |
| `service-account.json` | `server/secrets/` | diabaikan |

## 5. Menjalankan

### 5.1 Pasang dependensi

```bash
npm install
npm --prefix server install
```

### 5.2 Jalankan server API

```bash
npm run server
```

Keluaran:

```
API PAPI Kostick berjalan di http://localhost:3000/api/v1
Versi konfigurasi skoring: rules-180-90
```

### 5.3 Jalankan klien

Di terminal lain:

```bash
npm run dev
```

Klien berjalan di `http://localhost:5173`.

### 5.4 Perintah lain

| Perintah | Fungsi |
| --- | --- |
| `npm run server` | Jalankan API dengan pemantauan berkas |
| `npm run server:start` | Jalankan API tanpa pemantauan |
| `npm run test:scoring` | Uji mesin skoring dari root |
| `npm --prefix server test` | Uji mesin skoring dari folder server |
| `npm run build` | Bangun klien untuk produksi |

## 6. Struktur folder baru

```
psi-app/
  shared/
    scoring/
      calculateScore.js      skor 20 dimensi
      generateReport.js      label dan interpretasi
      getTopTraits.js        tiga dimensi dominan
      index.js               ekspor bersama
      data/
        questions.json       90 soal
        scoringRules.json    180 aturan
        traits.json          20 dimensi
        analysisRules.json   2 label
  server/
    .env.example
    README.md
    package.json
    postman/
      psi-api.postman_collection.json
    src/
      app.js
      server.js
      config/
        env.js
        firebase.js
        scoring.js
      middleware/
        auth.js
        errorHandler.js
        validate.js
      routes/
        authRoutes.js
        candidateRoutes.js
        examRoutes.js
        resultRoutes.js
        auditRoutes.js
      services/
        auditService.js
        candidateService.js
        emailService.js
        examService.js
        resultService.js
      utils/
        AppError.js
        http.js
    tests/
      scoring.test.js
```

## 7. Verifikasi cepat

| Langkah | Perintah atau aksi | Hasil yang diharapkan |
| --- | --- | --- |
| 1 | `npm run test:scoring` | 18 uji lulus |
| 2 | `npm run build` | Build selesai tanpa galat |
| 3 | `npm run server` | Server berjalan di port 3000 |
| 4 | `GET /api/v1/health` | `{"success":true,"data":{"status":"ok"}}` |
| 5 | `GET /api/v1/auth/me` tanpa token | `401 UNAUTHENTICATED` |
| 6 | Login sebagai admin di klien | Diarahkan ke dashboard |
| 7 | Buka daftar pengguna | Tabel tampil dan realtime |
| 8 | Buat kandidat baru | Akun dan dokumen terbentuk |
| 9 | Login sebagai kandidat, mulai tes | Sesi dibuat, timer 15 menit berjalan |
| 10 | Selesaikan tes | Hasil tampil, dokumen `user_results` terbentuk |
| 11 | Buka hasil di admin | Hasil baru terlihat |
| 12 | Bandingkan dua kandidat | Modal perbandingan tampil |

## 8. Menguji endpoint dengan Postman

1. Impor `server/postman/psi-api.postman_collection.json`.
2. Isi variabel `token` dengan Firebase ID token admin.
3. Jalankan request secara berurutan: Health, Auth, Candidates, Exam, Results, Audit.

Cara memperoleh token: buka aplikasi di browser, login, lalu jalankan di konsol:

```js
await firebase.auth().currentUser.getIdToken();
```

Bila SDK tidak tersedia di `window`, ambil token dari panel Network pada request ke API.

## 9. Menerapkan aturan Firestore

Aturan tersedia di `firestore.rules` dan sudah dirujuk `firebase.json`. Untuk menerapkan:

```bash
firebase deploy --only firestore:rules
```

Perintah ini memerlukan Firebase CLI dan akses ke proyek. Belum dijalankan pada pekerjaan ini.

## 10. Alur pengembangan

```mermaid
flowchart LR
    A[Ubah shared/scoring] --> B[Uji scoring]
    B --> C[Klien dan server ikut berubah]
    D[Ubah endpoint] --> E[Perbarui API_REFERENCE]
    E --> F[Uji Postman]
    C --> G[Build klien]
    F --> G
    G --> H[Catat di CHANGE_LOG]
```

## 11. Keterbatasan

1. API belum dideploy; hanya berjalan lokal.
2. Service account harus diperoleh manual dari konsol Firebase.
3. Belum ada skrip otomatis untuk membuat admin pertama.
4. Belum ada Docker atau konfigurasi kontainer.
