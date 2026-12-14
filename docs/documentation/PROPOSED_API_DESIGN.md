# PROPOSED_API_DESIGN.md — Rancangan Backend API Usulan

> **Catatan revisi (Desember 2026).** Dokumen ini adalah hasil audit awal dan
> menggambarkan kondisi **EXISTING**, sebelum lapisan API Express ditambahkan.
> Kondisi setelah implementasi dijelaskan di dokumen terpisah.
> Rancangan pada dokumen ini sudah diimplementasikan. Kontrak final ada di
> `API_REFERENCE.md`.

## 1. Tujuan dokumentasi

Menyusun rancangan target backend API yang sesuai dengan kebutuhan aplikasi dan judul skripsi. Seluruh isi dokumen ini berstatus **PROPOSED / BELUM DIIMPLEMENTASIKAN**.

## 2. Ruang lingkup

Mencakup arsitektur API, pembagian modul, alur request dan response, autentikasi dan otorisasi, pengelolaan kandidat, pengelolaan tes, pemrosesan jawaban, mesin skoring PAPI, interpretasi, pengelolaan hasil, komparasi kandidat, integrasi basis data, penanganan galat, serta logging dan keamanan.

Rancangan ini tidak mengubah kode aplikasi dan tidak boleh dianggap sebagai fitur yang sudah berjalan.

## 3. Hasil audit yang menjadi dasar

| Temuan existing | Konsekuensi rancangan | Bukti |
| --- | --- | --- |
| Tidak ada API backend | Seluruh endpoint di dokumen ini baru | `API_DOCUMENTATION.md` |
| Skor dihitung klien | Skoring harus dipindahkan ke server | `src/utils/calculateScore.js` |
| Deadline ditentukan klien | Sesi ujian harus dikelola server | `src/pages/Index.jsx:56-60` |
| Password plaintext | Endpoint kandidat tidak boleh menyimpan password | `src/services/manageUser.js:76` |
| Hapus user tidak menghapus Auth | Endpoint hapus harus memakai Admin SDK | `src/services/manageUser.js:106-113` |
| Role dari Firestore | Otorisasi server harus membaca role tepercaya | `AuthGuard.jsx:25` |
| Konfigurasi soal JSON lokal | Konfigurasi perlu disimpan ber-versi di basis data | `shared/scoring/data/*.json` |
| Tidak ada log audit | Perlu modul audit | Tidak ditemukan |

## 4. Penjelasan teknis

### 4.1 Prinsip rancangan

1. **Satu jalur tulis.** Semua operasi tulis ke data sensitif melewati API.
2. **Token sebagai identitas.** Setiap request membawa Firebase ID token pada header `Authorization`.
3. **Peran diverifikasi server.** Peran dibaca dari custom claim atau dokumen pengguna yang dikelola server.
4. **Klien tidak menghitung skor.** Klien hanya mengirim jawaban dan menerima hasil.
5. **Konfigurasi ber-versi.** Soal dan aturan skoring disimpan dengan `version`, sehingga hasil lama tetap dapat direproduksi.
6. **Tolak secara default.** Firestore hanya dapat diakses server; klien tidak menulis langsung.
7. **Idempoten.** Endpoint submit dapat menerima `Idempotency-Key` untuk mencegah duplikasi.

### 4.2 Arsitektur API usulan — PROPOSED

```mermaid
flowchart TB
    subgraph Client["Klien React"]
        UI[UI]
        APIC[API Client<br/>fetch + ID token]
    end
    subgraph API["Lapisan API"]
        GW[Router dan validasi]
        AUTH[Auth middleware]
        RBAC[RBAC middleware]
        CAND[Candidate Module]
        TEST[Test Module]
        SCORE[Scoring Engine]
        RESULT[Result Module]
        AUDIT[Audit Logger]
        ERR[Error Handler]
    end
    subgraph Data["Penyimpanan"]
        FS[("Firestore")]
        RULES["Security Rules<br/>deny by default"]
    end
    UI --> APIC --> GW
    GW --> AUTH --> RBAC
    RBAC --> CAND
    RBAC --> TEST
    RBAC --> RESULT
    TEST --> SCORE
    SCORE --> RESULT
    CAND --> FS
    TEST --> FS
    RESULT --> FS
    GW --> ERR
    CAND --> AUDIT
    TEST --> AUDIT
    RESULT --> AUDIT
    AUDIT --> FS
    FS --- RULES
```

### 4.3 Pembagian modul backend — PROPOSED

| Modul | Tanggung jawab | Data utama |
| --- | --- | --- |
| Auth | Verifikasi token, pemetaan peran | Firebase Auth, `users` |
| Candidate | CRUD kandidat, impor, aktivasi | `users` |
| Test | Sesi ujian, soal, jawaban | `exam_sessions`, `questions` |
| Scoring | Hitung 20 dimensi dari jawaban | `scoring_rules`, `traits` |
| Result | Simpan, baca, bandingkan hasil | `user_results` |
| Audit | Catat operasi sensitif | `audit_logs` |
| Notification | Kirim email aktivasi atau hasil | Antrean email |

### 4.4 Alur request dan response — PROPOSED

```mermaid
sequenceDiagram
    participant C as Klien
    participant A as API
    participant V as Validator
    participant S as Service
    participant D as Firestore
    C->>A: Request + Bearer ID token
    A->>A: Verifikasi token
    A->>A: Periksa peran
    A->>V: Validasi skema
    V-->>A: Valid atau galat 422
    A->>S: Panggil layanan
    S->>D: Baca atau tulis
    D-->>S: Hasil
    S-->>A: Data atau galat domain
    A-->>C: JSON response + status code
```

### 4.5 Autentikasi dan otorisasi — PROPOSED

| Aspek | Rancangan |
| --- | --- |
| Identitas | Firebase ID token pada `Authorization: Bearer <token>` |
| Verifikasi | `admin.auth().verifyIdToken()` di setiap request |
| Peran | Custom claim `role`, disinkronkan dengan `users.role` |
| Pembatasan | Middleware RBAC per endpoint |
| Admin pertama | Prosedur bootstrap manual melalui Admin SDK, bukan endpoint publik |
| Pencabutan | Perubahan peran menulis audit dan memaksa refresh token |

Matriks izin:

| Endpoint | user | admin |
| --- | --- | --- |
| Baca profil sendiri | Ya | Ya |
| Baca seluruh kandidat | Tidak | Ya |
| Buat kandidat | Tidak | Ya |
| Mulai ujian | Ya, milik sendiri | Tidak |
| Kirim jawaban | Ya, sesi sendiri | Tidak |
| Lihat hasil sendiri | Ya | Ya |
| Lihat seluruh hasil | Tidak | Ya |
| Bandingkan kandidat | Tidak | Ya |
| Ubah peran | Tidak | Ya |
| Hapus kandidat | Tidak | Ya |

### 4.6 Endpoint usulan — PROPOSED / BELUM DIIMPLEMENTASIKAN

#### 4.6.1 Ringkasan endpoint

| Method | Path | Tujuan | Role |
| --- | --- | --- | --- |
| POST | `/api/v1/auth/sync-profile` | Sinkronkan profil setelah login Google | user, admin |
| GET | `/api/v1/me` | Profil dan peran pengguna aktif | user, admin |
| GET | `/api/v1/candidates` | Daftar kandidat dengan paginasi | admin |
| POST | `/api/v1/candidates` | Buat kandidat | admin |
| GET | `/api/v1/candidates/{uid}` | Detail kandidat | admin, pemilik |
| PATCH | `/api/v1/candidates/{uid}` | Ubah data kandidat | admin |
| DELETE | `/api/v1/candidates/{uid}` | Nonaktifkan atau hapus kandidat | admin |
| POST | `/api/v1/candidates/import` | Impor kandidat dari XLSX | admin |
| POST | `/api/v1/candidates/{uid}/invite` | Kirim undangan tes | admin |
| POST | `/api/v1/exam-sessions` | Mulai sesi ujian | user |
| GET | `/api/v1/exam-sessions/{id}` | Status dan sisa waktu | user, admin |
| PUT | `/api/v1/exam-sessions/{id}/answers/{number}` | Simpan satu jawaban | user |
| POST | `/api/v1/exam-sessions/{id}/submit` | Kirim dan nilai ujian | user |
| GET | `/api/v1/results` | Daftar hasil dengan filter | admin |
| GET | `/api/v1/results/{resultId}` | Detail hasil | admin, pemilik |
| POST | `/api/v1/results/compare` | Bandingkan beberapa hasil | admin |
| PATCH | `/api/v1/results/{resultId}/review` | Tandai sudah direview | admin |
| GET | `/api/v1/results/{resultId}/export` | Berkas laporan | admin, pemilik |
| GET | `/api/v1/config/questions` | Soal versi aktif | user, admin |
| GET | `/api/v1/audit-logs` | Riwayat operasi | admin |

#### 4.6.2 POST `/api/v1/candidates`

Tujuan: membuat kandidat dan akun Auth tanpa menyimpan password plaintext.

Role: admin.

Request:

```json
{
  "name": "Kandidat Contoh",
  "email": "kandidat@example.com",
  "position": "Staf Administrasi",
  "company": "Universitas Contoh",
  "sendInvite": true
}
```

Response `201`:

```json
{
  "success": true,
  "data": {
    "uid": "<uid>",
    "email": "kandidat@example.com",
    "role": "user",
    "examStatus": "-",
    "createdAt": "2026-12-12T08:00:00.000Z"
  }
}
```

Validasi: `name` wajib 1–100 karakter, `email` format valid dan unik, `position` dan `company` opsional maksimum 100 karakter, `sendInvite` boolean.

Galat:

| Status | Kode | Kondisi |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Skema tidak valid |
| 401 | `UNAUTHENTICATED` | Token tidak ada atau tidak valid |
| 403 | `FORBIDDEN` | Bukan admin |
| 409 | `EMAIL_EXISTS` | Email sudah terdaftar |
| 500 | `INTERNAL_ERROR` | Kegagalan tak terduga |

#### 4.6.3 POST `/api/v1/exam-sessions`

Tujuan: membuat sesi ujian dengan deadline yang ditentukan server.

Role: user.

Request:

```json
{
  "consent": true
}
```

Response `201`:

```json
{
  "success": true,
  "data": {
    "sessionId": "<sessionId>",
    "startedAt": "2026-12-12T08:00:00.000Z",
    "deadline": "2026-12-12T08:15:00.000Z",
    "questionVersion": "2026.1",
    "totalQuestions": 90
  }
}
```

Validasi: pengguna belum memiliki sesi aktif; `consent` harus `true`; status kandidat belum selesai.

Galat: `409 EXAM_ALREADY_COMPLETED`, `409 EXAM_IN_PROGRESS`, `422 INVALID_CONFIG`.

#### 4.6.4 PUT `/api/v1/exam-sessions/{id}/answers/{number}`

Tujuan: menyimpan jawaban secara bertahap di server.

Role: user pemilik sesi.

Request:

```json
{ "choice": "A" }
```

Response `200`:

```json
{
  "success": true,
  "data": {
    "number": 1,
    "choice": "A",
    "answeredCount": 1,
    "remainingSeconds": 840
  }
}
```

Validasi: `number` 1–90, `choice` hanya `"A"` atau `"B"`, sesi masih aktif, deadline belum lewat, sesi milik pengguna.

Galat: `400 INVALID_CHOICE`, `403 NOT_SESSION_OWNER`, `409 SESSION_EXPIRED`, `404 SESSION_NOT_FOUND`.

#### 4.6.5 POST `/api/v1/exam-sessions/{id}/submit`

Tujuan: menutup sesi, menghitung skor di server, menyimpan hasil.

Role: user pemilik sesi.

Request:

```json
{ "idempotencyKey": "<uuid>" }
```

Response `200`:

```json
{
  "success": true,
  "data": {
    "resultId": "<uid>_<timestamp>",
    "submittedAt": "2026-12-12T08:14:22.000Z",
    "durationSeconds": 862,
    "scoringVersion": "2026.1",
    "report": [
      {
        "trait": "A",
        "score": 4,
        "category": "WORK DIRECTION",
        "description": "Kebutuhan Berpretasi",
        "label": "LOW",
        "interpretation": "<teks interpretasi>"
      }
    ],
    "topTraits": ["G", "L", "W"]
  }
}
```

Validasi: seluruh 90 jawaban ada atau `force` dengan alasan; sesi belum disubmit; deadline diperiksa server.

Galat: `409 ALREADY_SUBMITTED`, `422 INCOMPLETE_ANSWERS`, `409 SESSION_EXPIRED`, `500 SCORING_FAILED`.

#### 4.6.6 POST `/api/v1/results/compare`

Tujuan: membandingkan dua sampai lima hasil kandidat.

Role: admin.

Request:

```json
{
  "resultIds": ["<uid1>_<ts>", "<uid2>_<ts>"],
  "traits": ["A", "G", "L"]
}
```

Response `200`:

```json
{
  "success": true,
  "data": {
    "candidates": [
      {
        "resultId": "<uid1>_<ts>",
        "displayName": "Kandidat 1",
        "scores": { "A": 4, "G": 8, "L": 8 }
      },
      {
        "resultId": "<uid2>_<ts>",
        "displayName": "Kandidat 2",
        "scores": { "A": 5, "G": 7, "L": 6 }
      }
    ],
    "differences": { "A": 1, "G": -1, "L": -2 }
  }
}
```

Validasi: 2–5 `resultIds`, semua ada, `traits` valid.

Galat: `400 INVALID_TRAITS`, `404 RESULT_NOT_FOUND`, `403 FORBIDDEN`.

#### 4.6.7 GET `/api/v1/results`

Tujuan: daftar hasil dengan paginasi dan filter.

Role: admin.

Query: `page`, `limit`, `search`, `status`, `from`, `to`.

Response `200`:

```json
{
  "success": true,
  "data": [
    {
      "resultId": "<uid>_<ts>",
      "uid": "<uid>",
      "displayName": "Kandidat Contoh",
      "email": "kandidat@example.com",
      "submittedAt": "2026-12-12T08:14:22.000Z",
      "topTraits": ["G", "L", "W"],
      "hasReviewed": false
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 42 }
}
```

Validasi: `limit` maksimum 100, rentang tanggal valid.

#### 4.6.8 PATCH `/api/v1/results/{resultId}/review`

Tujuan: menandai hasil sudah direview.

Role: admin.

Request:

```json
{ "reviewed": true, "note": "Sesuai kebutuhan posisi" }
```

Response `200`:

```json
{
  "success": true,
  "data": { "resultId": "<uid>_<ts>", "reviewed": true, "reviewedBy": "<adminUid>" }
}
```

Galat: `404 RESULT_NOT_FOUND`, `403 FORBIDDEN`.

#### 4.6.9 GET `/api/v1/config/questions`

Tujuan: mengambil soal versi aktif untuk sesi ujian.

Role: user dengan sesi aktif, admin.

Response `200`:

```json
{
  "success": true,
  "data": {
    "version": "2026.1",
    "questions": [
      { "number": 1, "A": "Saya adalah pekerja keras", "B": "Saya tidak mudah murung" }
    ]
  }
}
```

Validasi: hanya soal versi sesi; tidak menampilkan kunci skoring.

Galat: `403 NO_ACTIVE_SESSION`, `404 CONFIG_NOT_FOUND`.

#### 4.6.10 GET `/api/v1/audit-logs`

Tujuan: melihat riwayat operasi sensitif.

Role: admin.

Query: `page`, `limit`, `actorUid`, `action`, `from`, `to`.

Response `200`:

```json
{
  "success": true,
  "data": [
    {
      "id": "<logId>",
      "actorUid": "<adminUid>",
      "action": "CANDIDATE_CREATED",
      "targetUid": "<uid>",
      "timestamp": "2026-12-12T08:00:00.000Z",
      "metadata": { "source": "api" }
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 1 }
}
```

### 4.7 Integrasi basis data — PROPOSED

| Koleksi existing | Perubahan usulan |
| --- | --- |
| `users` | Hapus `password`; tambah `status`, `updatedAt`, `createdBy`; role dikelola server |
| `user_results` | Tambah `sessionId`, `scoringVersion`, `configVersion`, `reviewedBy`, `reviewNote` |
| `exam_sessions` | Baru: `uid`, `startedAt`, `deadline`, `submittedAt`, `answers`, `status` |
| `config_versions` | Baru: versi soal, aturan, traits, label |
| `audit_logs` | Baru: `actorUid`, `action`, `targetUid`, `timestamp`, `metadata` |
| `questions`, `scoring_rules`, `traitDefinitions`, `app_config` | Dipakai sebagai konfigurasi ber-versi, bukan koleksi pasif |

Struktur `exam_sessions` usulan:

```json
{
  "uid": "<uid>",
  "startedAt": "<Timestamp>",
  "deadline": "<Timestamp>",
  "submittedAt": null,
  "status": "in_progress",
  "questionVersion": "2026.1",
  "answers": { "1": "A", "2": "B" },
  "lastAnsweredAt": "<Timestamp>"
}
```

### 4.8 Penanganan galat — PROPOSED

Format galat seragam:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Pesan yang aman ditampilkan",
    "details": [
      { "field": "email", "message": "Format email tidak valid" }
    ],
    "requestId": "<uuid>"
  }
}
```

| Status | Penggunaan |
| --- | --- |
| 200 | Berhasil |
| 201 | Sumber daya dibuat |
| 400 | Request tidak valid |
| 401 | Token tidak ada atau tidak valid |
| 403 | Peran tidak diizinkan |
| 404 | Sumber daya tidak ditemukan |
| 409 | Konflik status, misalnya sesi sudah dikirim |
| 422 | Validasi domain gagal |
| 429 | Melebihi batas permintaan |
| 500 | Galat tak terduga |

### 4.9 Logging dan keamanan — PROPOSED

| Aspek | Rancangan |
| --- | --- |
| Log aplikasi | JSON terstruktur: `timestamp`, `requestId`, `actorUid`, `action`, `latency`, `status` |
| Log audit | Koleksi `audit_logs`, hanya ditulis server, tidak dapat diubah klien |
| Data sensitif | Tidak mencatat password, token, atau jawaban mentah pada log aplikasi |
| Rate limit | Batas per pengguna dan per alamat IP pada endpoint autentikasi dan submit |
| App Check | Wajib untuk klien web |
| Validasi | Skema request dengan pustaka validasi, tolak properti tak dikenal |
| CORS | Hanya domain aplikasi |
| Idempotensi | `Idempotency-Key` pada endpoint pembuatan dan submit |
| Retensi | Kebijakan retensi hasil dan log ditetapkan bersama HRD |

### 4.10 Rekomendasi teknologi

| Pilihan | Kelebihan | Konsekuensi | Kesesuaian dengan repository |
| --- | --- | --- | --- |
| Firebase Cloud Functions v2 | Dekat dengan Firebase yang sudah dipakai, Admin SDK tersedia, deployment terkelola | Vendor lock-in, cold start, biaya per invokasi | Tinggi |
| Node.js + Express/Fastify di Cloud Run | Kontrol penuh, mudah diuji, ekosistem luas | Perlu konfigurasi deployment dan autentikasi tambahan | Sedang |
| Next.js API Routes | Satu proyek dengan frontend bila dimigrasi | Perlu migrasi dari Vite | Rendah |
| Backend terpisah (NestJS) | Terstruktur untuk tim besar | Overhead tinggi untuk skripsi | Rendah |

Rekomendasi utama: **Cloud Functions v2 dengan JavaScript/TypeScript**, karena repository sudah memakai Firebase, `firebase-admin` sudah ada di `functions/package.json`, dan deployment dapat memakai konfigurasi yang sudah tersedia. TypeScript disarankan untuk kontrak request dan response.

### 4.11 Rencana migrasi bertahap — PROPOSED

| Fase | Lingkup | Kriteria selesai |
| --- | --- | --- |
| 1 | Hapus password plaintext, ganti undangan | Tidak ada field `password` di `users`; email berisi tautan |
| 2 | Terapkan aturan Firestore | Klien tidak dapat menulis langsung koleksi sensitif |
| 3 | API kandidat | CRUD kandidat melalui API, termasuk hapus akun Auth |
| 4 | API sesi ujian dan jawaban | Jawaban tersimpan bertahap, deadline server |
| 5 | API skoring dan hasil | Skor dihitung server, versi konfigurasi tercatat |
| 6 | API komparasi dan ekspor | Admin memakai endpoint, bukan data mentah |
| 7 | Audit dan pengujian | Log audit aktif, cakupan uji memadai |

## 5. Diagram atau tabel terkait

| Kebutuhan | Lokasi |
| --- | --- |
| Arsitektur API | Bagian 4.2 |
| Modul | Bagian 4.3 |
| Sequence request | Bagian 4.4 |
| Matriks izin | Bagian 4.5 |
| Ringkasan endpoint | Bagian 4.6.1 |
| Struktur data usulan | Bagian 4.7 |
| Format galat | Bagian 4.8 |
| Rekomendasi teknologi | Bagian 4.10 |

## 6. Referensi file sumber

| Dasar rancangan | Berkas |
| --- | --- |
| Arsitektur existing | `src/firebase.js`, `package.json`, `firebase.json` |
| Operasi kandidat | `src/services/manageUser.js` |
| Sesi ujian | `src/services/fetchData.js`, `src/pages/Quiz.jsx` |
| Skoring | `src/utils/calculateScore.js`, `generateReport.js`, `getTopTraits.js` |
| Konfigurasi | `shared/scoring/data/*.json`, `src/services/fetchJson.js` |
| Kandidat dan hasil | `shared/scoring/data/*.json`, `src/services/fetchJson.js` |
| Otentikasi | `src/store/authStore.js`, `functions/index.js` |

## 7. Keterbatasan dan hal yang belum dapat diverifikasi

1. **Belum dapat diverifikasi dari kode sumber:** kebutuhan endpoint yang tepat menurut HRD. Bukti yang dibutuhkan: wawancara dan SOP rekrutmen.
2. **Belum dapat diverifikasi dari kode sumber:** batas waktu ujian yang disetujui institusi. Kode memakai 15 menit, tetapi dasar kebijakannya tidak ada.
3. **Belum dapat diverifikasi dari kode sumber:** apakah institusi mengizinkan Cloud Functions v2 dan biaya operasionalnya. Bukti yang dibutuhkan: persetujuan pengelola TI.
4. **Belum dapat diverifikasi dari kode sumber:** kebutuhan integrasi dengan sistem lain. Bukti yang dibutuhkan: dokumen arsitektur enterprise.
5. **Belum dapat diverifikasi dari kode sumber:** aturan retensi data dan kepatuhan perlindungan data pribadi. Bukti yang dibutuhkan: kebijakan institusi.