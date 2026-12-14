# DATABASE_SCHEMA.md — Skema Basis Data Setelah Implementasi

## 1. Tujuan

Mendokumentasikan skema Cloud Firestore setelah lapisan API ditambahkan: koleksi, field, tipe, penulis, pembaca, dan indeks yang dibutuhkan. Dokumen ini melengkapi `DATABASE_DOCUMENTATION.md` yang merekam kondisi awal.

## 2. Ruang lingkup

Mencakup koleksi yang ditulis server (`users`, `user_results`, `exam_sessions`, `user_credentials`, `audit_logs`) dan koleksi yang hanya dibaca (`app_config`, `questions`, `scoring_rules`, `traitDefinitions`). Tidak mencakup data produksi.

## 3. Prinsip akses

| Aktor | Hak | Dasar |
| --- | --- | --- |
| Klien (`user`) | Baca dokumen sendiri | `firestore.rules` |
| Klien (`admin`) | Baca seluruh `users`, `user_results`, `exam_sessions`, `audit_logs` | `firestore.rules` |
| Klien | Tanpa hak tulis | `firestore.rules` menolak semua `write` |
| Server | Baca dan tulis penuh | Firebase Admin SDK melewati aturan |
| Koleksi `user_credentials` | Tertutup total | `allow read, write: if false` |

## 4. Daftar koleksi

| Koleksi | Dokumen ID | Sumber data | Penulis |
| --- | --- | --- | --- |
| `users` | UID Firebase Auth | Profil aplikasi | `candidateService.js`, `examService.js`, `authRoutes.js` |
| `user_results` | `<uid>_<epochMillis>` | Hasil tes | `examService.js` |
| `exam_sessions` | ID otomatis Firestore | Sesi ujian | `examService.js` |
| `user_credentials` | UID Firebase Auth | Password awal sementara | `candidateService.js` |
| `audit_logs` | ID otomatis Firestore | Jejak operasi | `auditService.js` |

## 5. Skema `users/{uid}`

| Field | Tipe | Wajib | Keterangan |
| --- | --- | --- | --- |
| `email` | string | ya | Huruf kecil, dirapikan |
| `displayName` | string | ya | Nama tampilan |
| `role` | string | ya | `user` atau `admin` |
| `position` | string | ya | Default `"-"` |
| `company` | string | ya | Default `"-"` |
| `examStatus` | string | ya | `-`, `in_progress`, `completed`, `uncompleted` |
| `examStartTime` | Timestamp | ya | Null sebelum ujian |
| `examEndTime` | Timestamp | ya | Deadline dari server |
| `hasReviewed` | boolean | ya | Status review admin |
| `emailSentAt` | string atau null | ya | Tanggal lokal pengiriman undangan |
| `createdAt` | number (epoch ms) | ya | Waktu pembuatan |
| `createdBy` | string atau null | ya | UID admin pembuat |
| `updatedAt` | Timestamp | tidak | Ditulis saat `PATCH /candidates/:uid` |
| `reviewedBy` | string atau null | tidak | Ditulis saat review |
| `reviewedAt` | Timestamp | tidak | Ditulis saat review |

Field `password` **tidak lagi ditulis**. Dokumen lama yang masih memilikinya tidak dibaca oleh kode baru.

## 6. Skema `user_results/{resultId}`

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

## 7. Skema `exam_sessions/{sessionId}`

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `uid` | string | Pemilik sesi |
| `status` | string | `in_progress` atau `submitted` |
| `startedAt` | Timestamp | Waktu mulai |
| `deadline` | Timestamp | `startedAt + EXAM_DURATION_MINUTES` |
| `submittedAt` | Timestamp atau null | Waktu submit |
| `answers` | map<string, "A" \| "B"> | Jawaban tersimpan bertahap |
| `questionVersion` | string | Versi soal |
| `scoringVersion` | string | Versi aturan |
| `lastAnsweredAt` | Timestamp atau null | Jawaban terakhir |
| `extraGranted` | boolean | Dicadangkan untuk perpanjangan waktu |

## 8. Skema `user_credentials/{uid}`

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `password` | string | Password awal, dihapus setelah email terkirim |
| `createdAt` | Timestamp | Waktu penyimpanan |

Koleksi ini tidak dapat dibaca klien. Bila email gagal dikirim, kredensial tetap tersimpan sampai percobaan berikutnya berhasil.

## 9. Skema `audit_logs/{logId}`

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `actorUid` | string | Pelaku |
| `action` | string | Lihat daftar aksi pada `API_REFERENCE.md` bagian 5 |
| `targetUid` | string atau null | Sasaran |
| `metadata` | map | Data tambahan, tanpa nilai rahasia |
| `requestId` | string atau null | Korelasi dengan log HTTP |
| `timestamp` | Timestamp | Waktu pencatatan |

## 10. Diagram relasi

```mermaid
erDiagram
    users ||--o{ user_results : "uid"
    users ||--o{ exam_sessions : "uid"
    users ||--o| user_credentials : "uid"
    exam_sessions ||--o| user_results : "sessionId"
    users ||--o{ audit_logs : "actorUid"
    users {
        string uid PK
        string email
        string role
        string examStatus
        boolean hasReviewed
    }
    user_results {
        string resultId PK
        string uid FK
        string status
        string scoringVersion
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

## 11. Indeks dan pola query

| Query | Lokasi | Indeks |
| --- | --- | --- |
| `users` urut `createdAt` menurun | `candidateService.js` | Tunggal pada `createdAt` |
| `users` dengan `email in [...]` | `candidateService.js` | Tunggal pada `email` |
| `user_results` urut `submittedAt` menurun | `resultService.js` | Tunggal pada `submittedAt` |
| `user_results` dengan `uid ==` | `candidateService.js` | Tunggal pada `uid` |
| `exam_sessions` dengan `uid ==` dan `status ==` | `examService.js` | Komposit `uid` + `status` |
| `audit_logs` urut `timestamp` menurun | `auditService.js` | Tunggal pada `timestamp` |

Indeks komposit `exam_sessions(uid, status)` perlu dibuat di Firebase Console bila Firestore meminta tautan pembuatan indeks. Kondisi ini **belum dapat diverifikasi dari kode sumber** karena memerlukan proyek aktif.

## 12. Catatan migrasi data

| Kondisi | Tindakan |
| --- | --- |
| Dokumen `users` lama masih berisi `password` | Tidak dibaca kode baru; pembersihan manual disarankan |
| Kandidat lama tanpa `user_credentials` | Undangan ulang gagal; gunakan reset password |
| Hasil lama tanpa `scoringVersion` | Ditampilkan dengan nilai `null` |
| Hasil lama tanpa `status` | Ditampilkan sebagai `null` pada daftar |

## 13. Keterbatasan

1. Skema ini diturunkan dari kode, bukan dari ekspor Firestore.
2. Tidak ada validasi skema di level basis data.
3. Tidak ada aturan retensi untuk `audit_logs` dan `exam_sessions`.
