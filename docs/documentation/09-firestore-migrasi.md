# Flow 09 — Model Data & Migrasi Firestore

## Tujuan

Mendokumentasikan model data Firestore dan prosedur migrasi struktur (schema) dari project lama ke project baru tanpa memindahkan isi data.

## Project

| Peran | Project ID | Kredensial |
|---|---|---|
| Lama (sumber, read-only) | `latfirebase-9a8b9` | `importService.json` |
| Baru (tujuan) | `tugas-akhir-papikostick` | `newImportService.json` |

Kedua file kredensial mengandung private key dan masuk `.gitignore`.

## Koleksi & field (dari project lama)

Terdeteksi 7 koleksi saat migrasi:

| Koleksi | Field |
|---|---|
| `app_config` | `rules` |
| `managed_user_passwords` | `password`, `validAfter` |
| `questions` | `number`, `optionA`, `optionB` |
| `scoring_rules` | `questionNo`, `answer`, `trait`, `code` |
| `traitDefinitions` | `category`, `description`, `interpretations` |
| `user_results` | `uid`, `displayName`, `email`, `duration`, `answers`, `report`, `topTraits`, `submittedAt` |
| `users` | `email`, `displayName`, `password`, `role`, `position`, `company`, `createdAt`, `hasReviewed`, `examEndTime`, `examStartTime`, `emailSentAt`, `examStatus` |

## Skrip migrasi

File: `migrate-schema.js` (root proyek). Dependensi: `firebase-admin` (devDependency).

```bash
node migrate-schema.js           # dry-run: hanya baca & tampilkan struktur
node migrate-schema.js --apply   # tulis placeholder + buat akun admin
```

### Cara kerja

1. Inisialisasi dua app Firebase Admin terpisah (`old`, `new`).
2. `oldDb.listCollections()` → daftar koleksi (read-only).
3. Tiap koleksi: `limit(1).get()` → ambil field names; deteksi subcollection via `listCollections()`.
4. Bangun placeholder: field names dipertahankan, nilai dikosongkan (`null`, `0`, `false`, `""`, `[]`).
5. Tulis ke project baru: `{collection}/_schema_sample`.
6. Buat akun admin di project baru (lihat bawah).

### Jaminan aman

- Project lama **hanya dibaca** — tidak ada `set`, `update`, atau `delete`.
- ID placeholder `_schema_sample` (bukan `__schema_sample__`, yang merupakan ID reserved di Firestore).
- Skrip idempoten: menjalankan ulang `--apply` tidak menimpa data lain secara merusak; admin yang sudah ada hanya diperbarui claim-nya.

## Akun admin

Dibuat di project baru saat `--apply`:

| Field | Nilai |
|---|---|
| Email | `admin@papikostick.com` |
| Password | `admin123` |
| Custom claim | `{ role: "admin" }` |
| Dokumen | `users/{uid}` dengan `role: "admin"`, `examStatus: "-"`, dll. |

## Diagram alur

```mermaid
flowchart TD
    A[migrate-schema.js] --> B[Init app old + new]
    B --> C[oldDb.listCollections: READ ONLY]
    C --> D[limit 1 per collection → field names]
    D --> E[Buat placeholder]
    E --> F[newDb: tulis _schema_sample]
    F --> G[newAuth.createUser admin]
    G --> H[setCustomUserClaims role admin]
    H --> I[tulis users/{uid} di project baru]
```

## Catatan penting

- Migrasi ini hanya **struktur**, bukan isi. Dokumen `_schema_sample` berisi field kosong sebagai contoh.
- Isi koleksi `user_results`, `users` (selain admin), dll. **tidak** disalin.
- Firebase Auth user lama tidak ikut bermigrasi. Akun admin dibuat baru di project baru.
- Collection lain yang sudah ada di project baru sebelum migrasi (`audit_logs`, `exam_sessions`, `user_credentials`, serta beberapa dokumen `user_results`) tidak disentuh skrip.
- Struktur yang dimigrasi mengikuti project **lama**. Aplikasi saat ini membaca soal/rules/traits dari `src/data/*.json`, sehingga koleksi `questions`, `scoring_rules`, `app_config`, `traitDefinitions` belum dipakai runtime sampai kode diubah.
