# 03 — Model Data (Firestore)

Project aktif: `tugas-akhir-papikostick` (`.firebaserc` → `projects.default`).
Hanya dua koleksi yang dipakai runtime aplikasi: `users` dan `user_results`.
Koleksi lain di `firestore.rules` ditolak (`allow read, write: if false`).

## `users/{uid}`

Dokumen ID = Firebase Auth UID.

| Field | Tipe | Ditulis oleh | Nilai / keterangan |
|---|---|---|---|
| `email` | string | register, `createUser`, `editUser` | Email login |
| `displayName` | string | register, `createUser`, `editUser` | Nama tampilan |
| `password` | string | `createUser` | **Plaintext**, disimpan sengaja untuk dikirim ulang lewat email (`server/services/mail.js:39`). Wajib dianggap sensitif |
| `role` | `"admin"` \| `"user"` | register (selalu `user`), `setAdminRole`, `createUser`, `editUser` | Cermin untuk UI; otorisasi sebenarnya memakai custom claim |
| `position` | string | `createUser` | Default `"-"` |
| `company` | string | `createUser` | Default `"-"` |
| `createdAt` | number (ms epoch) | register, `createUser` | `Date.now()` |
| `examStatus` | `"-"` \| `"in_progress"` \| `"completed"` \| `"uncompleted"` | register, `startExam`, `submitExam`, `resetProgress` | Sumber kebenaran status ujian |
| `examStartTime` | Timestamp \| `null` | `startExam`, `resetProgress` | Diisi `new Date(startMs)` |
| `examEndTime` | Timestamp \| `null` | `startExam`, `resetProgress` | `startMs + 15 menit` |
| `extraDeadline` | **number (ms epoch)** \| `null` | `requestExtraTime`, `startExam`, `resetProgress` | Disimpan sebagai angka, bukan Timestamp (lihat 12) |
| `hasReviewed` | boolean | register/`startExam`/`submitExam` = `false`, `setReview` | Penanda admin sudah meninjau hasil |
| `emailSentAt` | string \| `null` | `sendExamEmail`, `resetProgress` | `toLocaleString("id-ID", {dateStyle:"short", timeStyle:"short"})` |
| `uid` | string | (hanya dokumen seed/legacy) | Tidak ditulis oleh kode aktif; ada di seed test `functions/test/run.js:56` |

Aturan penulisan:

- **Registrasi mandiri** (`src/store/authStore.js:35-44`) menulis
  `email, displayName, role:"user", examStatus:"-", examStartTime:null,
  examEndTime:null, createdAt` — diizinkan `firestore.rules` selama `role == "user"`.
- **Owner tidak boleh mengubah** `role`, `email`, `emailSentAt`, `password`,
  `examStatus`, `examStartTime`, `examEndTime`, `extraDeadline`, `hasReviewed`
  lewat SDK client (`firestore.rules:30-40`).
- **Admin lewat REST** (`server/`) memakai Admin SDK sehingga melewati rules.

## `user_results/{resultId}`

Dokumen ID: `${uid}_${examStartTime.getTime()}` (`server/services/exam.js:113`).
ID deterministik → submit ganda ditolak (`already-exists`).

| Field | Tipe | Keterangan |
|---|---|---|
| `uid` | string | Pemilik hasil |
| `displayName` | string | Disalin dari `users.displayName` saat submit; fallback `"Anonymous"` |
| `email` | string | Disalin dari `users.email` saat submit |
| `duration` | string | `"m:ss"` hasil `getDuration(startMs, now).durationFormatted` |
| `answers` | map `{ "1": "a", "2": "b", ... }` | Jawaban apa adanya dari request |
| `submittedAt` | Timestamp (`FieldValue.serverTimestamp()`) | Waktu server |
| `report` | array 20 objek `{ trait, score, category, description, label, interpretation }` | Hasil `generateReport` |
| `topTraits` | array ≤3 objek (elemen `report`) | Hasil `getTopTraits` |
| `examStatus` | — | **Tidak ada** field ini. Dokumen lama/dari migrasi mungkin punya |

Aturan penulisan:

- Client **tidak boleh** `create`/`update` (`firestore.rules:50-51`:
  `allow create: if false; allow update: if false`).
- Hanya server (Admin SDK) yang menulis lewat `submitExam`.
- `delete` hanya admin (`allow delete: if isAdmin()`), dan dijalankan server via
  `deleteResultsForUid` saat hapus user / reset progres.
- Baca: admin boleh semua; user hanya dokumen dengan `resource.data.uid ==
  request.auth.uid`.

## Koleksi lain

| Koleksi | Status |
|---|---|
| `app_config` | Migrasi menyisakan `_schema_sample`. Client membaca `app_config/scoringKey_mvp` & `app_config/analysisRules_mvp` di `src/services/fetchData.js:46,55`, tetapi **tidak ada pemanggil** untuk `fetchScoringKey`/`fetchAnalysisRules`, dan rules menolak baca |
| `questions`, `scoring_rules`, `traitDefinitions` | Terdokumentasi di migrasi; tidak dipakai runtime (sumber aktif = file JSON) |
| `managed_user_passwords` | Sisa project lama |
| `audit_logs`, `exam_sessions`, `user_credentials` | Disebut ada di project baru (09-firestore-migrasi lama); tidak dipakai kode |

## Relasi

```mermaid
erDiagram
    AUTH_USER ||--|| USERS : "uid = doc id"
    USERS ||--o{ USER_RESULTS : "uid field"
    AUTH_USER ||--o{ USER_RESULTS : "uid field"

    USERS {
      string email
      string displayName
      string role
      string examStatus
      timestamp examStartTime
      timestamp examEndTime
      number extraDeadline
      bool hasReviewed
      string emailSentAt
    }
    USER_RESULTS {
      string uid
      string duration
      map answers
      timestamp submittedAt
      array report
      array topTraits
    }
```

- `user_results` **tidak** direferensikan dari `users` (tidak ada subkoleksi).
- Join dilakukan di client: `TestResult.jsx:97-107` memetakan `results` →
  `users.find(u => u.id === result.uid)` untuk mengambil `hasReviewed` dan
  `displayName` terbaru.
- `resetProgress` menghapus semua `user_results` milik uid, sehingga riwayat
  tes hilang permanen (bukan soft delete).

## Indeks & query yang dipakai

| Lokasi | Query | Indeks |
|---|---|---|
| `manageUser.getUsers` | `users` orderBy `createdAt` desc | single-field otomatis |
| `manageUser.getUserResults` | `user_results` orderBy `submittedAt` desc (+limit) | single-field otomatis |
| `server/lib/admin.deleteResultsForUid` | `user_results` where `uid` == | single-field otomatis |
| `importService.checkExistingUsers` | `users` where `email` in [...] (batch 30) | single-field otomatis |
| `scripts/backfill-admin-claims.js` | `users` where `role` == `admin` | single-field otomatis |

Tidak ada query komposit / `orderBy` + `where` yang menuntut composite index.
