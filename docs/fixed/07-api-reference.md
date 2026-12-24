# 07 — API Reference (Express `server/`)

Sumber: `server/index.js`, `server/context.js`, `server/controllers/*`,
`server/services/*`. Dokumen ini menggantikan `docs/documentation/11-api-reference.md`
dan sudah dikoreksi terhadap kode `2ab3556`.

## Base URL & health

| Lingkungan | Base URL |
|---|---|
| Lokal | `http://localhost:3001` (default `VITE_API_URL`) |
| Host | URL Web Service (Render), di-set lewat `VITE_API_URL` |

```text
GET /health  →  200 { "ok": true, "service": "psi-api" }
```

Tanpa autentikasi.

## Autentikasi

Semua endpoint kecuali `/health` wajib:

```http
Authorization: Bearer <Firebase ID token>
```

`withAuth` (`server/index.js:40-47`) memanggil `buildContext(req)`
(`server/context.js:7-23`):

| Kondisi | Error |
|---|---|
| Header tidak cocok `^Bearer\s+(.+)$` (case-insensitive) | `401 unauthenticated` "Token tidak ditemukan" |
| `admin.auth().verifyIdToken()` gagal | `401 unauthenticated` "Token tidak valid: ..." |
| Sukses | `context = { auth: { uid: decoded.uid, token: decoded } }` |

Otorisasi memakai **custom claim** `token.role`:

| Guard | Lokasi | Syarat | Error |
|---|---|---|---|
| `requireAdmin(ctx)` | `server/lib/admin.js:6-17` | `ctx.auth` ada dan `token.role === "admin"` | `401 unauthenticated` / `403 permission-denied` |
| `requireUser(ctx)` | `server/services/exam.js:22-30` | `ctx.auth` ada dan `token.role !== "admin"` | `401` / `403 permission-denied` "Admin tidak mengikuti ujian" |

Token dikirim client dari `src/services/api.js:17` (`user.getIdToken()`).

## Konvensi request/response

Sukses → HTTP 200:

```json
{ "data": { "...": "..." } }
```

Error → `{ "error": { "code": "...", "message": "..." } }`, dipetakan middleware
`server/index.js:66-80`:

| `code` | HTTP | Dipakai saat |
|---|---|---|
| `invalid-argument` | 400 | Validasi input gagal |
| `unauthenticated` | 401 | Token hilang/tidak valid |
| `permission-denied` | 403 | Role tidak sesuai |
| `not-found` | 404 | Dokumen user tidak ada |
| `already-exists` | 409 | Email terdaftar / tes sudah disubmit |
| `failed-precondition` | 409 | Status ujian tidak mengizinkan operasi |
| `resource-exhausted` | 429 | Kuota habis (terdefinisi, belum dipakai) |
| `internal` | 500 | Error tak tertangani |
| `unavailable` | 503 | (di `server/lib/errors.js`; client memakainya untuk error jaringan) |
| `deadline-exceeded` | 504 | (terdefinisi, belum dipakai) |

Error tak dikenal → `500 internal`.

Middleware juga menambah `status` dari `HttpsError.status`; `api.js:34-41`
membaca `body.error.code`/`message` dan melempar `Error` dengan `.code`,
`.status`, `.message`; sukses mengembalikan `body.data`.

## CORS (`server/index.js:16-32`)

| Aspek | Nilai |
|---|---|
| Origin diizinkan | `ALLOWED_ORIGIN` dipecah koma; default `https://eveetzz.github.io,http://localhost:5173,http://localhost:3000` |
| Tanpa header `Origin` | diizinkan (request non-browser) |
| Origin lain | callback error → `500` (bukan 403) |
| Method | `GET, POST, PATCH, DELETE, OPTIONS` |
| Header | `Content-Type, Authorization` |
| Body limit | `express.json({ limit: "1mb" })` |

## Daftar endpoint (11)

### Users — wajib `requireAdmin`

Controller: `server/controllers/users.js`. `uid` selalu dari path, digabung ke
payload sebelum masuk service (`users.js:1-38`).

#### `POST /users` — buat user

| Field body | Wajib | Validasi |
|---|---|---|
| `name` | ya | string |
| `email` | ya | string mengandung `@` |
| `password` | ya | string, panjang ≥ 6 |
| `role` | tidak | `"admin"` atau `"user"`; selain itu → `"user"` |
| `position` | tidak | default `"-"` |
| `company` | tidak | default `"-"` |

Langkah: `admin.auth().createUser({email, emailVerified:false, password, displayName:name})`
→ `setCustomUserClaims(uid,{role})` → `set users/{uid}` dengan
`email, displayName, password, role, position, company, examStatus:"-", examStartTime:null,
examEndTime:null, hasReviewed:false, createdAt: Date.now()`
(`server/services/users.js:53-79`).

Respons: `{ "data": { "uid": "..." } }`.

Error: `400` validasi; `409 already-exists` "Email sudah terdaftar"
(`auth/email-already-exists`); `403` non-admin.

#### `PATCH /users/:uid` — edit user

Body: `{ "name": "...", "email": "...", "role": "admin" | "user" }` — `role`
**wajib** salah satu dari dua nilai (`users.js:89-91`).

Langkah: `getUser(uid)` → bila admin → user, `ensureNotLastAdmin()` →
`updateUser(uid,{displayName:name, email})` → `setCustomUserClaims(uid,{role})`
→ `update users/{uid}` (`displayName`, `email`, `role`).

Respons: `{ "data": { "uid": "..." } }`.
Error: `400 invalid-argument`, `409 failed-precondition` (admin terakhir),
`not-found` dari Admin SDK jika uid tidak ada (dilempar 500 — lihat catatan).

#### `DELETE /users/:uid` — hapus user

Urutan: bila target admin → `ensureNotLastAdmin()`; `deleteResultsForUid(uid)`;
hapus `users/{uid}`; `admin.auth().deleteUser(uid)` (`users.js:102-116`).

Respons: `{ "data": { "uid": "..." } }`.

#### `POST /users/:uid/reset` — reset progres (retake)

Menulis 6 field ke `users/{uid}` dalam satu `batch.update` (`users.js:118-136`):

| Field | Nilai |
|---|---|
| `examStatus` | `"-"` |
| `examStartTime` | `null` |
| `examEndTime` | `null` |
| `extraDeadline` | `null` |
| `hasReviewed` | `false` |
| `emailSentAt` | `null` |

Lalu `deleteResultsForUid(uid)` menghapus semua `user_results` dengan
`uid` tersebut. Akun Auth, `password`, `role`, `displayName`, `email`,
`position`, `company`, `createdAt` **tidak** diubah.

Respons: `{ "data": { "uid": "..." } }`.

#### `PATCH /users/:uid/review` — tandai review

Body: `{ "status": true | false }` (wajib boolean; selain itu `400`). Menulis
`users/{uid}.hasReviewed`.

Respons: `{ "data": { "uid": "...", "status": true } }`.

#### `PATCH /users/:uid/role` — ubah role

Body: `{ "role": "admin" | "user" }`. Menolak menurunkan admin terakhir
(termasuk diri sendiri saat jumlah admin ≤ 1). Set claim + `users.role`.

Respons: `{ "data": { "message": "Role <role> untuk <uid> berhasil" } }`.

Catatan: route ini terdaftar di `server/index.js:59` tetapi **tidak ada
pemanggilnya di frontend** (`adminService.js` tidak mengekspos fungsi ini).

### Exams — wajib role user

Controller: `server/controllers/exams.js`. `uid` dari token.

#### `POST /exams/start`

Body: `{}` atau kosong.

Tolak bila `examStatus` ∈ {`in_progress`, `completed`}. Set `examStatus:"in_progress"`,
`examStartTime`, `examEndTime` (+15 menit), `hasReviewed:false`,
`extraDeadline:null`.

Respons:

```json
{ "data": { "examStartTime": 1797848472440, "examEndTime": 1797849372440 } }
```

Error: `404 not-found`, `409 failed-precondition`, `403` untuk admin.

#### `POST /exams/extra-time`

Syarat: `examStatus === "in_progress"` **dan** `extraDeadline` belum ada
(falsy). Set `extraDeadline = Date.now() + 300000`.

Respons: `{ "data": { "extraDeadline": 1797849672440 } }`.
Error: `409 failed-precondition` ("Tes tidak sedang berlangsung" / "Waktu
tambahan sudah pernah diambil").

#### `POST /exams/submit`

Body:

```json
{ "answers": { "1": "a", "2": "b" }, "force": false }
```

Validasi + transaksi lengkap ada di [05-rules-bisnis-ujian.md](./05-rules-bisnis-ujian.md).

Respons:

```json
{
  "data": {
    "resultId": "<uid>_<startMs>",
    "submittedAt": 1797848472440,
    "report": [ { "trait": "N", "score": 4, "category": "...", "description": "...", "label": "LOW ANALYSIS", "interpretation": "..." } ],
    "topTraits": [ { "trait": "L", "score": 9, "...": "..." } ],
    "duration": "12:41",
    "status": "completed"
  }
}
```

Error: `400 invalid-argument`, `403` admin, `404`, `409 failed-precondition`,
`409 already-exists`.

### Email — wajib `requireAdmin`

#### `POST /emails/exam`

Body: `{ "uids": ["uid1", "uid2"] }` — minimal 1, maksimal 50
(`server/services/mail.js:11-17`).

Per uid (`mail.js:23-49`):
1. Ambil `users/{uid}`; tidak ada → masuk `failed` (`"user tidak ditemukan"`).
2. `email` kosong → `failed` (`"email kosong"`).
3. Kirim via EmailJS REST (`server/lib/mailer.js`) dengan
   `template_params: { test_link, to_name, to_email, to_password }`.
4. Sukses → tulis `users/{uid}.emailSentAt = new Date().toLocaleString("id-ID",
   { dateStyle:"short", timeStyle:"short" })`.
5. Gagal → masuk `failed` (`reason: e.message`), loop lanjut.

Respons: `{ "data": { "sent": 2, "failed": [] } }`.

Error: `400 invalid-argument` bila `uids` kosong atau > 50; `403` non-admin.

Catatan operasional: EmailJS memakai `accessToken` (`EMAILJS_PRIVATE_KEY`);
loop berurutan tanpa jeda, sementara rate limit EmailJS ±1 request/detik —
pengiriman 50 uid bisa sebagian gagal karena throttling (belum ada retry).

## Client helper (`src/services/`)

```js
apiGet(path) / apiPost(path, payload) / apiPatch(path, payload) / apiDelete(path)
```

| Wrapper | Endpoint |
|---|---|
| `examService.startExam()` | `POST /exams/start` |
| `adminService.createUser(p)` | `POST /users` |
| `adminService.editUser({uid, ...rest})` | `PATCH /users/:uid` |
| `adminService.deleteUser({uid})` | `DELETE /users/:uid` |
| `adminService.resetProgress({uid})` | `POST /users/:uid/reset` |
| `adminService.setReview({uid, status})` | `PATCH /users/:uid/review` |
| `adminService.sendExamEmail(p)` | `POST /emails/exam` |
| `adminService.refreshMyToken()` | (bukan endpoint) `getIdToken(true)` |
| `emailService.sendEmail(uids)` | lewat `adminService.sendExamEmail({uids})` |
| `Quiz.jsx` langsung | `POST /exams/extra-time`, `POST /exams/submit` |

`getUsers` dan `getUserResults` (`src/services/manageUser.js`) **bukan REST** —
tetap `onSnapshot` Firestore. Route lama `POST /api/:name` sudah tidak ada.

## Perilaku error yang perlu diketahui

1. Error dari `firebase-admin` (mis. `auth/user-not-found`, `auth/email-already-exists`
   di `editUser`) bukan `HttpsError` → middleware mengembalikan `500 internal`
   dengan `err.message` asli, bukan kode terpetakan.
2. CORS origin terlarang menghasilkan error di middleware CORS → `500`.
3. `server/index.js` tidak memakai helmet/rate-limit; body dibatasi 1 MB.
