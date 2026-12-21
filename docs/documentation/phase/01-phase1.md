# Phase 1 — submitExam: SELESAI (implementasi, tes emulator belum)

Keputusan: **1b + 2b**.
- 1b: `startExam` masih di client. `examStatus` belum dikunci rules Phase 1.
- 2b: `extraDeadline` dipersist ke server lewat callable `requestExtraTime`.

## Tujuan

Pindahkan scoring ke server. Hasil ujian ditulis oleh Cloud Functions, bukan client.
Client hanya kirim jawaban.

## File baru

| File | Isi |
|---|---|
| `functions/lib/scoring.js` | Pure helpers: `calculateScore`, `generateReport`, `getTopTraits`, `getDuration` |
| `functions/data/scoringRules.json` | Salinan `src/data/scoringRules.json` |
| `functions/data/traits.json` | Salinan `src/data/traits.json` |
| `functions/data/analysisRules.json` | Salinan `src/data/analysisRules.json` |

`functions/data/questions.json` sudah ada sebelumnya (unused).

### `functions/lib/scoring.js`

Salinan bersih dari `src/utils/*.js`:
- Tanpa `import { rule } from "postcss"`.
- Tanpa `console.log` / `console.warn`.
- Bug `traitCode` di `catch` `generateReport` dihilangkan.
- `getDuration(startMs, nowMs = Date.now())` — `nowMs` bisa di-inject untuk test.

Validasi lokal: 90 jawaban `a` → 20 trait, 0 `UNKNOWN`, total 91 poin.
Soal 81 A menyumbang G + L (sesuai rules asli, bukan bug).

## File diubah

### `functions/index.js`

Tiga callable, semua `region us-central1`, `maxInstances: 10`:

| Callable | Fungsi |
|---|---|
| `setAdminRole` | Dari Phase 0, dipertahankan |
| `requestExtraTime` | Baru. Cek role bukan admin, status `in_progress`, belum pernah ambil, sebelum deadline. Tulis `users/{uid}.extraDeadline = now + 5 menit`. Return `{ extraDeadline }` |
| `submitExam` | Baru. Lihat bawah |

Helper: `requireUser(context)`, `toMillis(value)`, `validateAnswers(answers)`.

**`submitExam`:**
- `auth.uid` dari context, admin ditolak.
- Validasi 90 jawaban A/B.
- Baca user di `runTransaction`.
- Cek `examStatus === "in_progress"`.
- Deadline efektif = `extraDeadline || examEndTime`.
- `force: true` bypass deadline (waktu tambahan habis) → status `uncompleted`.
- Hitung skor + report + topTraits + duration di server.
- Doc ID `user_results/${uid}_${examStartTime}` → idempoten.
- `tx.set` result + `tx.update` status atomik.
- Return `{ resultId, submittedAt, report, topTraits, duration, status }`.

### `firestore.rules`

```js
match /user_results/{resultId} {
  allow read: if isAdmin()
    || (signedIn() && resource.data.uid == request.auth.uid);
  allow create: if false;   // dulu: isOwner(...)
  allow update: if false;
  allow delete: if isAdmin();
}
```

`examStatus` belum dikunci — sesuai keputusan 1b.

### `src/firebase.js`

- Ekspor `functions = getFunctions(app)`.
- `connectFunctionsEmulator(functions, "127.0.0.1", 5001)` saat `VITE_USE_EMULATOR === "true"`.
- Juga `connectFirestoreEmulator` (8080) + `connectAuthEmulator` (9099).

### `src/pages/Quiz.jsx`

- Hapus import & state `calculateScore`, `generateReport`, `getTopTraits`, `getDuration`, `saveResult`, `updateExamStatus`.
- `handleSubmit` panggil `httpsCallable(functions, "submitExam")` dengan `{ answers, force }`.
- Terima `report`, `topTraits`, `duration` dari server.
- `localStorage.removeItem("temp_answers")` setelah callable sukses.
- Timer "+5 menit" panggil `httpsCallable(functions, "requestExtraTime")` sebelum set state.
- `initTimer` baca `extraDeadline` dari Firestore kalau ada (tahan refresh).

### `functions/package.json`

Tambah script `test` → jalankan emulator `firestore,functions` project `demo-psi`.

### `docs/documentation/10-progress.md`

Living document di-update (lihat file itu).

## Perilaku berubah

| Sebelum | Sesudah |
|---|---|
| Client hitung skor | Server hitung skor |
| Client tulis `user_results` | Function tulis |
| Client update `examStatus` | Function update |
| Submit bisa dipalsukan | Skor dihitung ulang server |
| Submit dua kali bisa dobel | Idempoten |
| `temp_answers` dihapus sebelum status update | Dihapus setelah sukses |
| Extra time state lokal | Dipersist ke server |

## Yang tidak berubah

- `src/data/*.json` tetap dipakai frontend untuk tampilan & timer.
- Timer visual, sidebar, navigasi soal.
- `user_results` dokumen independen.
- `startExam` masih di client (1b).

## Risiko sengaja dibiarkan

- `examStatus` masih bisa ditulis client sampai Phase 2. Tidak menghasilkan skor palsu
  karena `submitExam` validasi status + transaction.
- `getUserResults` / `getUsers` masih pakai `onSnapshot` — Phase 4.

## Catatan implementasi

- `functions/index.js` pakai `require("firebase-functions/v1")` — v7 root sudah tidak
  punya `functions.region` / `runWith`. v1 masih kompatibel dengan `region().runWith().https.onCall()`.
- `FieldValue` di-import dari `firebase-admin/firestore`, bukan `admin.firestore.FieldValue`
  (firebase-admin v13 decomposed).
- `@firebase/rules-unit-testing@4` + `firebase-functions-test@3` jadi devDependency `functions/`.
- Error code callable di client SDK pakai prefix `functions/` (mis. `functions/invalid-argument`).
- Port emulator: auth 9099, firestore 8080, functions 5001, ui 4000.
- `npm run build` sukses (after `npm install` restore `react-is`).

## Tes emulator — TODO (sedang dijalankan)

Skenario:
1. startExam (client) → status `in_progress`.
2. submit lengkap → result tersimpan, status `completed`.
3. submit lagi → ditolak (idempoten).
4. submit jawaban kurang → ditolak.
5. requestExtraTime sebelum deadline → `extraDeadline` terset.
6. submit setelah deadline tapi sebelum extraDeadline → diterima.
7. user biasa tulis `user_results` langsung → ditolak rules.
