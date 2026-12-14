# SECURITY_AND_RULES.md — Keamanan dan Aturan Firestore

## 1. Tujuan

Menjelaskan kontrol keamanan setelah API ditambahkan: autentikasi, otorisasi, aturan Firestore, penanganan kredensial, dan batas yang masih terbuka. Dokumen ini adalah pasangan penerapan dari `SECURITY_AUDIT.md`.

## 2. Ruang lingkup

Mencakup verifikasi token, pemeriksaan peran, aturan Firestore, penyimpanan kredensial awal, CORS, validasi masukan, log audit, dan risiko yang tersisa. Tidak mencakup audit infrastruktur Firebase Console.

## 3. Model kepercayaan

| Jalur | Kepercayaan | Kontrol |
| --- | --- | --- |
| Klien ke API | Hanya identitas dari Firebase ID token | `verifyToken` memverifikasi tanda tangan |
| Klien ke Firestore | Hanya baca | `firestore.rules` |
| API ke Firestore | Penuh | Service account Firebase Admin |
| API ke Firebase Auth | Penuh | Service account |
| Klien ke EmailJS | Tidak ada akses | Kunci hanya di `server/.env` |
| Klien ke `user_credentials` | Tidak ada akses | `allow read, write: if false` |

## 4. Autentikasi

`server/src/middleware/auth.js` menjalankan urutan berikut pada setiap request terlindungi:

1. Membaca header `Authorization`.
2. Menolak bila skema bukan `Bearer` atau token kosong.
3. Memverifikasi token dengan `getAuth().verifyIdToken(token)`.
4. Membaca `users/{uid}` untuk memperoleh peran.
5. Menetapkan `req.auth = { uid, email, role, profile }`.

Peran default adalah `user` bila dokumen tidak ada atau `role` bukan `admin`.

```mermaid
flowchart TD
    A[Request] --> B{Header Bearer?}
    B -->|tidak| X[401 UNAUTHENTICATED]
    B -->|ya| C[verifyIdToken]
    C -->|gagal| X
    C -->|berhasil| D[Baca users/uid]
    D --> E{role == admin?}
    E -->|ya| F[req.auth.role = admin]
    E -->|tidak| G[req.auth.role = user]
    F --> H[Lanjut ke route]
    G --> H
```

## 5. Otorisasi

| Mekanisme | Lokasi | Perilaku |
| --- | --- | --- |
| `requireRole("admin")` | `middleware/auth.js` | Menolak peran lain dengan `403 FORBIDDEN` |
| Pemeriksaan kepemilikan sesi | `examService.loadOwnedSession` | Admin atau pemilik sesi saja |
| Pemeriksaan kepemilikan hasil | `resultService.getResult` | Admin atau pemilik hasil saja |
| Larangan hapus diri | `candidateRoutes.js` | `400 VALIDATION_ERROR` |
| Akses soal | `examRoutes.js` | Kandidat wajib punya sesi `in_progress` |

## 6. Aturan Firestore

Berkas `firestore.rules` memakai prinsip **baca terbatas, tulis tertutup**.

| Pola | Baca | Tulis |
| --- | --- | --- |
| `/users/{uid}` | Pemilik atau admin | `false` |
| `/user_results/{resultId}` | Pemilik atau admin | `false` |
| `/exam_sessions/{sessionId}` | Admin | `false` |
| `/user_credentials/{uid}` | `false` | `false` |
| `/audit_logs/{logId}` | Admin | `false` |
| `/questions`, `/scoring_rules`, `/traitDefinitions`, `/app_config` | `false` | `false` |
| Lainnya | `false` | `false` |

Fungsi bantu:

```text
isSignedIn()  -> request.auth != null
profile()     -> get(users/$(request.auth.uid)).data
isAdmin()     -> isSignedIn() && profile().role == 'admin'
```

Aturan ini **belum diterapkan** ke proyek Firebase. Lihat `KNOWN_ISSUES.md` KI-02.

## 7. Validasi masukan

Seluruh endpoint memakai skema Zod melalui `middleware/validate.js`. Validasi mencakup `body`, `query`, dan `params`.

| Contoh aturan | Lokasi |
| --- | --- |
| Email valid, password minimal 6 karakter | `candidateRoutes.js` |
| `role` hanya `admin` atau `user` | `candidateRoutes.js` |
| `choice` hanya `A` atau `B` | `examRoutes.js` |
| Nomor soal 1–90 | `examRoutes.js` |
| `resultIds` 2–5 elemen | `resultRoutes.js` |
| Maksimal 1000 email per pemeriksaan duplikat | `candidateRoutes.js` |

Kegagalan validasi menghasilkan `400 VALIDATION_ERROR` dengan daftar `details` per field.

## 8. Penanganan kredensial awal

| Tahap | Lokasi data | Siapa yang dapat membaca |
| --- | --- | --- |
| Admin membuat kandidat | `user_credentials/{uid}` | Hanya server |
| Admin mengirim undangan | Dibaca server, dikirim EmailJS | Hanya server |
| Setelah email berhasil | Dokumen dihapus | Tidak ada |
| Bila email gagal | Tetap tersimpan | Hanya server |

Password tidak pernah ditulis ke `users` dan tidak pernah dikirim ke klien.

## 9. CORS dan batas body

| Aspek | Nilai |
| --- | --- |
| Origin diizinkan | `http://localhost:5173`, `http://localhost:4173` |
| Origin lain | Ditolak dengan `403 FORBIDDEN` |
| Kredensial | Tidak diaktifkan |
| Batas body JSON | 1 MB |

## 10. Log audit

Operasi sensitif dicatat ke `audit_logs`:

| Aksi | Pemicu |
| --- | --- |
| `CANDIDATE_CREATED` | Buat kandidat |
| `CANDIDATE_UPDATED` | Ubah kandidat |
| `CANDIDATE_DELETED` | Hapus kandidat |
| `CANDIDATE_PROGRESS_RESET` | Reset progres |
| `INVITE_SENT` | Kirim undangan |
| `EXAM_STARTED` / `EXAM_RESUMED` | Mulai atau lanjutkan sesi |
| `EXAM_SUBMITTED` | Submit ujian |
| `RESULT_REVIEWED` | Ubah status review |

Kegagalan penulisan log tidak menggagalkan operasi utama; galat dicetak ke konsol.

## 11. Perbandingan sebelum dan sesudah

| Temuan audit | Status setelah implementasi |
| --- | --- |
| SEC-01 password plaintext di `users` | Diperbaiki: `user_credentials`, tertutup klien |
| SEC-02 password dikirim dari browser | Diperbaiki: dikirim server |
| SEC-03 tidak ada aturan Firestore | Berkas dibuat, belum diterapkan |
| SEC-04 otorisasi admin hanya di klien | Diperbaiki: `requireRole` di API |
| SEC-05 pembuatan admin tanpa verifikasi server | Diperbaiki: endpoint admin saja |
| SEC-06 hapus pengguna tidak hapus Auth | Diperbaiki: `deleteUser` Auth |
| SEC-07 deadline dari klien | Diperbaiki: deadline server |
| SEC-08 skor dihitung di klien | Sebagian: server menghitung untuk penyimpanan, klien tetap untuk tampilan |
| SEC-11 API key Firebase di URL REST | Dihapus: pembuatan akun lewat Admin SDK |
| SEC-12 tidak ada validasi server | Diperbaiki: Zod |
| SEC-13 galat simpan ditelan | Diperbaiki: galat dilempar |
| SEC-14 tidak ada log audit | Diperbaiki: `audit_logs` |

## 12. Risiko yang masih terbuka

| Risiko | Tingkat | Mitigasi saat ini |
| --- | --- | --- |
| Aturan Firestore belum diterapkan | Tinggi | Terapkan sebelum pemakaian nyata |
| Password awal tersimpan sementara | Sedang | Koleksi tertutup, dihapus setelah email |
| Belum ada pembatasan laju | Sedang | Belum ada |
| API hanya lokal | Sedang | Tidak terekspos publik |
| Data lama masih berisi `password` | Tinggi | Pembersihan manual |
| Tidak ada log terpusat | Rendah | Log konsol |

## 13. Keterbatasan

1. Aturan Firestore belum diuji dengan emulator.
2. Tidak ada uji penetrasi.
3. Tidak ada rotasi kunci EmailJS.
4. Tidak ada pemantauan percobaan akses gagal.
