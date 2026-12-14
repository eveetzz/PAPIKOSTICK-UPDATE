# AUTH_AND_RULES.md — Autentikasi, Otorisasi, dan Aturan Firestore

## 1. Tujuan

Menjelaskan cara API memastikan identitas pemanggil, cara peran diperiksa, cara kepemilikan data dijaga, dan apa yang diizinkan `firestore.rules`. Seluruh pernyataan mengacu pada kode yang berjalan.

## 2. Rantai autentikasi

Klien memakai Firebase Authentication untuk login. Setelah login, setiap request API membawa Firebase ID token.

```mermaid
flowchart TD
    A[Request masuk] --> B{Header Authorization ada?}
    B -->|tidak| X1[401 UNAUTHENTICATED]
    B -->|ya| C{Skema Bearer dan token tidak kosong?}
    C -->|tidak| X1
    C -->|ya| D[verifyIdToken]
    D -->|gagal| X2[401 UNAUTHENTICATED]
    D -->|berhasil| E[Baca users/uid]
    E --> F{role == admin?}
    F -->|ya| G[req.auth.role = admin]
    F -->|tidak| H[req.auth.role = user]
    G --> I[Lanjut ke router]
    H --> I
```

Rujukan kode: `server/src/middleware/auth.js:8-38`.

| Langkah | Detail |
| --- | --- |
| Ambil header | `req.get("Authorization")`, dipisah pada spasi pertama |
| Tolak skema lain | Selain `Bearer` → `401 UNAUTHENTICATED` |
| Verifikasi token | `getAuth().verifyIdToken(token)` |
| Muat profil | `getDb().collection("users").doc(uid).get()` |
| Bentuk `req.auth` | `{ uid, email, role, profile }` |
| Peran default | `user` bila dokumen tidak ada atau `role` bukan `admin` |

`profile` berisi seluruh isi dokumen `users`, termasuk field lama seperti `password` bila masih ada. Field itu dibuang saat response, bukan saat penyimpanan ke `req.auth`.

## 3. Otorisasi

| Mekanisme | Lokasi | Perilaku |
| --- | --- | --- |
| `requireRole("admin")` | `server/src/middleware/auth.js:44-54` | Menolak peran lain dengan `403 FORBIDDEN` |
| Kepemilikan sesi | `server/src/services/examService.js:134-145` | Admin atau pemilik `exam_sessions.uid` |
| Kepemilikan hasil | `server/src/services/resultService.js:57-64` | Admin atau pemilik `user_results.uid` |
| Larangan hapus diri | `server/src/routes/candidateRoutes.js:126-128` | `400 VALIDATION_ERROR` |
| Akses soal | `server/src/routes/examRoutes.js:103-121` | Kandidat wajib punya sesi `in_progress` |
| CORS | `server/src/app.js:18-29` | Origin di luar daftar → `403 FORBIDDEN` |

### 3.1 Matriks peran

| Endpoint | `user` | `admin` |
| --- | --- | --- |
| `GET /health` | ya | ya |
| `POST /auth/sync-profile` | ya | ya |
| `GET /auth/me` | ya | ya |
| `GET /candidates*` | tidak | ya |
| `POST /candidates*` | tidak | ya |
| `PATCH /candidates/:uid*` | tidak | ya |
| `DELETE /candidates/:uid` | tidak | ya |
| `POST /exam-sessions` | ya | ya |
| `GET /exam-sessions/:id` | pemilik | ya |
| `PUT /exam-sessions/:id/answers/:number` | pemilik | ya |
| `POST /exam-sessions/:id/submit` | pemilik | ya |
| `GET /config/questions` | wajib punya sesi aktif | ya |
| `GET /results` | tidak | ya |
| `GET /results/:resultId` | pemilik | ya |
| `POST /results/compare` | tidak | ya |
| `PATCH /results/:resultId/review` | tidak | ya |
| `GET /audit-logs` | tidak | ya |

Pemeriksaan kepemilikan dilakukan di dalam layanan, bukan di router, sehingga berlaku sama untuk semua jalur.

## 4. Aturan Firestore

Berkas `firestore.rules` memakai prinsip **baca terbatas, tulis tertutup**.

| Pola | Baca | Tulis |
| --- | --- | --- |
| `/users/{uid}` | Pemilik atau admin | `false` |
| `/user_results/{resultId}` | Pemilik atau admin | `false` |
| `/exam_sessions/{sessionId}` | Admin | `false` |
| `/user_credentials/{uid}` | `false` | `false` |
| `/audit_logs/{logId}` | Admin | `false` |
| `/questions/{docId}` | `false` | `false` |
| `/scoring_rules/{docId}` | `false` | `false` |
| `/traitDefinitions/{docId}` | `false` | `false` |
| `/app_config/{docId}` | `false` | `false` |
| Lainnya | `false` | `false` |

Fungsi bantu (`firestore.rules:11-21`):

```text
isSignedIn()  -> request.auth != null
profile()     -> get(/databases/$(database)/documents/users/$(request.auth.uid)).data
isAdmin()     -> isSignedIn() && profile().role == 'admin'
```

Catatan penting:

1. `profile()` melakukan `get()` pada `users`. Setiap aturan yang memanggil `isAdmin()` menambah satu pembacaan dokumen per evaluasi.
2. Server memakai Admin SDK, sehingga tidak tunduk pada aturan ini. Seluruh penulisan tetap berhasil dari server.
3. Berkas aturan ada di repository, tetapi belum tentu sudah diterapkan ke proyek Firebase. Penerapan memerlukan `firebase deploy --only firestore:rules`.

## 5. Siklus kredensial awal

Password kandidat tidak disimpan di dokumen `users`. Alurnya:

```mermaid
sequenceDiagram
    participant Admin
    participant API
    participant FS as Firestore
    participant EJS as EmailJS
    participant K as Kandidat

    Admin->>API: POST /candidates (password)
    API->>FS: users/{uid} tanpa password
    API->>FS: user_credentials/{uid} berisi password
    Admin->>API: POST /candidates/invite
    API->>FS: baca user_credentials/{uid}
    API->>EJS: kirim email berisi password
    EJS-->>API: berhasil
    API->>FS: hapus user_credentials/{uid}
    API->>FS: users.emailSentAt = tanggal
    K->>K: menerima password awal melalui email
```

| Tahap | Lokasi data | Pembaca |
| --- | --- | --- |
| Setelah kandidat dibuat | `user_credentials/{uid}` | Hanya server |
| Saat undangan dikirim | Dibaca `emailService` | Hanya server |
| Setelah email berhasil | Dokumen dihapus | Tidak ada |
| Bila email gagal | Dokumen tetap ada | Hanya server |

Bila kredensial sudah tidak ada, `POST /candidates/invite` mengembalikan entri gagal dengan pesan `Kredensial sudah tidak tersedia. Gunakan reset password.` (`server/src/services/emailService.js:45-52`).

## 6. Validasi masukan

Seluruh endpoint memakai skema Zod melalui `server/src/middleware/validate.js:7-26`.

| Contoh aturan | Lokasi |
| --- | --- |
| `name` 1–100 karakter | `candidateRoutes.js:27` |
| `email` format email | `candidateRoutes.js:28` |
| `password` 6–128 karakter | `candidateRoutes.js:29` |
| `role` hanya `admin` atau `user` | `candidateRoutes.js:30` |
| Minimal satu field pada `PATCH` | `candidateRoutes.js:44-46` |
| `choice` hanya `A` atau `B` | `examRoutes.js:24-26` |
| Nomor soal 1–90 | `examRoutes.js:19-22` |
| `resultIds` 2–5 elemen | `resultRoutes.js:23-26` |
| Maksimal 1000 email | `candidateRoutes.js:52-54` |
| `userIds` 1–100 elemen | `candidateRoutes.js:56-58` |

Kegagalan validasi menghasilkan `400 VALIDATION_ERROR` dengan `details` per field. Nilai yang lolos validasi ditulis kembali ke `req.body`, `req.query`, atau `req.params`, sehingga konversi tipe dari Zod ikut dipakai.

## 7. CORS dan batas body

| Aspek | Nilai | Sumber |
| --- | --- | --- |
| Origin diizinkan | `CORS_ORIGIN` | `server/src/config/env.js:11-14` |
| Default | `http://localhost:5173,http://localhost:4173` | sama |
| Kredensial | Tidak diaktifkan | `server/src/app.js:27` |
| Batas body JSON | 1 MB | `server/src/app.js:30` |

Origin tanpa header `Origin` (misalnya `curl` atau uji otomatis) selalu lolos.

## 8. Log audit

`writeAuditLog` menulis ke `audit_logs` dan tidak pernah menggagalkan operasi utama (`server/src/services/auditService.js:7-26`).

| Aksi | Pemicu | Lokasi |
| --- | --- | --- |
| `CANDIDATE_CREATED` | `POST /candidates` | `candidateRoutes.js:90-96` |
| `CANDIDATE_UPDATED` | `PATCH /candidates/:uid` | `candidateRoutes.js:112-118` |
| `CANDIDATE_DELETED` | `DELETE /candidates/:uid` | `candidateRoutes.js:130-135` |
| `CANDIDATE_PROGRESS_RESET` | `POST /candidates/:uid/reset` | `candidateRoutes.js:144-149` |
| `RESULT_REVIEWED` | `PATCH /candidates/:uid/review` dan `PATCH /results/:resultId/review` | `candidateRoutes.js:159-165`, `resultRoutes.js:66-76` |
| `INVITE_SENT` | `POST /candidates/invite` | `candidateRoutes.js:184-189` |
| `EXAM_STARTED` | `POST /exam-sessions` tanpa sesi aktif | `examRoutes.js:37-43` |
| `EXAM_RESUMED` | `POST /exam-sessions` dengan sesi aktif | sama |
| `EXAM_SUBMITTED` | `POST /exam-sessions/:id/submit` | `examRoutes.js:80-90` |

Field yang dicatat: `actorUid`, `action`, `targetUid`, `metadata`, `requestId`, `timestamp`.

## 9. Batas yang masih terbuka

| Hal | Status |
| --- | --- |
| Pembatasan laju permintaan | Belum ada |
| Rotasi kunci EmailJS | Belum ada |
| Pembersihan dokumen lama yang masih berisi `password` | Manual |
| Penerapan `firestore.rules` ke proyek Firebase | Perlu `firebase deploy` |
| Pemantauan percobaan akses gagal | Belum ada |
