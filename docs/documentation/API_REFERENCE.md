# API_REFERENCE.md — Referensi API

## 1. Tujuan

Referensi lengkap 22 endpoint API yang sudah diimplementasikan: tujuan, peran, bentuk request, bentuk response, dan kode galat.

## 2. Ruang lingkup

Mencakup seluruh endpoint pada `server/src/routes/`. Tidak mencakup endpoint pihak ketiga (Identity Toolkit, EmailJS) yang tidak lagi dipanggil klien.

## 3. Informasi umum

| Aspek | Nilai |
| --- | --- |
| Base URL lokal | `http://localhost:3000/api/v1` |
| Format | JSON, UTF-8 |
| Autentikasi | `Authorization: Bearer <Firebase ID token>` |
| Peran | `user` dan `admin`, dibaca dari `users.role` |
| Request ID | Header `X-Request-Id`, dibuat otomatis bila tidak dikirim |
| Batas body | 1 MB |
| CORS | `http://localhost:5173`, `http://localhost:4173` |

### 3.1 Bentuk response sukses

```json
{
  "success": true,
  "data": {}
}
```

Dengan paginasi:

```json
{
  "success": true,
  "data": [],
  "meta": { "page": 1, "limit": 20, "total": 42 }
}
```

### 3.2 Bentuk response galat

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Data permintaan tidak valid.",
    "details": [{ "field": "email", "message": "Format email tidak valid." }],
    "requestId": "0f2c..."
  }
}
```

### 3.3 Kode status

| Status | Arti |
| --- | --- |
| 200 | Berhasil |
| 201 | Sumber daya dibuat |
| 400 | Request tidak valid |
| 401 | Token tidak ada atau tidak valid |
| 403 | Peran tidak diizinkan |
| 404 | Sumber daya tidak ditemukan |
| 409 | Konflik status |
| 422 | Validasi domain gagal |
| 500 | Galat server |

## 4. Endpoint

### 4.1 Kesehatan

#### GET `/health`

Tanpa autentikasi.

```json
{ "success": true, "data": { "status": "ok" } }
```

### 4.2 Autentikasi dan profil

#### POST `/auth/sync-profile`

Membuat dokumen `users/{uid}` bila belum ada. Idempoten.

Peran: `user`, `admin`.

Request:

```json
{ "name": "Nama Pengguna" }
```

Response `201` bila dibuat, `200` bila sudah ada:

```json
{ "success": true, "data": { "uid": "<uid>", "created": true, "role": "user" } }
```

#### GET `/auth/me`

Response:

```json
{
  "success": true,
  "data": {
    "uid": "<uid>",
    "role": "user",
    "email": "kandidat@example.com",
    "displayName": "Kandidat Contoh",
    "examStatus": "-",
    "createdAt": 1765000000000
  }
}
```

Galat: `404 NOT_FOUND` bila profil belum dibuat.

### 4.3 Kandidat

Seluruh endpoint pada grup ini memerlukan peran `admin`.

#### GET `/candidates`

Query: `search` opsional.

Response: array objek pengguna tanpa field `password`.

#### GET `/candidates/:uid`

Response `200`:

```json
{
  "success": true,
  "data": {
    "id": "<uid>",
    "email": "kandidat@example.com",
    "displayName": "Kandidat Contoh",
    "role": "user",
    "position": "Staf Administrasi",
    "company": "Universitas Contoh",
    "examStatus": "-",
    "examStartTime": null,
    "examEndTime": null,
    "hasReviewed": false,
    "emailSentAt": null,
    "createdAt": 1765000000000,
    "createdBy": "<adminUid>"
  }
}
```

Galat: `404 NOT_FOUND`.

#### POST `/candidates`

Membuat akun Firebase Auth, dokumen `users`, dan kredensial awal.

Request:

```json
{
  "name": "Kandidat Contoh",
  "email": "kandidat@example.com",
  "password": "rahasia123",
  "role": "user",
  "position": "Staf Administrasi",
  "company": "Universitas Contoh",
  "sendInvite": false
}
```

Response `201`: objek pengguna. Bila `sendInvite` bernilai `true`, response berisi `{ candidate, invite }`.

| Status | Kode | Kondisi |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Skema tidak valid, password kurang dari 6 karakter |
| 409 | `EMAIL_EXISTS` | Email sudah terdaftar di Firebase Auth |

#### PATCH `/candidates/:uid`

Request (minimal satu field):

```json
{ "name": "Nama Baru", "email": "baru@example.com", "role": "user", "position": "Analis", "company": "UPJ" }
```

Efek samping: bila `email` berubah, email akun Firebase Auth ikut diperbarui.

Galat: `404 NOT_FOUND`, `409 EMAIL_EXISTS`.

#### DELETE `/candidates/:uid`

Menghapus dokumen `users`, seluruh `user_results`, kredensial, dan akun Firebase Auth.

Response:

```json
{ "success": true, "data": { "uid": "<uid>", "deleted": true } }
```

Galat: `400 VALIDATION_ERROR` bila mencoba menghapus akun sendiri.

#### POST `/candidates/:uid/reset`

Menghapus seluruh hasil dan mereset status ujian.

Response:

```json
{ "success": true, "data": { "uid": "<uid>", "reset": true } }
```

#### PATCH `/candidates/:uid/review`

Request:

```json
{ "reviewed": true }
```

Response:

```json
{ "success": true, "data": { "uid": "<uid>", "reviewed": true } }
```

#### POST `/candidates/check-duplicates`

Request:

```json
{ "emails": ["a@example.com", "b@example.com"] }
```

Response:

```json
{ "success": true, "data": { "existing": ["a@example.com"] } }
```

Batas 1000 email per permintaan; query Firestore dibagi per 30 email.

#### POST `/candidates/invite`

Mengirim email undangan berisi kredensial awal. Kredensial dihapus setelah email berhasil.

Request:

```json
{ "userIds": ["<uid>"] }
```

Response:

```json
{
  "success": true,
  "data": {
    "sent": 1,
    "failed": 0,
    "results": [{ "uid": "<uid>", "success": true, "emailSentAt": "12/12/2026, 19.10" }]
  }
}
```

Galat: `500 INTERNAL_ERROR` bila `EMAILJS_*` belum diatur.

### 4.4 Ujian

#### POST `/exam-sessions`

Membuat sesi baru atau melanjutkan sesi yang masih berjalan.

Peran: `user`, `admin`.

Request: `{}`.

Response `201` (baru) atau `200` (dilanjutkan):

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

Galat: `404 NOT_FOUND`, `409 EXAM_ALREADY_COMPLETED`.

#### GET `/exam-sessions/:id`

Peran: pemilik sesi atau `admin`.

Response:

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
    "remainingSeconds": 640
  }
}
```

Galat: `403 FORBIDDEN`, `404 NOT_FOUND`.

#### PUT `/exam-sessions/:id/answers/:number`

Menyimpan satu jawaban di server. `number` 1–90.

Request:

```json
{ "choice": "A" }
```

Response:

```json
{
  "success": true,
  "data": { "number": 1, "choice": "A", "answeredCount": 13, "remainingSeconds": 620 }
}
```

Galat: `400 VALIDATION_ERROR`, `403 FORBIDDEN`, `409 SESSION_CLOSED`, `409 SESSION_EXPIRED`.

#### POST `/exam-sessions/:id/submit`

Menutup sesi, menghitung skor, menyimpan hasil.

Request:

```json
{ "force": false, "answers": { "1": "A", "2": "B" } }
```

`answers` opsional. Bila dikirim, jawaban digabung dengan jawaban yang sudah tersimpan di sesi. Klien memakai jalur ini karena jawaban selama ujian disimpan di `localStorage`.

Response:

```json
{
  "success": true,
  "data": {
    "resultId": "<uid>_1765000000000",
    "submittedAt": "2026-12-12T12:14:22.000Z",
    "durationSeconds": 862,
    "status": "completed",
    "scoringVersion": "rules-180-90",
    "answeredCount": 90,
    "totalQuestions": 90,
    "report": [
      {
        "trait": "A",
        "score": 4,
        "category": "WORK DIRECTION",
        "description": "Kebutuhan Berpretasi",
        "label": "LOW ANALYSIS",
        "interpretation": "ketidakpastian tujuan, kepuasan dalam suatu pekerjaan, tidak ada usaha lebih"
      }
    ],
    "topTraits": []
  }
}
```

Galat: `409 ALREADY_SUBMITTED`, `422 INCOMPLETE_ANSWERS` (kecuali `force: true`).

#### GET `/config/questions`

Peran: `admin`, atau `user` yang memiliki sesi `in_progress`.

Response:

```json
{
  "success": true,
  "data": {
    "version": "rules-180-90",
    "totalQuestions": 90,
    "questions": [{ "number": 1, "A": "Saya adalah pekerja keras", "B": "Saya tidak mudah murung" }]
  }
}
```

Galat: `403 NO_ACTIVE_SESSION`.

### 4.5 Hasil

#### GET `/results`

Peran: `admin`.

Query: `page` (default 1), `limit` (default 20, maksimum 100), `search`, `status` (`completed` atau `uncompleted`).

Response:

```json
{
  "success": true,
  "data": [
    {
      "resultId": "<uid>_1765000000000",
      "uid": "<uid>",
      "displayName": "Kandidat Contoh",
      "email": "kandidat@example.com",
      "duration": "14:22",
      "submittedAt": "2026-12-12T12:14:22.000Z",
      "topTraits": [],
      "status": "completed",
      "scoringVersion": "rules-180-90",
      "hasReviewed": false
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 1 }
}
```

#### GET `/results/:resultId`

Peran: `admin` atau pemilik hasil. Response memuat `answers`, `report`, dan `topTraits`.

Galat: `403 FORBIDDEN`, `404 NOT_FOUND`.

#### POST `/results/compare`

Peran: `admin`. Membandingkan dua sampai lima hasil.

Request:

```json
{
  "resultIds": ["<uid1>_<ts>", "<uid2>_<ts>"],
  "traits": ["A", "G", "L"]
}
```

Response:

```json
{
  "success": true,
  "data": {
    "candidates": [
      { "resultId": "<uid1>_<ts>", "displayName": "Kandidat 1", "submittedAt": "...", "scores": { "A": 4, "G": 8, "L": 8 } },
      { "resultId": "<uid2>_<ts>", "displayName": "Kandidat 2", "submittedAt": "...", "scores": { "A": 5, "G": 7, "L": 6 } }
    ],
    "differences": { "A": 1, "G": 1, "L": 2 }
  }
}
```

`differences` adalah selisih nilai maksimum dan minimum per dimensi.

Galat: `400 VALIDATION_ERROR`, `404 NOT_FOUND`.

#### PATCH `/results/:resultId/review`

Peran: `admin`.

Request:

```json
{ "reviewed": true, "note": "Sesuai kebutuhan posisi" }
```

Response:

```json
{ "success": true, "data": { "resultId": "<id>", "reviewed": true, "reviewedBy": "<adminUid>" } }
```

Catatan: status review disimpan pada `users/{uid}.hasReviewed`, bukan pada dokumen hasil.

### 4.6 Audit

#### GET `/audit-logs`

Peran: `admin`.

Query: `page`, `limit`, `actorUid`, `action`.

Response:

```json
{
  "success": true,
  "data": [
    {
      "id": "<logId>",
      "actorUid": "<adminUid>",
      "action": "CANDIDATE_CREATED",
      "targetUid": "<uid>",
      "metadata": { "email": "kandidat@example.com", "role": "user" },
      "requestId": "...",
      "timestamp": "<Timestamp>"
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 1 }
}
```

## 5. Daftar aksi audit

| Aksi | Pemicu |
| --- | --- |
| `CANDIDATE_CREATED` | `POST /candidates` |
| `CANDIDATE_UPDATED` | `PATCH /candidates/:uid` |
| `CANDIDATE_DELETED` | `DELETE /candidates/:uid` |
| `CANDIDATE_PROGRESS_RESET` | `POST /candidates/:uid/reset` |
| `INVITE_SENT` | `POST /candidates/invite` |
| `EXAM_STARTED` | `POST /exam-sessions` (baru) |
| `EXAM_RESUMED` | `POST /exam-sessions` (lanjutan) |
| `EXAM_SUBMITTED` | `POST /exam-sessions/:id/submit` |
| `RESULT_REVIEWED` | `PATCH /candidates/:uid/review` atau `PATCH /results/:id/review` |

## 6. Matriks izin

| Endpoint | user | admin |
| --- | --- | --- |
| `GET /health` | tanpa token | tanpa token |
| `POST /auth/sync-profile` | ya | ya |
| `GET /auth/me` | ya | ya |
| `/candidates/*` | tidak | ya |
| `POST /exam-sessions` | ya | ya |
| `GET /exam-sessions/:id` | pemilik | ya |
| `PUT /exam-sessions/:id/answers/:n` | pemilik | ya |
| `POST /exam-sessions/:id/submit` | pemilik | ya |
| `GET /config/questions` | sesi aktif | ya |
| `GET /results` | tidak | ya |
| `POST /results/compare` | tidak | ya |
| `GET /results/:id` | pemilik | ya |
| `PATCH /results/:id/review` | tidak | ya |
| `GET /audit-logs` | tidak | ya |

## 7. Keterbatasan

1. Belum ada pembatasan laju permintaan.
2. Belum ada idempotency key pada submit; pengulangan ditolak melalui status sesi.
3. Paginasi `GET /results` dan `GET /audit-logs` memuat seluruh dokumen lalu memotong di memori.
4. Belum ada endpoint ekspor laporan; PDF tetap dibuat di klien.
5. Belum ada endpoint untuk mengubah peran menjadi admin pertama.
