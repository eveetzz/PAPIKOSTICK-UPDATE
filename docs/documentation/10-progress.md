# Progress — Rencana Backend Cloud Functions

Catatan progres untuk migrasi backend dari "semua di frontend" ke sebagian logika di
Cloud Functions. File ini living document: di-update tiap phase selesai.

Detail per phase ada di folder [`phase/`](./phase/):
- [Phase 0](./phase/00-phase0.md)
- [Phase 1](./phase/01-phase1.md)
- [Phase 2](./phase/02-phase2.md)
- [Phase 3](./phase/03-phase3.md)
- [Phase 4](./phase/04-phase4.md)
- [Phase 5](./phase/05-node-server.md)

## Keputusan arsitektur

| Keputusan | Nilai |
|---|---|
| Backend | Firebase Cloud Functions (bukan Express) |
| Alasan | Project sudah Firebase-native, serverless, biaya $0 di scope internal |
| API style | Callable (`onCall`, RPC), bukan REST |
| Region | `us-central1` |
| Project aktif | `tugas-akhir-papikostick` |
| Firestore location | Belum dicek di console |
| Jalur development | Emulator dulu (`demo-psi`), deploy Blaze di akhir |

## Yang TIDAK berubah

- Soal, scoring rules, traits, analysis rules tetap di `src/data/*.json`.
- Alasan: kecepatan baca. Server baca salinan JSON yang sama saat submit.
- Timer visual, `localStorage.temp_answers`, `tutorialDone` tetap di client.
- `user_results` tetap dokumen independen; status ujian tetap di `users`.

## Temuan audit awal

| # | Masalah | Bukti | Status |
|---|---|---|---|
| 1 | Firestore rules tidak ada | `**/*.rules` kosong | FIXED Phase 0 |
| 2 | `user_results` ditulis client | `fetchData.js:89` | DONE Phase 1 |
| 3 | Role hanya field Firestore | `authStore.js:37`, `manageUser.js:77,97` | DONE Phase 2 |
| 4 | `setAdminRole` rusak: `!x !== "admin"` | `functions/index.js:39` lama | FIXED Phase 0 |
| 5 | Status submit bebas | `fetchData.js:104` | DONE Phase 1 |
| 6 | Submit tidak atomik | `fetchData.js:89` lalu `:106` | DONE Phase 1 |
| 7 | Password plaintext | `manageUser.js:76`, `emailService.js:30` | DONE Phase 3 (disengaja, pindah ke server) |
| 8 | EmailJS key di frontend | `emailService.js:6-8` | DONE Phase 3 |
| 9 | Extra time tak persist | `Quiz.jsx:145-149` | DONE Phase 1 |
| 10 | Import `postcss` sampah | `calculateScore.js:1`, `generateReport.js:1` | DONE Phase 1 |
| 11 | Bug catch `traitCode` out-of-scope | `generateReport.js:38` | DONE Phase 1 |
| 12 | Dashboard baca data 3x | `DashboardAdmin.jsx` | DONE Phase 4 |

Integritas data terverifikasi: 180 rules, 20 trait, tiap trait tepat 9 poin.
`analysisRules` 0-4 / 5-9 mencakup semua skor. Tidak ada `UNKNOWN`.

## Phase 0 — Fondasi: SELESAI

| Item | Status | File |
|---|---|---|
| Buat `firestore.rules` (transisional) | DONE | `firestore.rules` |
| Daftarkan rules di `firebase.json` | DONE | `firebase.json` |
| Fix `setAdminRole` + guard admin terakhir | DONE | `functions/index.js` |
| Script backfill claim admin | DONE | `scripts/backfill-admin-claims.js` |
| Script `backfill:claims` di `package.json` | DONE | `package.json` |
| Backup rules console | TODO (user) | - |
| Backfill claim ke project asli | TODO (setelah Blaze) | - |
| Deploy rules + functions | TODO (setelah Blaze) | - |

### Error Phase 0 yang diperbaiki

1. `firestore.rules` kurang `}` penutup `service` → compile gagal `[E] 55:4 unexpected <EOF>`. Dry-run compile sekarang sukses.
2. `firebase.json` bentuk `],"firestore": {` berantakan → dirapikan.
3. Validasi role `setAdminRole` terlalu longgar → ketat `admin|user`.
4. `setAdminRole` bisa demote admin terakhir → guard `listUsers`.
5. Scaffold komentar bawaan `functions/index.js` → dihapus.
6. Script backfill tidak cek akun Auth → tambah `auth.getUser()`.
7. Script backfill tidak validasi kredensial → tambah cek field.

### Validasi Phase 0

- `node --check` functions + script: OK.
- `firebase deploy --only firestore:rules --dry-run`: **compiled successfully**.
- `npm run backfill:claims -- --dry-run`: 1 admin ditemukan —
  `admin@papikostick.com`, uid `RSeJ0DnKSNgneb4DgrwxhmKRiGB3`.
- Kredensial `newImportService.json` valid, project `tugas-akhir-papikostick`.
- Node v26.13.0, npm 11.1.0, firebase-tools 14.26.0.

### Test rules di emulator: 14/14 PASS

Dijalankan dengan `@firebase/rules-unit-testing@4`, project `demo-psi`, port 8080.

| Test | Hasil |
|---|---|
| user baca doc own | PASS |
| user baca doc orang lain | PASS (denied) |
| anon baca users | PASS (denied) |
| admin baca semua users | PASS |
| user register role=user | PASS |
| user create role=admin | PASS (denied) |
| user edit role jadi admin | PASS (denied) |
| user edit displayName | PASS |
| admin edit role user | PASS |
| user tulis `user_results` sendiri (transisional) | PASS |
| user tulis `user_results` orang lain | PASS (denied) |
| user update `user_results` | PASS (denied) |
| admin baca `user_results` | PASS |
| collection `app_config` | PASS (denied) |

### Catatan environment

- JDK 21 terpasang di `C:\Program Files\Zulu\zulu-21`.
- `JAVA_HOME` default masih `zulu-8`. Set manual sebelum jalankan emulator:
  `$env:JAVA_HOME="C:\Program Files\Zulu\zulu-21"; $env:PATH="$env:JAVA_HOME\bin;$env:PATH"`
- Emulator jalan dengan `--project demo-psi` → menolak akses project asli.
- `@firebase/rules-unit-testing@4` terpasang via `npm install --no-save`
  (tidak masuk `package.json`, tidak di-commit).
- Warning `credentials option deprecated` dari `firebase-admin@14.6.0` — non-fatal.

## Jalur emulator development — IMPLEMENTED

| Step | Item | Status |
|---|---|---|
| E0 | Wiring emulator di `src/firebase.js` + flag `VITE_USE_EMULATOR` | DONE |
| E0 | Tambah `emulators` block di `firebase.json` | DONE |
| E0 | Blok `demo-psi` di `.firebaserc` | DONE |
| E0 | Export data emulator (`--export-on-exit`) | TIDAK DILAKUKAN (emulator ditunda) |
| E1 | Pure scoring module + callable `submitExam` | DONE Phase 1 |
| E1b | Callable `startExam` (utang Phase 1) | DONE Phase 2 |
| E2 | Callable admin: create/edit/delete/reset/setReview | DONE Phase 2 |
| E3 | Callable email (`sendExamEmail`) | DONE Phase 3 |
| E4 | Test script: role, submit palsu, admin read | PENDING (ditunda sampai Blaze) |
| D | Cutover ke Blaze + deploy | PENDING |

### Cutover — urutan jangan dibalik

1. Backup rules dari Firebase Console.
2. Aktifkan Blaze + budget alert `$1 / $5 / $10`.
3. Jalankan `npm run backfill:claims` (tanpa `--dry-run`).
4. Cek output `CLAIM SET` untuk `admin@papikostick.com`.
5. Logout admin, login ulang agar claim aktif.
6. `firebase deploy --only firestore:rules`.
7. `firebase deploy --only functions`.
8. Set `VITE_USE_EMULATOR=false`, lalu `npm run build`.
9. Smoke test: login admin, buka tabel, kerjakan satu tes sampai submit.
10. Cek `user_results` di console asli.

**Peringatan:** kalau step 3-5 dilewati, admin existing terkunci oleh rules baru.

## Phase 1 — `submitExam`: DONE

Kontrak terimplementasi:

```js
// request
{ answers: { "1": "a", "2": "b" } }

// sukses
{ resultId, submittedAt, report, topTraits }

// gagal
HttpsError("failed-precondition", "Waktu ujian habis")
HttpsError("invalid-argument", "Jawaban belum lengkap")
HttpsError("permission-denied", "Tes tidak in_progress")
```

- `auth.uid` dari context, bukan body.
- Cek `examStatus === "in_progress"` + deadline server.
- Validasi 90 jawaban A/B.
- Hitung skor server-side.
- `runTransaction`: tulis `user_results` + update `users.examStatus` atomik.
- Idempoten pakai `uid + examStartTime`.
- Client hapus `temp_answers` hanya setelah sukses.
- Rules `user_results`: `allow create: if false`.

## Phase 2 — Role & admin: DONE

- Callable: `startExam`, `createUser`, `editUser`, `deleteUser`, `resetProgress`,
  `setReview`, `setAdminRole`.
- Semua cek `context.auth.token.role === "admin"` (kecuali `startExam`: user).
- `createUser` pakai Admin SDK `createUser` + `setCustomUserClaims`.
- Frontend baca role dari `getIdTokenResult()`, fallback field saat transisi.
- `AuthGuard` + `ProtectedLayout` pakai claim.
- `startExam` dipindah ke server (utang Phase 1 terselesaikan).

## Phase 3 — Email: DONE

- Callable `sendExamEmail`, kirim dari server via EmailJS REST.
- Field `password` **sengaja tetap ada** di `users` (keputusan user: struktur lama,
  2 collection, admin butuh referensi retake).
- `emailSentAt` ditulis function, bukan batch client.
- Key EmailJS pindah ke `functions/.env` (tidak lagi `VITE_` di client).

## Phase 4 — Dashboard reads: DONE

- Buang `getDocs` duplikat di `DashboardAdmin`.
- `getUserResults` terima arg `maxResults` opsional; dashboard pakai `limit(5)`.
- "Tes Bulan Ini" dihitung dari `users.examStartTime` + `completed`.
- Reads mount dashboard: `2N + 2M` → `N + 5`.

## Phase 5 — Node Server: DONE

- Blaze upgrade gagal → Cloud Functions tidak bisa di-deploy.
- Backend pindah ke Node/Express lokal pakai Admin SDK + service account.
- 10 handler dipindah verbatim dari `functions/index.js`; signature `(data, context)`.
- ESM + `export const`, selaras dengan frontend.
- `AppError` → JSON error identik `onCall` (`functions/xxx`).
- Client shim `src/services/api.js` menggantikan `httpsCallable`.
- Server menyajikan `dist/` + `/api/*` → satu origin, tanpa CORS.

## Risiko sengaja dibiarkan

- Rules transisional mengizinkan owner menulis `user_results` — sudah dikunci
  Phase 1 (`allow create: if false`).
- Field `password` plaintext di `users` — **disengaja** (Phase 3), bukan bug.
- EmailJS key sudah dipindah ke server (Phase 3), tapi public key memang publik.
- Test emulator belum dijalankan — ditunda sampai Blaze aktif.
- Blaze belum aktif; project asli belum tersentuh.
