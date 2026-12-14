# API_REFERENCE.md — Referensi Endpoint

## 1. Tujuan

Mencatat seluruh endpoint yang berjalan pada API Express: method, path, peran yang diizinkan, bentuk request, bentuk response, dan kode galat. Seluruh isi diturunkan dari berkas router di `server/src/routes/`.

## 2. Informasi umum

### 2.1 Base URL

```text
http://localhost:3000/api/v1
```

Nilai dapat diubah melalui `PORT` pada `server/.env`.

### 2.2 Autentikasi

Semua endpoint kecuali `/health` memerlukan header:

```http
Authorization: Bearer <firebase-id-token>
```

Token diverifikasi oleh `verifyToken` (`server/src/middleware/auth.js:8-38`). Peran diambil dari `users/{uid}.role`; selain `admin` dianggap `user`.

### 2.3 Bentuk response sukses

```json
{
  "success": true,
  "data": {}
}
```

Response berhalaman menambahkan `meta`:

```json
{
  "success": true,
  "data": [],
  "meta": { "page": 1, "limit": 20, "total": 0 }
}
```

### 2.4 Bentuk response galat

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Data permintaan tidak valid.",
    "details": [{ "field": "email", "message": "Format email tidak valid." }],
    "requestId": "b3f1c2d4-..."
  }
}
```

`requestId` selalu ada. Nilainya diambil dari header `X-Request-Id` bila dikirim klien (`server/src/utils/http.js:12-16`).

### 2.5 Daftar kode galat

| Kode | Status | Sumber |
| --- | --- | --- |
| `VALIDATION_ERROR` | 400 | `validate.js`, validasi manual |
| `UNAUTHENTICATED` | 401 | `verifyToken` |
| `FORBIDDEN` | 403 | `requireRole`, CORS, kepemilikan data |
| `NO_ACTIVE_SESSION` | 403 | `configRoutes` |
| `NOT_FOUND` | 404 | `notFoundHandler`, layanan |
| `EMAIL_EXISTS` | 409 | `candidateService.createUser` |
| `EXAM_ALREADY_COMPLETED` | 409 | `examService.createSession` |
| `SESSION_CLOSED` | 409 | `examService.saveAnswer` |
| `SESSION_EXPIRED` | 409 | `examService.saveAnswer` |
| `ALREADY_SUBMITTED` | 409 | `examService.submitSession` |
| `INCOMPLETE_ANSWERS` | 422 | `examService.submitSession` |
| `INTERNAL_ERROR` | 500 | `errorHandler` |

## 3. Kesehatan

### `GET /health`

Tanpa token. Dipakai untuk memastikan server hidup.

Response `200`:

```json
{ "success": true, "data": { "status": "ok" } }
```

## 4. Autentikasi dan profil

### `POST /auth/sync-profile`

Membuat dokumen `users/{uid}` bila belum ada. Idempoten: dokumen yang sudah ada tidak ditimpa (`server/src/routes/authRoutes.js:18-49`).

| Bagian | Field | Aturan |
| --- | --- | --- |
| Body | `name` | opsional, 1–100 karakter |

Response `201` saat dokumen dibuat:

```json
{ "success": true, "data": { "uid": "<uid>", "created": true, "role": "user" } }
```

Response `200` saat dokumen sudah ada:

```json
{ "success": true, "data": { "uid": "<uid>", "created": false, "role": "admin" } }
```

### `GET /auth/me`

Profil pengguna aktif. Field `password` dibuang bila masih ada di dokumen lama.

Response `200`:

```json
{
  "success": true,
  "data": {
    "uid": "<uid>",
    "role": "user",
    "email": "kandidat@example.com",
    "displayName": "Kandidat Satu",
    "position": "Staf",
    "company": "Universitas X",
    "examStatus": "-",
    "hasReviewed": false,
    "emailSentAt": null,
    "createdAt": 1765000000000
  }
}
```

Galat: `404 NOT_FOUND` bila dokumen profil belum ada.

## 5. Kandidat

Seluruh endpoint pada bagian ini memakai `requireRole("admin")` (`server/src/routes/candidateRoutes.js:60`).

### `GET /candidates`

Daftar pengguna, urut `createdAt` menurun.

| Query | Aturan |
| --- | --- |
| `search` | opsional, pencocokan pada `displayName` dan `email` |

Response `200` berisi array objek pengguna dengan field `id`.

### `GET /candidates/:uid`

Satu pengguna. Galat `404 NOT_FOUND` bila tidak ada.

### `POST /candidates`

Membuat akun Firebase Auth, dokumen `users`, dan kredensial awal di `user_credentials`.

| Field | Aturan |
| --- | --- |
| `name` | wajib, 1–100 karakter |
| `email` | wajib, format email |
| `password` | wajib, 6–128 karakter |
| `role` | `admin` atau `user`, default `user` |
| `position` | opsional, maks 100 |
| `company` | opsional, maks 100 |
| `sendInvite` | opsional, boolean |

Request:

```json
{
  "name": "Kandidat Satu",
  "email": "kandidat@example.com",
  "password": "PasswordAwal123!",
  "role": "user",
  "position": "Staf",
  "company": "Universitas X",
  "sendInvite": false
}
```

Response `201` tanpa `sendInvite`:

```json
{
  "success": true,
  "data": {
    "id": "<uid>",
    "email": "kandidat@example.com",
    "displayName": "Kandidat Satu",
    "role": "user",
    "position": "Staf",
    "company": "Universitas X",
    "examStatus": "-",
    "hasReviewed": false,
    "emailSentAt": null,
    "createdAt": 1765000000000,
    "createdBy": "<admin-uid>"
  }
}
```

Response `201` dengan `sendInvite: true`:

```json
{
  "success": true,
  "data": {
    "candidate": { "id": "<uid>", "email": "kandidat@example.com" },
    "invite": {
      "sent": 1,
      "failed": 0,
      "results": [{ "uid": "<uid>", "success": true, "emailSentAt": "12/12/2026, 19.10" }]
    }
  }
}
```

Galat: `409 EMAIL_EXISTS`, `400 VALIDATION_ERROR`.

### `PATCH /candidates/:uid`

Mengubah sebagian field. Minimal satu field harus dikirim.

| Field | Aturan |
| --- | --- |
| `name` | opsional, 1–100 |
| `email` | opsional, format email; ikut mengubah email Firebase Auth |
| `role` | opsional, `admin` atau `user` |
| `position` | opsional, maks 100 |
| `company` | opsional, maks 100 |

Response `200` berisi dokumen pengguna setelah perubahan. Galat: `404 NOT_FOUND`, `409 EMAIL_EXISTS`.

### `DELETE /candidates/:uid`

Menghapus dokumen `users`, seluruh `user_results`, `user_credentials`, dan akun Firebase Auth (`server/src/services/candidateService.js:132-147`).

Response `200`:

```json
{ "success": true, "data": { "uid": "<uid>", "deleted": true } }
```

Galat: `400 VALIDATION_ERROR` bila `uid` sama dengan akun pemanggil.

### `POST /candidates/:uid/reset`

Menghapus seluruh hasil pengguna dan mengembalikan status ujian ke awal. `emailSentAt` dipertahankan.

Response `200`:

```json
{ "success": true, "data": { "uid": "<uid>", "reset": true } }
```

### `PATCH /candidates/:uid/review`

Menandai status review pada dokumen pengguna.

Request:

```json
{ "reviewed": true }
```

Response `200`:

```json
{ "success": true, "data": { "uid": "<uid>", "reviewed": true } }
```

### `POST /candidates/check-duplicates`

Memeriksa email yang sudah terdaftar. Pemeriksaan dibagi per 30 email per query (`server/src/services/candidateService.js:193-201`).

Request:

```json
{ "emails": ["a@example.com", "b@example.com"] }
```

Response `200`:

```json
{ "success": true, "data": { "existing": ["a@example.com"] } }
```

Batas: maksimal 1000 email.

### `POST /candidates/invite`

Mengirim email undangan berisi kredensial awal, lalu menghapus kredensial bila berhasil.

Request:

```json
{ "userIds": ["<uid-1>", "<uid-2>"] }
```

Response `200`:

```json
{
  "success": true,
  "data": {
    "sent": 1,
    "failed": 1,
    "results": [
      { "uid": "<uid-1>", "success": true, "emailSentAt": "12/12/2026, 19.10" },
      { "uid": "<uid-2>", "success": false, "error": "Kredensial sudah tidak tersedia. Gunakan reset password." }
    ]
  }
}
```

Batas: 1–100 pengguna per permintaan. Galat `500 INTERNAL_ERROR` bila `EMAILJS_*` belum diisi (`server/src/services/emailService.js:11-18`).

## 6. Sesi ujian

### `POST /exam-sessions`

Membuat atau melanjutkan sesi. Deadline ditetapkan server (`server/src/services/examService.js:97-100`).

Body tidak wajib.

Response `201` saat sesi baru:

```json
{
  "success": true,
  "data": {
    "sessionId": "<sessionId>",
    "startedAt": "2026-12-12T12:00:00.000Z",
    "deadline": "2026-12-12T12:15:00.000Z",
    "questionVersion": "rules-180-90",
    "scoringVersion": "rules-180-90",
    "totalQuestions": 90,
    "resumed": false
  }
}
```

Response `200` saat melanjutkan sesi aktif, dengan `resumed: true`.

Galat: `409 EXAM_ALREADY_COMPLETED`.

### `GET /exam-sessions/:id`

Status sesi. Hanya pemilik atau admin (`server/src/services/examService.js:134-145`).

Response `200`:

```json
{
  "success": true,
  "data": {
    "sessionId": "<sessionId>",
    "uid": "<uid>",
    "status": "in_progress",
    "startedAt": "2026-12-12T12:00:00.000Z",
    "deadline": "2026-12-12T12:15:00.000Z",
    "submittedAt": null,
    "answeredCount": 12,
    "totalQuestions": 90,
    "remainingSeconds": 780
  }
}
```

### `PUT /exam-sessions/:id/answers/:number`

Menyimpan satu jawaban. `number` 1–90, `choice` `A` atau `B`.

Request:

```json
{ "choice": "A" }
```

Response `200`:

```json
{
  "success": true,
  "data": { "number": 12, "choice": "A", "answeredCount": 13, "remainingSeconds": 760 }
}
```

Galat: `409 SESSION_CLOSED`, `409 SESSION_EXPIRED`, `400 VALIDATION_ERROR`.

### `POST /exam-sessions/:id/submit`

Menutup sesi, menghitung skor di server, menyimpan hasil.

| Field | Aturan |
| --- | --- |
| `force` | opsional, boolean; menerima jawaban tidak lengkap |
| `answers` | opsional, objek `{ "<nomor>": "A" \| "B" }` |

Jawaban dari klien digabung dengan jawaban tersimpan, lalu dihitung ulang (`server/src/services/examService.js:212-230`).

Response `200`:

```json
{
  "success": true,
  "data": {
    "resultId": "<uid>_1765000000000",
    "submittedAt": "2026-12-12T12:14:30.000Z",
    "durationSeconds": 870,
    "status": "completed",
    "scoringVersion": "rules-180-90",
    "answeredCount": 90,
    "totalQuestions": 90,
    "report": [
      {
        "trait": "N",
        "score": 1,
        "category": "WORK DIRECTION",
        "description": "Kebutuhan menyelesaikan tugas",
        "label": "LOW ANALYSIS",
        "interpretation": "..."
      }
    ],
    "topTraits": [
      { "trait": "G", "score": 8, "category": "WORK DIRECTION" }
    ]
  }
}
```

Galat: `422 INCOMPLETE_ANSWERS`, `409 ALREADY_SUBMITTED`.

### `GET /config/questions`

Soal versi aktif. Admin bebas mengakses; kandidat wajib punya sesi `in_progress` (`server/src/routes/examRoutes.js:100-124`).

Response `200`:

```json
{
  "success": true,
  "data": {
    "version": "rules-180-90",
    "totalQuestions": 90,
    "questions": [
      { "number": 1, "A": "Saya suka bekerja dengan orang lain", "B": "Saya suka bekerja sendiri" }
    ]
  }
}
```

Galat `403 NO_ACTIVE_SESSION` untuk kandidat tanpa sesi berjalan.

## 7. Hasil

### `GET /results`

Daftar hasil, urut `submittedAt` menurun. Hanya admin (`server/src/routes/resultRoutes.js:33-41`).

| Query | Default | Aturan |
| --- | --- | --- |
| `page` | 1 | minimal 1 |
| `limit` | 20 | 1–100 |
| `search` | — | cocok pada `displayName` dan `email` |
| `status` | — | `completed` atau `uncompleted` |

Response `200`:

```json
{
  "success": true,
  "data": [
    {
      "resultId": "<uid>_1765000000000",
      "uid": "<uid>",
      "displayName": "Kandidat Satu",
      "email": "kandidat@example.com",
      "duration": "14:30",
      "submittedAt": "2026-12-12T12:14:30.000Z",
      "topTraits": [],
      "status": "completed",
      "scoringVersion": "rules-180-90",
      "hasReviewed": false
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 1 }
}
```

Paginasi dilakukan di memori setelah seluruh dokumen dibaca (`server/src/services/resultService.js:33-55`).

### `GET /results/:resultId`

Satu hasil lengkap. Pemilik atau admin.

Response `200` berisi `answers`, `report`, `topTraits`, `status`, `scoringVersion`.

Galat: `404 NOT_FOUND`, `403 FORBIDDEN`.

### `POST /results/compare`

Membandingkan 2–5 hasil. Hanya admin.

Request:

```json
{ "resultIds": ["<id-1>", "<id-2>"], "traits": ["G", "L"] }
```

`traits` opsional; bila kosong, semua dimensi dibandingkan.

Response `200`:

```json
{
  "success": true,
  "data": {
    "candidates": [
      { "resultId": "<id-1>", "displayName": "A", "submittedAt": "2026-12-12T12:14:30.000Z", "scores": { "G": 8, "L": 8 } },
      { "resultId": "<id-2>", "displayName": "B", "submittedAt": "2026-12-12T12:20:00.000Z", "scores": { "G": 5, "L": 6 } }
    ],
    "differences": { "G": 3, "L": 2 }
  }
}
```

Galat: `400 VALIDATION_ERROR` bila jumlah `resultIds` di luar 2–5, `404 NOT_FOUND` bila ada id tidak ditemukan.

### `PATCH /results/:resultId/review`

Menandai review hasil. Hanya admin. Status disimpan pada dokumen `users` pemilik hasil, bukan pada hasil.

Request:

```json
{ "reviewed": true, "note": "Sesuai kebutuhan posisi" }
```

Response `200`:

```json
{ "success": true, "data": { "resultId": "<id>", "reviewed": true, "reviewedBy": "<admin-uid>" } }
```

## 8. Audit

### `GET /audit-logs`

Daftar log audit. Hanya admin.

| Query | Default | Aturan |
| --- | --- | --- |
| `page` | 1 | minimal 1 |
| `limit` | 20 | 1–100 |
| `actorUid` | — | filter pelaku |
| `action` | — | filter nama aksi |

Response `200` memakai bentuk berhalaman dengan `meta`.

## 9. Ringkasan jumlah endpoint

| Kelompok | Jumlah |
| --- | --- |
| Kesehatan | 1 |
| Autentikasi | 2 |
| Kandidat | 9 |
| Sesi ujian | 4 |
| Konfigurasi | 1 |
| Hasil | 4 |
| Audit | 1 |
| **Total** | **22** |
