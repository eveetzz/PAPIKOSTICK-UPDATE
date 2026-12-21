# Phase 5 — Node Server (pengganti Cloud Functions): SELESAI

## Alasan

Upgrade ke Blaze gagal. Cloud Functions butuh Blaze (`artifactregistry.googleapis.com`).
Firestore + Auth tetap jalan di Spark. Solusi: jalankan logika backend di Node server
lokal memakai Admin SDK + service account. Admin SDK lolos `firestore.rules`
sama seperti Cloud Functions dulu.

Semua jalan lokal: server menyajikan `dist/` + endpoint `/api/*` di origin yang sama.
Tidak ada CORS, tidak ada mixed content.

## Struktur

```
server/
  index.js        # entry: dotenv → firebase.js → listen(PORT)
  firebase.js     # initializeApp({ credential: cert(serviceAccount) })
  app.js          # express: json, routes, static dist/, SPA fallback, error handler
  auth.js         # middleware: Bearer → verifyIdToken → context.auth
  errors.js       # AppError + statusFor(code)
  routes.js       # 1 route /api/:name → handler lookup
  handlers.js     # 10 handler (data, context), dipindah dari functions/index.js
  lib/
    admin.js      # requireAdmin, countAdmins, ensureNotLastAdmin, deleteResultsForUid
    scoring.js
    mailer.js
  data/           # salinan JSON scoring
  newImportService.json   # gitignored
  .env / .env.example     # gitignored / di-track
  package.json    # "type": "module"
```

## Keputusan desain

| Keputusan | Nilai |
|---|---|
| Modul | ESM (`import` / `export const`), selaras dengan frontend |
| Signature handler | `(data, context)` — **tidak** pakai `(req, res)` |
| Transport | Hanya `routes.js` yang tahu soal HTTP |
| Error | `AppError(code, msg)` → JSON `{error:{code:"functions/xxx"}}` |
| Layer | 2: transport (`routes.js` + `handlers.js`) + bisnis (`lib/*.js`). Repository tidak dibuat |
| `functions/` | Dibiarkan dormant sebagai cadangan |

## Perubahan handler

10 handler dipindah verbatim dari `functions/index.js`. Satu-satunya perubahan mekanis:
- `functions.https.HttpsError` → `AppError`
- `exports.x = callable(async ...)` → `export const x = async ...`

Daftar: `setAdminRole`, `requestExtraTime`, `submitExam`, `startExam`, `createUser`,
`editUser`, `deleteUser`, `resetProgress`, `setReview`, `sendExamEmail`.

## Mapping error

| AppError code | HTTP |
|---|---|
| `invalid-argument` | 400 |
| `unauthenticated` | 401 |
| `permission-denied` | 403 |
| `not-found` | 404 |
| `already-exists` | 409 |
| `failed-precondition` | 412 |
| `internal` | 500 |

Response error identik dengan `onCall`:
```json
{ "error": { "code": "functions/unauthenticated", "message": "Token tidak ada" } }
```

## Client

`src/services/api.js` (BARU) — shim `call(name)(data)`:
- POST `/api/<name>` dengan `Authorization: Bearer <idToken>`.
- Resolve `{ data }`, reject dengan `code: "functions/xxx"`.

Ganti import:
| File | Dari | Ke |
|---|---|---|
| `adminService.js` | `httpsCallable(functions,...)` | `call(...)` dari `api.js` |
| `examService.js` | sama | sama |
| `Quiz.jsx` | `httpsCallable(functions,"submitExam"/"requestExtraTime")` | `call("submitExam")` / `call("requestExtraTime")` |
| `emailService.js` | sudah pakai `sendExamEmail` dari adminService | tidak diubah |

`src/firebase.js`: hapus `getFunctions` + `connectFunctionsEmulator`.
`VITE_USE_EMULATOR` tetap dipakai untuk Auth + Firestore emulator saat dev.

`vite.config.js`: tambah proxy `/api` → `http://localhost:3000` supaya `npm run dev`
tetap bisa panggil server lokal.

## Cara jalan (lokal)

```bash
# terminal 1 — backend
cd server
npm install        # sudah terpasang
npm start          # http://localhost:3000

# terminal 2 — frontend dev
npm run dev        # http://localhost:5173, /api di-proxy ke :3000

# atau produksi lokal (satu origin)
npm run build
cd server && npm start   # buka http://localhost:3000
```

## Validasi

- `node --check` semua file server: OK.
- Modul ESM load: `firebase.js` → `lib/admin.js` → `handlers.js`: OK.
- `curl POST /api/submitExam` tanpa token → `401` + JSON error.
- `GET /` → `200 text/html` (serve `dist/`).
- `npm run build` frontend: sukses.

Belum ada smoke test end-to-end dengan token Auth asli (butuh user login).

## Yang tidak berubah

- `firestore.rules` — Admin SDK lolos rules. Tidak ada deploy, tidak ada dry-run functions.
- Scoring, submit, startExam, role/claim, email — logika sama persis.
- 2 collection: `users`, `user_results`.

## Catatan

- `server/newImportService.json` & `server/.env` gitignored — jangan commit.
- Deploy Cloud Functions tidak dipakai. `firebase.json` masih punya blok functions
  (dormant, tidak di-deploy).
- `functions/.env` masih ada untuk cadangan; runtime sekarang baca `server/.env`.
