# Phase 2 — Role & Admin: SELESAI (implementasi, tes emulator menyusul)

Keputusan: ya / ya / ya.
- `deleteUser` hapus akun Auth + Firestore doc + `user_results`.
- `startExam` dipindah ke callable (utang Phase 1 terselesaikan).
- Token di-refresh setelah claim berubah.

## Tujuan

Operasi admin pindah ke callable. Role pakai **custom claim** sebagai sumber kebenaran.
Field `users.role` tetap ditulis untuk kompatibilitas tampilan. Field `password` tidak disimpan.

## File BARU

| File | Isi |
|---|---|
| `functions/lib/admin.js` | `requireAdmin`, `countAdmins`, `ensureNotLastAdmin`, `deleteResultsForUid` |
| `src/services/adminService.js` | wrapper `httpsCallable`: `createUser`, `editUser`, `deleteUser`, `resetProgress`, `setReview`, `refreshMyToken` |
| `src/services/examService.js` | wrapper `startExam` (user biasa) |
| `docs/documentation/phase/02-phase2.md` | File ini |

## File DIUBAH — functions

### `functions/index.js`

Jumlah callable: 9 (7 lama + `startExam` + 5 admin; total `setAdminRole`,
`requestExtraTime`, `submitExam`, `startExam`, `createUser`, `editUser`,
`deleteUser`, `resetProgress`, `setReview`).

| Callable | Akses | Operasi |
|---|---|---|
| `startExam` | user | Cek status, set `examStatus:"in_progress"`, `examStartTime`, `examEndTime` (now+15m), `extraDeadline:null`. Server-owned |
| `createUser` | admin | `auth().createUser` + `setCustomUserClaims({role})` + `setDoc users` tanpa `password` |
| `editUser` | admin | `auth().updateUser` + `setCustomUserClaims` + `updateDoc users`. Cegah demote admin terakhir |
| `deleteUser` | admin | Hapus `user_results` + `users/{uid}` + `auth().deleteUser`. Cegah hapus admin terakhir |
| `resetProgress` | admin | `batch.update users` (`"-"`, null times, `hasReviewed:false`, `emailSentAt:null`) + hapus `user_results` |
| `setReview` | admin | `updateDoc users/{uid} {hasReviewed:status}` |

Semua admin callable pakai `requireAdmin(context)` dari `lib/admin.js`.
`HttpsError` di-import dari `firebase-functions/v1`.

## File DIUBAH — client

| File | Perubahan |
|---|---|
| `manageUser.js` | Hanya `getUsers` + `getUserResults`; CRUD dihapus |
| `ManageUser.jsx` | Import `adminService`; handler pakai object payload |
| `ImportUser.jsx` | `addUser` → adapter `handleConfirm` → `createUser({...})` |
| `TestResult.jsx` | `updateStatusReview` → `setReview({uid,status})` |
| `DetailTestResult.jsx` | Hapus import `updateStatusReview` (tidak dipakai) |
| `authStore.js` | Helper `getRole(user, fallback)` baca `getIdTokenResult().claims.role`; dipakai `login` + `checkAuth` |
| `AuthGuard.jsx` | `checkAuth` callback arg ke-3 = claimRole; `setRole(claimRole)` |
| `Index.jsx` | `startExam` dari `examService`, panggil tanpa arg |

`ProtectedLayout.jsx` tidak diubah — sudah pakai `role` dari context.

## File DIUBAH — `firestore.rules`

`users` update owner kini juga larang perubahan:
`examStatus`, `examStartTime`, `examEndTime`, `extraDeadline`, `hasReviewed`.
Semua status ujian sekarang server-owned lewat callable.

## Perilaku berubah

| Sebelum | Sesudah |
|---|---|
| Role dari field `users.role` | Role dari custom claim (fallback field) |
| CRUD user langsung dari client | Lewat callable admin |
| `password` plaintext di Firestore | Tidak disimpan |
| `deleteUser` hanya hapus Firestore | Hapus Auth + Firestore + results |
| `startExam` client | Callable server |
| Role admin bisa diesit user | Dikunci rules + claim |

## Yang tidak berubah

- Email / EmailJS — Phase 3.
- Field `password` existing di user lama — Phase 3 (backfill hapus).
- `resetProgress` tidak menghapus field `password` lama — Phase 3.
- Timer, submitExam, scoring — Phase 1.

## Catatan operasional

- Setelah `editUser` mengubah role, user bersangkutan harus logout/login ulang
  agar claim baru aktif di token. `refreshMyToken()` tersedia untuk instance sendiri.
- `setAdminRole` (Phase 0) masih ada; sekarang ada 2 jalur ubah role.
  Phase 3 bisa konsolidasi kalau mau.

## Tes emulator — TODO

Skenario:
1. Admin buat user → akun Auth + doc users ada, tanpa field `password`.
2. User biasa panggil `createUser` → ditolak `permission-denied`.
3. Admin edit role user → claim berubah.
4. Admin reset progress → status `-`, results terhapus.
5. Admin set review → `hasReviewed` berubah.
6. User biasa ubah field `examStatus` lewat SDK → ditolak rules.
7. `startExam` callable → status in_progress, deadline server.
8. Delete user → akun Auth + doc + results hilang.
9. Cegah hapus/demote admin terakhir.
