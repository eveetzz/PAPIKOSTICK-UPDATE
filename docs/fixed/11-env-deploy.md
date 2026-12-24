# 11 — Environment, Konfigurasi, Deploy

## Variabel environment

### Frontend — `.env` (root, di-ignore git)

| Variable | Dipakai di | Keterangan |
|---|---|---|
| `VITE_FIREBASE_API_KEY` | `src/firebase.js:7` | Firebase Web API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | `src/firebase.js:8` | |
| `VITE_FIREBASE_PROJECT_ID` | `src/firebase.js:9` | |
| `VITE_FIREBASE_STORAGE_BUCKET` | `src/firebase.js:10` | |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | `src/firebase.js:11` | |
| `VITE_FIREBASE_APP_ID` | `src/firebase.js:12` | |
| `VITE_USE_EMULATOR` | `src/firebase.js:24` | `"true"` → konek Auth/Firestore ke `127.0.0.1:9099/8080` |
| `VITE_API_URL` | `src/services/api.js:3` | Base URL REST; default `http://localhost:3001` bila kosong |

### Backend — `server/.env` (di-ignore lewat `server/.gitignore`)

| Variable | Dipakai di | Keterangan |
|---|---|---|
| `PORT` | `server/index.js:81` | Default `3001` |
| `EMAILJS_SERVICE_ID` | `server/lib/mailer.js:8` | |
| `EMAILJS_TEMPLATE_ID` | `server/lib/mailer.js:9` | |
| `EMAILJS_PUBLIC_KEY` | `server/lib/mailer.js:10` | Dikirim sebagai `user_id` |
| `EMAILJS_PRIVATE_KEY` | `server/lib/mailer.js:11` | Dikirim sebagai `accessToken` (wajib untuk server-side) |
| `LINK_TEST` | `server/lib/mailer.js:14` | Nilai `test_link` di template email |
| `FIREBASE_SERVICE_ACCOUNT` | `server/lib/firebase.js:12` | JSON service account (string). Opsional di lokal — fallback ke `server/newImportService.json` |
| `ALLOWED_ORIGIN` | `server/index.js:16` | Daftar origin dipisah koma; default `https://eveetzz.github.io,http://localhost:5173,http://localhost:3000` |

Catatan penting: variabel EmailJS sekarang **tidak** dipakai di frontend.
`src/services/emailService.js` meneruskan ke `POST /emails/exam`; tidak ada
`VITE_EMAILJS_*` yang dibaca kode aktif.

`dotenv.config()` dipanggil hanya di `server/lib/firebase.js:6` dengan path
eksplisit `server/.env` — sehingga `server/lib/mailer.js` dan `server/index.js`
mendapat env setelah `require("./lib/firebase")` (urutan `require` di
`server/index.js:3` sebelum modul lain).

## Konfigurasi Firebase

| File | Isi |
|---|---|
| `.firebaserc` | `default: tugas-akhir-papikostick`, `demo: demo-psi` |
| `firebase.json` | `firestore.rules`; emulator auth 9099, firestore 8080, UI 4000, `singleProjectMode: true` |
| `firestore.rules` | Aturan keamanan (lihat 04) |

Tidak ada konfigurasi `hosting` di `firebase.json`. Frontend dideploy lewat
`gh-pages` (`package.json:2` `homepage: https://eveetzz.github.io/PAPIKOSTICK-UPDATE`).

## Menjalankan lokal

```bash
# Sekali
npm install
cd server && npm install && cd ..

# Terminal 1
cd server && npm start        # http://localhost:3001

# Terminal 2
npm run dev                   # http://localhost:5173
```

Validasi cepat:

```bash
curl http://localhost:3001/health                # {"ok":true,"service":"psi-api"}
curl -X POST http://localhost:3001/exams/start    # 401 unauthenticated (tanpa token)
```

## Emulator (test rules)

```bash
# dari root
firebase emulators:exec --only firestore,functions --project demo-psi "node functions/test/run.js"
```

Atau via `cd functions && npm test` (script `functions/package.json` menjalankan
perintah yang sama). Catatan: folder `functions/` sudah diarsipkan (tidak ada
blok `functions` di `firebase.json`), sedangkan `functions/test/run.js:40`
menyambung ke functions emulator di `127.0.0.1:5001` — jadi perintah ini
kemungkinan gagal pada tahap callable (`httpsCallable`), meski emulator
auth/firestore-nya jalan; **perlu verifikasi** dengan menjalankannya. Test
tersebut relevan untuk `firestore.rules` dan callable lama, bukan untuk server
Express.

Frontend bisa diarahkan ke emulator dengan `VITE_USE_EMULATOR=true` di `.env`.

## Migrasi schema & kredensial

Skrip: `migrate-schema.js` (root).

| Peran | Project ID | Kredensial |
|---|---|---|
| Lama (sumber, read-only) | `latfirebase-9a8b9` | `importService.json` |
| Baru (tujuan) | `tugas-akhir-papikostick` | `newImportService.json` (root & `server/`) |

```bash
node migrate-schema.js           # dry-run (tidak menulis)
node migrate-schema.js --apply   # tulis placeholder + buat admin default
```

Perilaku:

1. Inisialisasi dua app Admin (`old`, `new`).
2. `oldDb.listCollections()` → per koleksi `limit(1).get()` → nama field +
   deteksi subcollection.
3. Placeholder nilai kosong: number→0, boolean→false, string→"", array→[],
   Timestamp/GeoPoint/Reference→null, map → rekursif.
4. Tulis `{collection}/_schema_sample` di project baru (+ subcollection
   `{collection}/_schema_sample/{sub}/_schema_sample`).
5. Buat akun admin default: `admin@papikostick.com` / `admin123` (`emailVerified: true`),
   claim `{role:"admin"}`, dokumen `users/{uid}` dengan `merge: true`
   (`role:"admin"`, `examStatus:"-"`, `examStartTime:null`, `examEndTime:null`,
   `hasReviewed:false`, `createdAt`). Bila email sudah ada → claim diperbarui,
   dokumen di-merge.
6. Project lama **hanya dibaca** (`limit(1).get()`, `listCollections`); tidak ada
   `set/update/delete` pada `oldDb`.

Password admin default `admin123` adalah **kredensial lemah** — ganti setelah
migrasi (tidak ada UI ubah password; gunakan Firebase Console/Admin SDK).

## Backfill claim admin

```bash
npm run backfill:claims
# node scripts/backfill-admin-claims.js [--dry-run]
```

Membaca semua `users` dengan `role == "admin"`, memastikan akun Auth ada, lalu
`setCustomUserClaims(uid, { role: "admin" })`. Tanpa `--dry-run` skrip menulis.
Skrip memakai `server/newImportService.json` (`require("../newImportService.json")`
dari `scripts/`).

## Deploy

| Komponen | Cara | Catatan |
|---|---|---|
| Frontend | `npm run deploy` (`gh-pages -d dist`) | `homepage` menunjuk `https://eveetzz.github.io/PAPIKOSTICK-UPDATE` |
| Rules | `firebase deploy --only firestore:rules --project tugas-akhir-papikostick` | — |
| Backend | Host Web Service (mis. Render) menjalankan `node index.js` dari `server/` | Env produksi: `FIREBASE_SERVICE_ACCOUNT` (JSON), `EMAILJS_*`, `LINK_TEST`, `ALLOWED_ORIGIN`, `PORT` |

**Perlu verifikasi**: `vite.config.js` tidak mendefinisikan `base`. Untuk
deploy `gh-pages` ke subpath (`/PAPIKOSTICK-UPDATE/`), Vite обычно memerlukan
`base: "/PAPIKOSTICK-UPDATE/"` agar aset dan `BrowserRouter` bekerja. Build
lokal yang ada menghasilkan `<script src="/assets/...">` (path absolut root) —
indikasi `base` belum diset. Konfirmasi cara rilis sebenarnya sebelum mengandalkan
`npm run deploy`.

**Perlu verifikasi**: setelah deploy frontend ke origin baru, tambahkan origin
itu ke `ALLOWED_ORIGIN` di server agar CORS mengizinkan.

## File yang tidak boleh di-commit

`git check-ignore` terkonfirmasi untuk:

- `.env` (`.gitignore:12`)
- `importService.json`, `newImportService.json` (`.gitignore:10-11`)
- `server/.env` (`server/.gitignore:2`)
- `server/newImportService.json` (terkena `.gitignore:11` untuk nama file)
- `firestore-debug.log` (`*.log`)

## Kapabilitas project Firebase

Dokumen lama menyebut project berjalan di **Spark** (Auth + Firestore + Rules
gratis). Kode `functions/` adalah arsip Cloud Functions (Blaze). Dengan arsitektur
REST + Admin SDK, project hanya membutuhkan Auth + Firestore + service account
— tidak butuh Cloud Functions aktif. Status paket project **perlu verifikasi**
di console Firebase.
