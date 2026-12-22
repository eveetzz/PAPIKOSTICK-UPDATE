# API Reference — Node/Express REST Server

Dokumen ini merujuk implementasi API **REST** di folder `server/`.
Arsitektur sebelumnya (Cloud Functions `onCall`, RPC `POST /api/:name`) sudah
digantikan. Untuk riwayat migrasi lihat [`phase/05-phase5.md`](./phase/05-phase5.md).

## Arsitektur

| Lapisan | Lokasi | Tanggung jawab |
|---|---|---|
| Routing + CORS + error | `server/index.js` | Daftarkan route, verifikasi token, mapping error |
| Auth context | `server/context.js` | `verifyIdToken()` → `context.auth = { uid, token }` |
| Controller | `server/controllers/{users,exams,emails}.js` | Baca `req.params`/`req.body`/`req.context`, panggil service, kirim JSON |
| Service | `server/services/{users,exam,mail}.js` | Logika bisnis + Firestore. Tidak pernah menyentuh `req`/`res` |
| Library | `server/lib/` | `firebase`, `errors`, `admin`, `scoring`, `mailer` |
| Data | `server/data/*.json` | Salinan soal, scoring rules, traits, analysis rules |

Aturan pemisahan: controller boleh tahu HTTP, service tidak. Controller user
mengambil `uid` dari path lalu menggabungkannya ke body sebelum panggil service.
Controller exam **tidak** mengirim `uid` — service mengambilnya dari
`context.auth.uid`.

Firebase tetap dipakai untuk **Auth + Firestore + Rules** (Spark). Server
memakai Admin SDK dengan service account.

## Base URL & Health

| Lingkungan | Base URL |
|---|---|
| Lokal | `http://localhost:3001` (dari `VITE_API_URL`) |
| Host | URL Web Service (mis. Render), di-set lewat `VITE_API_URL` |

```
GET /health
→ { "ok": true, "service": "psi-api" }
```

Tidak membutuhkan token.

## Autentikasi

Setiap endpoint kecuali `/health` wajib header:

```
Authorization: Bearer <Firebase ID token>
```

`withAuth` di `server/index.js` memanggil `buildContext(req)`:

- Header tidak ada atau tidak cocok `^Bearer\s+(.+)$` → `401 unauthenticated`.
- `admin.auth().verifyIdToken(idToken)` gagal → `401 unauthenticated`.
- Sukses → `context.auth = { uid: decoded.uid, token: decoded }`.

Role diambil dari **custom claim** (`context.auth.token.role`), bukan field
Firestore. Ada dua guard di service:

| Guard | Syarat |
|---|---|
| `requireUser(context)` | Harus login, `token.role !== "admin"` |
| `requireAdmin(context)` | Harus login, `token.role === "admin"` |

Client memperbarui token via `auth.currentUser.getIdToken()` di
`src/services/api.js`. Setelah perubahan role, frontend memanggil
`refreshMyToken()` (`getIdToken(true)`).

## Konvensi request/response

Request body JSON. Untuk `POST`/`PATCH` tanpa body, kirim `{}`.

Sukses (HTTP `200`):

```json
{ "data": { "...": "..." } }
```

Error:

```json
{ "error": { "code": "failed-precondition", "message": "Waktu ujian sudah habis" } }
```

| `code` | HTTP | Dipakai saat |
|---|---|---|
| `invalid-argument` | 400 | Input tidak valid / tidak lengkap |
| `unauthenticated` | 401 | Token hilang atau tidak valid |
| `permission-denied` | 403 | Role tidak sesuai |
| `not-found` | 404 | User tidak ada |
| `already-exists` | 409 | Email terdaftar / tes sudah disubmit |
| `failed-precondition` | 409 | Status ujian tidak mengizinkan operasi |
| `resource-exhausted` | 429 | Kuota habis |
| `internal` | 500 | Error tak tertangani |
| `unavailable` | 503 | Server tidak tersedia |
| `deadline-exceeded` | 504 | Timeout |

Error tak dikenal di middleware → `500 internal`.

CORS di `server/index.js`:

- Origin diizinkan: `ALLOWED_ORIGIN` (default
  `https://eveetzz.github.io,http://localhost:5173,http://localhost:3000`),
  plus request tanpa header `Origin` (non-browser).
- Method: `GET, POST, PATCH, DELETE, OPTIONS`.
- Header: `Content-Type, Authorization`.

## Daftar endpoint

### Users

Semua endpoint user memerlukan role **admin**. `uid` berasal dari URL path.

#### `POST /users` — buat user

Service: `services/users.js → createUser`.

| Field body | Wajib | Keterangan |
|---|---|---|
| `name` | ya | string |
| `email` | ya | harus mengandung `@` |
| `password` | ya | minimal 6 karakter |
| `role` | tidak | `"admin"` atau `"user"`; selain itu jadi `"user"` |
| `position` | tidak | default `"-"` |
| `company` | tidak | default `"-"` |

Membuat akun Firebase Auth + `setCustomUserClaims`, lalu menulis doc
`users/{uid}` (termasuk `password` **sengaja** disimpan untuk retake/email).

```json
→ { "data": { "uid": "<uid>" } }
```

Error: `400 invalid-argument`, `409 already-exists` (`auth/email-already-exists`).

#### `PATCH /users/:uid` — edit user

Service: `services/users.js → editUser`.

Body: `{ "name": "...", "email": "...", "role": "admin" | "user" }`.
`role` wajib salah satu dari keduanya. Update Auth (`displayName`, `email`,
claim) + doc `users/{uid}`.

```json
→ { "data": { "uid": "<uid>" } }
```

Error: `400 invalid-argument`, `403 permission-denied` bila menurunkan admin
terakhir (`ensureNotLastAdmin`).

#### `DELETE /users/:uid` — hapus user

Service: `services/users.js → deleteUser`.

Hapus semua `user_results` milik uid, doc `users/{uid}`, lalu akun Auth.
Menolak menghapus admin terakhir.

```json
→ { "data": { "uid": "<uid>" } }
```

#### `POST /users/:uid/reset` — reset progres (retake)

Service: `services/users.js → resetProgress`.

Reset 6 field di `users/{uid}`:

| Field | Nilai |
|---|---|
| `examStatus` | `"-"` |
| `examStartTime` | `null` |
| `examEndTime` | `null` |
| `extraDeadline` | `null` |
| `hasReviewed` | `false` |
| `emailSentAt` | `null` |

Plus hapus semua `user_results` milik uid. Akun Auth, `password`, `role`,
`displayName`, `email`, `position`, `company`, `createdAt` **tidak** diubah.
Tombol "Ikuti Tes" aktif lagi, lalu `startExam` memberi waktu baru.

```json
→ { "data": { "uid": "<uid>" } }
```

#### `PATCH /users/:uid/review` — tandai review

Service: `services/users.js → setReview`.

Body: `{ "status": true | false }` (wajib boolean). Menulis `users/{uid}.hasReviewed`.

```json
→ { "data": { "uid": "<uid>", "status": true } }
```

#### `PATCH /users/:uid/role` — ubah role via claim

Service: `services/users.js → setAdminRole`.

Body: `{ "role": "admin" | "user" }`. Set custom claim + `users/{uid}.role`.
Menolak menurunkan admin terakhir, termasuk diri sendiri.

```json
→ { "data": { "message": "Role user untuk <uid> berhasil" } }
```

### Exams

Role **user** (`requireUser`). Admin ditolak `403`. `uid` selalu dari
`context.auth.uid`, tidak pernah dari body atau URL.

#### `POST /exams/start` — mulai ujian

Service: `services/exam.js → startExam`.

Body: `{}`.

Menolak bila `examStatus` sudah `in_progress` atau `completed`. Lalu set:

- `examStatus: "in_progress"`
- `examStartTime: now`
- `examEndTime: now + 15 menit`
- `extraDeadline: null`
- `hasReviewed: false`

```json
→ { "data": { "examStartTime": 1797848472440, "examEndTime": 1797849372440 } }
```

Error: `409 failed-precondition` ("Tes sudah dimulai atau selesai").

#### `POST /exams/extra-time` — ambil waktu tambahan 5 menit

Service: `services/exam.js → requestExtraTime`.

Body: `{}`.

Syarat: `examStatus === "in_progress"` dan `extraDeadline` belum ada.
`extraDeadline = Date.now() + 5 * 60 * 1000` — dihitung **saat dipanggil**,
boleh setelah `examEndTime` lewat (sesuai konsep spare time). Hanya sekali.

```json
→ { "data": { "extraDeadline": 1797849672440 } }
```

Error: `409 failed-precondition` (bukan `in_progress`, atau ekstra sudah diambil).

#### `POST /exams/submit` — kumpulkan jawaban

Service: `services/exam.js → submitExam`.

Body:

```json
{
  "answers": { "1": "a", "2": "b", "...": "..." },
  "force": false
}
```

Validasi `answers`: tepat **90** key, nomor `1..90`, nilai `"a"` atau `"b"`.

Dalam satu transaksi Firestore:

1. Cek `examStatus === "in_progress"`.
2. `deadline = extraDeadline ?? examEndTime`. Bila `!force` dan `now > deadline`
   → `409`.
3. Hitung skor/report/topTraits/duration dengan `lib/scoring.js` + `data/*.json`.
4. `resultId = "${uid}_${examStartTime}"`. Tolak bila doc `user_results/{resultId}`
   sudah ada.
5. Tulis `user_results/{resultId}` + update `users/{uid}` dengan
   `examStatus` (`force ? "uncompleted" : "completed"`) dan `hasReviewed: false`.

`force: true` melewati cek deadline dan menandai hasil `uncompleted`
(dipakai saat waktu tambahan habis dengan jawaban seadanya).

```json
→ {
  "data": {
    "resultId": "<uid>_<startMs>",
    "submittedAt": 1797848472440,
    "report": { "...": "..." },
    "topTraits": ["..."],
    "duration": "14 menit 32 detik",
    "status": "completed"
  }
}
```

Error: `400 invalid-argument`, `409 already-exists`, `409 failed-precondition`.

### Email

#### `POST /emails/exam` — kirim email password

Role **admin**. Service: `services/mail.js → sendExamEmail`.

Body: `{ "uids": ["<uid>", "..."] }`, minimal 1, maksimal 50 uid.

Untuk tiap uid: baca `users/{uid}` → kirim via `sendPasswordEmail`
(EmailJS REST dengan `accessToken` private key di `server/lib/mailer.js`) →
tulis `emailSentAt` (string `toLocaleString("id-ID")`). Kegagalan per-user
tidak membatalkan yang lain, tercatat di `failed`.

```json
→ { "data": { "sent": 2, "failed": [{ "uid": "...", "reason": "..." }] } }
```

Error: `400 invalid-argument`, `403 permission-denied`.

EmailJS memakai mode **server-side** → wajib `accessToken` (`EMAILJS_PRIVATE_KEY`).
Rate limit EmailJS ±1 request/detik; loop saat ini berurutan tanpa jeda.

## Skenario ujian end-to-end

```
Index (tutorialDone, status bukan completed/uncompleted)
  → POST /exams/start
  → /Quiz (baca examEndTime dari Firestore client)
  → kerjakan 90 soal (state + localStorage.temp_answers)

Waktu utama habis (15 mnt):
  ├─ semua terjawab → POST /exams/submit { force:false } → completed
  └─ belum lengkap → Swal info → POST /exams/extra-time (otomatis, tanpa klik)
        → +5 mnt dari saat habis
        → waktu tambahan habis → Swal info → POST /exams/submit { force:true }
          → uncompleted → ResultScreen → tombol "Kembali ke Home" → /Index
```

Catatan: `Quiz.jsx` masih membaca `examEndTime`/`extraDeadline` lewat
`getDoc(doc(db, "users", uid))` (Firestore client, diizinkan rules untuk owner).
Timer visual dan `localStorage.temp_answers` tetap di client.

`status: "uncompleted"` yang dikirim `Quiz.jsx` saat auto-submit **tidak**
dipakai server; status ditentukan dari `force` di `submitExam`.

## Client helper

`src/services/api.js` mengekspor:

```js
apiGet(path)
apiPost(path, payload)
apiPatch(path, payload)
apiDelete(path)
```

Semua menambahkan Bearer token, melempar `Error` dengan `.code`, `.status`,
`.message`, dan mengembalikan `body.data` langsung.

| Wrapper | Endpoint |
|---|---|
| `examService.startExam()` | `POST /exams/start` |
| `adminService.createUser(p)` | `POST /users` |
| `adminService.editUser({uid, ...rest})` | `PATCH /users/:uid` |
| `adminService.deleteUser({uid})` | `DELETE /users/:uid` |
| `adminService.resetProgress({uid})` | `POST /users/:uid/reset` |
| `adminService.setReview({uid, status})` | `PATCH /users/:uid/review` |
| `adminService.sendExamEmail(p)` | `POST /emails/exam` |
| `emailService.sendEmail(uids)` | via `adminService.sendExamEmail` |
| `Quiz.jsx` | `POST /exams/extra-time`, `POST /exams/submit` |

`getUsers` dan `getUserResults` di `src/services/manageUser.js` **masih**
`onSnapshot` Firestore, bukan endpoint REST.

Route lama `POST /api/:name` sudah dihapus → `404 Cannot POST`.

## Konfigurasi & jalan lokal

Frontend (`.env` root, di-ignore git):

```
VITE_FIREBASE_*
VITE_USE_EMULATOR=false
VITE_API_URL=http://localhost:3001
```

Server (`server/.env`, di-ignore git):

```
PORT=3001
FIREBASE_SERVICE_ACCOUNT=<JSON service account, opsional di lokal>
EMAILJS_SERVICE_ID=...
EMAILJS_TEMPLATE_ID=...
EMAILJS_PUBLIC_KEY=...
EMAILJS_PRIVATE_KEY=...
LINK_TEST=...
ALLOWED_ORIGIN=...
```

`server/lib/firebase.js` membaca `FIREBASE_SERVICE_ACCOUNT` dari env; kalau
tidak ada, fallback ke `newImportService.json` di root (juga di-ignore git).
`dotenv.config()` hanya dipanggil di `server/lib/firebase.js`.

Jalankan:

```bash
# terminal 1
cd server && npm start      # http://localhost:3001

# terminal 2
npm run dev                 # http://localhost:5173
```

Validasi cepat:

```bash
curl http://localhost:3001/health
curl -X POST http://localhost:3001/exams/start   # 401 tanpa token
```

## Catatan

- Project aktif: `tugas-akhir-papikostick` (Spark; Auth + Firestore + Rules
  gratis, tidak butuh Blaze).
- Folder `functions/` dibiarkan sebagai arsip, tidak lagi dipakai.
- Jangan commit `.env`, `server/.env`, `newImportService.json`.
