# Phase 5 — Port ke Node server (Render): SELESAI (implementasi + health test)

## Alasan

Upgrade Blaze gagal → Cloud Functions tidak bisa deploy. Firebase tetap dipakai
untuk **Auth + Firestore + Rules** (Spark, gratis). Server-side compute dipindah
ke **Node/Express** yang di-host di **Render** (free tier, cukup untuk demo).

## Arsitektur baru

| Lapisan |Tempat | Catatan |
|---|---|---|
| Auth + Firestore + Rules | Firebase `tugas-akhir-papikostick` | Spark, gratis |
| Server (10 endpoint) | Render Web Service | Express, verifikasi ID token |
| Frontend | GitHub Pages `eveetzz.github.io/PAPIKOSTICK-UPDATE` | `VITE_API_URL` → Render |

## File BARU — `server/`

| File | Isi |
|---|---|
| `package.json` | express, cors, dotenv, firebase-admin; `npm start` |
| `index.js` | Express app, CORS, JSON body, `/health`, `/api/:name`, error middleware |
| `lib/firebase.js` | Inisialisasi Admin SDK dari `FIREBASE_SERVICE_ACCOUNT` (JSON string) |
| `lib/errors.js` | `HttpsError` lokal + mapper kode → HTTP status |
| `lib/admin.js` | `requireAdmin`, `countAdmins`, `ensureNotLastAdmin`, `deleteResultsForUid` |
| `lib/context.js` | `verifyIdToken` → `context.auth = {uid, token}` |
| `lib/scoring.js` | Copy dari `functions/lib/scoring.js` (pure) |
| `lib/mailer.js` | EmailJS REST (baca `EMAILJS_*` dari `server/.env`) |
| `data/*.json` | Copy dari `functions/data/` |
| `handlers.js` | 10 handler dari `functions/index.js`, `HttpsError` lokal |
| `.env` | SATU-SATUNYA env server: `PORT`, `FIREBASE_SERVICE_ACCOUNT`, `EMAILJS_*`, `ALLOWED_ORIGIN` (di-ignore git) |
| `.gitignore` | `node_modules/`, `.env`, `*.log` |

### Endpoint

`POST /api/:name` dengan header `Authorization: Bearer <idToken>`.
Response sukses: `{ data: <result> }`.
Response error: `{ error: { code, message } }` + HTTP status (400/401/403/404/409/500).

`GET /health` → `{ ok: true, service: "psi-api" }`.

Daftar name: `setAdminRole`, `requestExtraTime`, `submitExam`, `startExam`,
`createUser`, `editUser`, `deleteUser`, `resetProgress`, `setReview`, `sendExamEmail`.

## File DIUBAH — frontend

| File | Perubahan |
|---|---|
| `src/services/api.js` | BARU: `api(name, payload)` → `fetch` + Bearer token |
| `src/services/adminService.js` | `httpsCallable` → `api()` |
| `src/services/examService.js` | `httpsCallable` → `api()` |
| `src/services/emailService.js` | `res.data` → `result` (api return data langsung) |
| `src/pages/Quiz.jsx` | `requestExtraTime` + `submitExam` via `api()`; `res.data` → `res` |
| `src/firebase.js` | Buang `getFunctions` / `connectFunctionsEmulator`; Auth + Firestore emulator wiring tetap |
| `.env` | `VITE_USE_EMULATOR=false` + `VITE_API_URL=http://localhost:3001` (di-ignore git) |
| `firebase.json` | Buang blok `functions` + `emulators.functions` |

## Yang TIDAK berubah

- Logika 10 handler (scoring, submit, startExam, admin, email) — sama persis.
- Firestore rules — sama.
- Role custom claim — sama, diverifikasi server via `verifyIdToken`.
- 2 collection `users` / `user_results`.
- Folder `functions/` dibiarkan sebagai arsip (tidak dihapus).

## Validasi lokal

- `node --check` semua file server: OK.
- `cd server && npm install`: OK.
- `npm run build`: sukses.
- Server start + `GET /health`: `{ok:true}`.
- `POST /api/startExam` tanpa token → **401**.

## File env — satu sumber per lapisan

Hanya **2 file `.env`**, keduanya di-ignore git (`git check-ignore` PASS):

| File | Dipakai | Isi |
|---|---|---|
| `.env` (root) | Frontend Vite | `VITE_FIREBASE_*`, `VITE_USE_EMULATOR=false`, `VITE_API_URL` |
| `server/.env` | Node server | `PORT`, `FIREBASE_SERVICE_ACCOUNT`, `EMAILJS_*`, `ALLOWED_ORIGIN` |

File env lain dihapus: `.env.production`, `.env.example`, `server/.env.example`, `functions/.env`.

`.gitignore` root punya pola `.env` (tanpa slash) → meng-ignore `.env` di semua folder.
`server/.gitignore` juga punya `.env`. Jadi credential tidak ikut ter-commit.

- `lib/firebase.js` baca `server/.env` → wajib `FIREBASE_SERVICE_ACCOUNT` (JSON string).
- `lib/mailer.js` baca `EMAILJS_*` dari `server/.env` (tanpa fallback).
- `dotenv.config()` hanya di `lib/firebase.js`.

## Deploy ke Render

1. Push repo ke GitHub.
2. Render Dashboard → **New → Web Service** → pilih repo.
3. Settings:
   - **Root Directory**: `server`
   - **Runtime**: Node
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Plan**: Free
4. Environment Variables (di Render dashboard):
   - `FIREBASE_SERVICE_ACCOUNT` = isi `newImportService.json` (single-line JSON)
   - `EMAILJS_SERVICE_ID`, `EMAILJS_TEMPLATE_ID`, `EMAILJS_PUBLIC_KEY`
   - `ALLOWED_ORIGIN` = `https://eveetzz.github.io,http://localhost:5173`
   - `PORT` = `3001` (Render juga inject PORT otomatis; ini opsional)
5. Deploy → tunggu `Live`. Catat URL, mis. `https://psi-api.onrender.com`.
6. Untuk build frontend production: edit `.env` root → `VITE_API_URL=https://psi-api.onrender.com`
   → `npm run build` → `npm run deploy`.

⚠️ Jangan commit `.env`, `server/.env`, `newImportService.json`.

## Smoke test

```bash
curl https://<render-url>/health
# {"ok":true,"service":"psi-api"}
```

Lalu di browser production:
1. Login admin → dashboard.
2. Buat user uji → cek Auth + `users` (field `password` ada).
3. Login user uji → mulai tes → cek `examStatus: in_progress`.
4. Kerjakan 90 soal → submit → cek `user_results` + status `completed`.
5. Submit ulang → ditolak.
6. Admin kirim email → `emailSentAt` terisi.

## Catatan demo

- Free tier Render **sleep** setelah ~15 menit idle → request pertama lambat. Normal.
- CORS dibatasi ke `https://eveetzz.github.io`. Kalau akses dari origin lain, 403.
- Token Firebase ID kedaluwarsa ~1 jam; SDK auto-refresh di `api()` via `getIdToken()`.
