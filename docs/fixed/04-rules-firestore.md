# 04 — Aturan Keamanan Firestore (`firestore.rules`)

Sumber: `firestore.rules` (61 baris, `rules_version = '2'`).
Diverifikasi 1:1 terhadap isi file.

## Fungsi bantu

| Fungsi | Definisi | Baris |
|---|---|---|
| `signedIn()` | `request.auth != null` | 6-8 |
| `isAdmin()` | `signedIn() && request.auth.token.role == 'admin'` | 10-12 |
| `isOwner(uid)` | `signedIn() && request.auth.uid == uid` | 14-16 |
| `changed(field)` | `request.resource.data.get(field, null) != resource.data.get(field, null)` | 17-20 |

`changed()` dipakai hanya pada `update` (operator `resource` tersedia di sana).
Admin diidentifikasi dari **custom claim** `role`, bukan field Firestore.

## `users/{uid}`

| Operasi | Siapa yang diizinkan | Syarat tambahan |
|---|---|---|
| `read` | `isOwner(uid)` \| `isAdmin()` | — |
| `create` | `isAdmin()` \| `isOwner(uid)` | Self-create **hanya jika** `request.resource.data.role == 'user'` |
| `update` | `isAdmin()` \| `isOwner(uid)` | Owner: **tidak boleh mengubah** 9 field: `role`, `email`, `emailSentAt`, `password`, `examStatus`, `examStartTime`, `examEndTime`, `extraDeadline`, `hasReviewed` |
| `delete` | `isAdmin()` | — |

Implikasi praktis:

1. Registrasi mandiri (`authStore.register`) membuat `users/{uid}` dengan
   `role: "user"` → lolos.
2. User tidak bisa mengubah sendiri `examStatus`/`examStartTime`/`examEndTime`
   lewat SDK; semua perubahan itu lewat REST (`startExam`, `submitExam`,
   `requestExtraTime`) dengan Admin SDK yang melewati rules.
3. Admin lewat SDK client bisa mengubah field apa pun di `users` — tetapi UI
   admin memakai REST (`adminService`), sehingga logika `ensureNotLastAdmin`
   ikut berjalan. **Bila admin memakai SDK langsung, proteksi admin terakhir
   tidak berlaku** (lihat 12).
4. `password` plaintext di `users` hanya bisa dibaca owner & admin, tidak bisa
   diubah owner.

## `user_results/{resultId}`

| Operasi | Siapa yang diizinkan | Syarat |
|---|---|---|
| `read` | `isAdmin()` \| (signedIn && `resource.data.uid == request.auth.uid`) | — |
| `create` | **tidak ada** (`if false`) | Hasil hanya ditulis server (`submitExam`) |
| `update` | **tidak ada** (`if false`) | Dokumen hasil immutable |
| `delete` | `isAdmin()` | Menghapus lewat client hanya untuk admin; server memakai Admin SDK |

Catatan: `read` untuk owner memakai `resource.data.uid` (dokumen), bukan field
pada request — artinya user tidak bisa membaca dokumen hasil milik orang lain
walaupun menebak ID-nya, dan tidak bisa membaca dokumen yang belum punya field
`uid`.

## Semua koleksi lain

```text
match /{document=**} {
  allow read, write: if false;
}
```

Efek: `app_config`, `questions`, `scoring_rules`, `traitDefinitions`,
`managed_user_passwords`, dan koleksi apa pun di luar `users`/`user_results`
**tertutup total** untuk SDK client. Server (Admin SDK) tetap bisa mengakses
karena tidak melalui rules.

Konsekuensi yang perlu diketahui: `src/services/fetchData.js` masih berisi
`getDocs(collection(db, "questions"))`, `getDoc(doc(db, "app_config", ...))`,
`getDocs(collection(db, "traitDefinitions"))`, dan `saveResult`/`updateExamStatus`
(`setDoc`/`updateDoc`). Semua fungsi itu **tidak dipanggil** oleh komponen aktif
— kalau dipanggil, akan gagal `permission-denied`.

## Matriks uji (dapat dijalankan di emulator)

| # | Skenario | Ekspektasi | Alasan |
|---|---|---|---|
| 1 | Anonim baca `users/x` | DENY | tidak `signedIn()` |
| 2 | User A baca `users/A` | ALLOW | `isOwner` |
| 3 | User A baca `users/B` | DENY | bukan owner/admin |
| 4 | Admin baca `users/B` | ALLOW | `isAdmin()` |
| 5 | User A create `users/A` dengan `role: "user"` | ALLOW | self-create user |
| 6 | User A create `users/A` dengan `role: "admin"` | DENY | role harus `user` |
| 7 | User A update `users/A` field `displayName` | ALLOW | field tidak dilindungi |
| 8 | User A update `users/A` `examStatus` | DENY | `changed('examStatus')` |
| 9 | User A update `users/B` | DENY | bukan owner |
| 10 | Admin update `users/B` `examStatus` | ALLOW | `isAdmin()` |
| 11 | Admin hapus `users/B` | ALLOW | `allow delete: if isAdmin()` |
| 12 | User A create `user_results/x` | DENY | `allow create: if false` |
| 13 | User A update `user_results/x` (miliknya) | DENY | `allow update: if false` |
| 14 | User A baca `user_results/x` dengan `uid == A` | ALLOW | owner read |
| 15 | User A baca `user_results/y` dengan `uid == B` | DENY | bukan owner |
| 16 | Admin baca `user_results/apa pun` | ALLOW | `isAdmin()` |
| 17 | Admin hapus `user_results/x` | ALLOW | `allow delete: if isAdmin()` |
| 18 | Siapa pun baca/tulis `questions/1`, `app_config/x`, `scoring_rules/x` | DENY | catch-all `false` |

Belum ada test otomatis untuk rules ini di repo. `functions/test/run.js` memang
mengecek `user_results` (baris 106-111: user biasa ditolak menulis langsung),
tetapi skrip itu menargetkan arsip Cloud Functions: ia memanggil
`connectFunctionsEmulator(functions, "127.0.0.1", 5001)` (`functions/test/run.js:40`)
dan callable lama `submitExam`/`requestExtraTime`, sedangkan `firebase.json`
tidak punya blok `functions` (lihat 12).

## Cara deploy rules

```bash
firebase deploy --only firestore:rules --project tugas-akhir-papikostick
```

Definisi emulator ada di `firebase.json` (`auth` 9099, `firestore` 8080, UI 4000)
dan alias project `demo-psi` di `.firebaserc`. Script uji di `functions/package.json`:
`firebase emulators:exec --only firestore,functions --project demo-psi "node functions/test/run.js"`.
