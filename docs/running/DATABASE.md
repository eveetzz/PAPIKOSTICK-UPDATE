# DATABASE.md — Basis Data yang Dipakai Server

## 1. Tujuan

Mendokumentasikan koleksi Cloud Firestore yang dibaca dan ditulis oleh API: field, tipe, penulis, dan pola query. Isinya diturunkan dari lima berkas layanan di `server/src/services/`.

## 2. Daftar koleksi

| Koleksi | ID dokumen | Ditulis | Dibaca |
| --- | --- | --- | --- |
| `users` | UID Firebase Auth | `candidateService`, `examService`, `authRoutes` | `auth` middleware, layanan, klien |
| `user_results` | `<uid>_<epochMillis>` | `examService` | `resultService`, `candidateService`, klien |
| `exam_sessions` | ID otomatis Firestore | `examService` | `examService`, `examRoutes` |
| `user_credentials` | UID Firebase Auth | `candidateService` | `emailService` |
| `audit_logs` | ID otomatis Firestore | `auditService` | `auditService` |

Koleksi `questions`, `scoring_rules`, `traitDefinitions`, dan `app_config` tertutup total di `firestore.rules` dan tidak dipakai kode saat ini. Data soal aktif berasal dari `shared/scoring/data/`.

## 3. `users/{uid}`

| Field | Tipe | Wajib | Keterangan |
| --- | --- | --- | --- |
| `email` | string | ya | Huruf kecil, dirapikan |
| `displayName` | string | ya | Nama tampilan |
| `role` | string | ya | `admin` atau `user` |
| `position` | string | ya | Default `"-"` |
| `company` | string | ya | Default `"-"` |
| `examStatus` | string | ya | `-`, `in_progress`, `completed`, `uncompleted` |
| `examStartTime` | Timestamp | ya | Null sebelum ujian |
| `examEndTime` | Timestamp | ya | Deadline dari server |
| `hasReviewed` | boolean | ya | Status review |
| `emailSentAt` | string atau null | ya | Tanggal lokal pengiriman undangan |
| `createdAt` | number (epoch ms) | ya | Waktu pembuatan |
| `createdBy` | string atau null | ya | UID admin pembuat |
| `updatedAt` | Timestamp | tidak | Ditulis saat `PATCH /candidates/:uid` |
| `reviewedBy` | string atau null | tidak | Ditulis saat review |
| `reviewedAt` | Timestamp | tidak | Ditulis saat review |

Field `password` tidak lagi ditulis. Dokumen lama yang masih memilikinya tidak dibaca ulang oleh kode baru; nilainya dibuang saat response (`candidateService.js:13-17`, `authRoutes.js:60`).

Pembuat field:

| Field | Ditulis oleh |
| --- | --- |
| `email`, `displayName`, `role`, `position`, `company`, `createdAt`, `createdBy` | `candidateService.createUser` |
| `email`, `displayName` (registrasi mandiri) | `authRoutes` `POST /auth/sync-profile` |
| `examStatus`, `examStartTime`, `examEndTime` | `examService.createSession`, `closeExpiredSession`, `submitSession` |
| `hasReviewed` | `createSession`, `resetUserProgress`, `setReviewStatus` |
| `emailSentAt` | `candidateService.markEmailSent` |

## 4. `user_results/{resultId}`

ID berbentuk `<uid>_<epochMillis>` (`examService.js:239`).

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `uid` | string | Pemilik hasil |
| `displayName` | string | Nama saat submit |
| `email` | string atau null | Email saat submit |
| `duration` | string | Format `mm:ss` |
| `answers` | map<string, "A" \| "B"> | Jawaban mentah |
| `submittedAt` | Timestamp | Waktu submit |
| `report` | array<object> | 20 entri `{ trait, score, category, description, label, interpretation }` |
| `topTraits` | array<object> | Maksimal tiga dimensi dominan |
| `status` | string | `completed` atau `uncompleted` |
| `sessionId` | string | Sesi asal |
| `scoringVersion` | string | Misalnya `rules-180-90` |
| `answeredCount` | number | Jumlah jawaban terisi |
| `totalQuestions` | number | 90 |

`duration` dihitung dari `startedAt` sesi ke waktu submit, bukan dari data klien (`examService.js:232-236`).

## 5. `exam_sessions/{sessionId}`

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `uid` | string | Pemilik sesi |
| `status` | string | `in_progress`, `submitted`, atau `expired` |
| `startedAt` | Timestamp | Waktu mulai |
| `deadline` | Timestamp | `startedAt + EXAM_DURATION_MINUTES` |
| `submittedAt` | Timestamp atau null | Waktu submit atau waktu kedaluwarsa |
| `answers` | map<string, "A" \| "B"> | Jawaban tersimpan bertahap |
| `questionVersion` | string | Versi soal saat sesi dibuat |
| `scoringVersion` | string | Versi aturan saat sesi dibuat |
| `lastAnsweredAt` | Timestamp atau null | Jawaban terakhir |
| `extraGranted` | boolean | Dicadangkan untuk perpanjangan waktu |

Status `expired` ditulis oleh `closeExpiredSession` saat kandidat membuka sesi yang deadlinya sudah lewat (`examService.js:50-59`). Pada kondisi itu, `users.examStatus` dikembalikan ke `"-"` dan kedua field waktu dikosongkan.

## 6. `user_credentials/{uid}`

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `password` | string | Password awal |
| `createdAt` | Timestamp | Waktu penyimpanan |

Koleksi ini tertutup total untuk klien. Dokumen dihapus setelah email undangan berhasil (`emailService.js:69-70`). Bila email gagal, dokumen tetap tersimpan untuk percobaan berikutnya.

## 7. `audit_logs/{logId}`

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `actorUid` | string | Pelaku |
| `action` | string | Lihat daftar aksi di `AUTH_AND_RULES.md` bagian 8 |
| `targetUid` | string atau null | Sasaran |
| `metadata` | map | Data tambahan tanpa nilai rahasia |
| `requestId` | string atau null | Korelasi dengan log HTTP |
| `timestamp` | Timestamp | Waktu pencatatan |

## 8. Diagram relasi

```mermaid
erDiagram
    users ||--o{ user_results : "uid"
    users ||--o{ exam_sessions : "uid"
    users ||--o| user_credentials : "uid"
    users ||--o{ audit_logs : "actorUid"
    exam_sessions ||--o| user_results : "sessionId"

    users {
        string uid PK
        string email
        string role
        string examStatus
        boolean hasReviewed
        string emailSentAt
    }
    user_results {
        string resultId PK
        string uid FK
        string status
        string scoringVersion
        number answeredCount
    }
    exam_sessions {
        string sessionId PK
        string uid FK
        string status
        timestamp deadline
    }
    user_credentials {
        string uid PK
        string password
    }
    audit_logs {
        string logId PK
        string actorUid FK
        string action
    }
```

## 9. Pola query

| Query | Lokasi | Indeks |
| --- | --- | --- |
| `users` urut `createdAt` menurun | `candidateService.js:20-23` | Tunggal pada `createdAt` |
| `users` dengan `email in [...]`, 30 per batch | `candidateService.js:193-201` | Tunggal pada `email` |
| `user_results` dengan `uid ==` | `candidateService.js:135`, `157` | Tunggal pada `uid` |
| `user_results` urut `submittedAt` menurun | `resultService.js:33-36` | Tunggal pada `submittedAt` |
| `exam_sessions` dengan `uid ==` dan `status ==` | `examService.js:37-42`, `examRoutes.js:104-109` | Komposit `uid` + `status` |
| `audit_logs` urut `timestamp` menurun, filter opsional | `auditService.js:32-37` | Tunggal pada `timestamp` |

Indeks komposit `exam_sessions(uid, status)` diperlukan oleh dua query. Bila Firestore meminta tautan pembuatan indeks, indeks itu harus dibuat di Firebase Console. Kondisi ini belum dapat diverifikasi dari kode sumber karena memerlukan proyek aktif.

## 10. Konsistensi tulis

| Operasi | Mekanisme |
| --- | --- |
| Buat kandidat | `set` dokumen `users`, `set` dokumen `user_credentials`; bila gagal, akun Auth dihapus (`candidateService.js:92-95`) |
| Hapus kandidat | `batch` menghapus semua `user_results`, `users/{uid}`, `user_credentials/{uid}`; lalu `deleteUser` Auth |
| Reset progres | `batch` menghapus semua `user_results` dan memperbarui `users` |
| Submit ujian | `set` hasil, `update` sesi, `update` `users.examStatus` |

Submit ujian tidak memakai batch, sehingga tiga penulisan berjalan berurutan. Bila penulisan hasil berhasil tetapi pembaruan sesi gagal, sesi tetap `in_progress` dan submit ulang akan ditolak hanya setelah hasil pertama tercatat. Perilaku ini berasal dari urutan kode, bukan pengujian.

## 11. Keterbatasan

1. Skema diturunkan dari kode, bukan dari ekspor Firestore.
2. Tidak ada validasi skema di level basis data.
3. Tidak ada aturan retensi untuk `audit_logs` dan `exam_sessions`.
4. Paginasi `results` dan `audit_logs` dilakukan di memori setelah seluruh dokumen dibaca.
