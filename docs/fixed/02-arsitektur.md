# 02 — Arsitektur

## Bentuk sistem

```text
┌─────────────────────────── Browser (SPA React) ───────────────────────────┐
│  React Router + AuthGuard + ProtectedLayout + ExamGuard                   │
│  - Firebase Web SDK: Auth (login, ID token) + Firestore (baca users/token) │
│  - fetch() ke REST API dengan Authorization: Bearer <ID token>            │
└───────────────┬──────────────────────────────────────────┬────────────────┘
                │ HTTPS (Firestore/Auth SDK)               │ HTTPS JSON
                ▼                                          ▼
      ┌───────────────────┐                    ┌────────────────────────────┐
      │ Firebase Auth     │                    │ Express API  (server/)      │
      │ Firestore + rules │◄───────────────────│ verifyIdToken → services →  │
      └───────────────────┘   Admin SDK        │ Firestore / Auth / EmailJS  │
                                               └────────────────────────────┘
```

Server **tidak** menyimpan state; ia memverifikasi token, membaca/menulis
Firestore dan Auth lewat Admin SDK (melewati `firestore.rules`), dan memanggil
EmailJS REST.

## Lapisan backend (`server/`)

| Lapisan | File | Tanggung jawab |
|---|---|---|
| Entry | `server/index.js` | CORS, `express.json`, routing, `withAuth`, error middleware, listen |
| Auth context | `server/context.js` | Parse `Authorization: Bearer`, `verifyIdToken` → `{ auth: { uid, token } }` |
| Controller | `server/controllers/{users,exams,emails}.js` | Baca `req.params`/`req.body`, gabung `ctx`, kirim `{ data }` |
| Service | `server/services/{users,exam,mail}.js` | Logika bisnis + Firestore; tidak menyentuh `req`/`res` |
| Lib | `server/lib/` | `firebase` (init Admin), `admin` (guard + helper), `errors` (`HttpsError`), `scoring`, `mailer` |
| Data | `server/data/*.json` | Soal, scoring rules, traits, analysis rules |

Aturan pemisahan: controller boleh tahu HTTP, service tidak. `uid` untuk operasi
admin diambil dari path (`req.params.uid`) lalu digabung ke objek yang dikirim
ke service (`server/controllers/users.js:5-29`); `uid` untuk operasi ujian selalu
dari `context.auth.uid` (`server/services/exam.js:22-30`).

**Kontrak `context`**: `{ auth: { uid, token } }` — bentuk yang sama dengan
context Cloud Functions `onCall`, sehingga service bisa dipindah bolak-balik
antara `functions/` dan `server/` tanpa perubahan.

## Lapisan frontend (`src/`)

| Lapisan | File | Tanggung jawab |
|---|---|---|
| Routing | `src/App.jsx` | Definisi `<Routes>` + guard layout |
| Guard | `src/components/security/` | `AuthGuard` (sesi + role), `ProtectedLayout` (role), `ExamGuard` (status ujian) |
| Auth store | `src/store/authStore.js` | Fungsi standalone Firebase Auth (`register`, `login`, `googleLogin`, `logout`, `checkAuth`, `getRole`) |
| API client | `src/services/api.js` | `apiGet/Post/Patch/Delete`, pasang Bearer token, normalisasi error |
| Service | `src/services/adminService.js`, `examService.js`, `emailService.js` | Wrapper endpoint |
| Baca Firestore | `src/services/manageUser.js` | `getUsers`, `getUserResults` (listener `onSnapshot`) |
| Data statis | `src/services/fetchJson.js` | Impor 4 file JSON; yang dipakai baru `getQuestions()` (`Quiz.jsx:4`) |
| Utility | `src/utils/` | `formatDate`, `formatTime`, `beepSound` (sisanya mati — lihat 12) |

Tidak ada Redux/Context global selain `AuthContext` di dalam `AuthGuard`
(`src/components/security/AuthGuard.jsx:9`), yang menyediakan
`{ user, userData, role, loading }` lewat hook `useAuth()`.

## Alur data utama

### 1. Login → sesi → role

```mermaid
flowchart TD
    A[Login.jsx] --> B[authStore.login email/password]
    B --> C[signInWithEmailAndPassword + browserSessionPersistence]
    C --> D[getDoc users/uid → field role cadangan]
    D --> E[getIdTokenResult → claims.role]
    E --> F[navigate /Index]
    F --> G[AuthGuard: onAuthStateChanged → checkAuth]
    G --> H[AuthContext user/userData/role]
    H --> I{role admin?}
    I -->|ya| J[/admin/dashboard/]
    I -->|tidak| K[/Index/]
```

Role diambil dari custom claim (`authStore.getRole`), fallback ke field
`users.role`, fallback terakhir `"user"`.

### 2. Mulai ujian → kerja → submit

```mermaid
sequenceDiagram
    participant U as User (Quiz.jsx)
    participant API as Express API
    participant FS as Firestore

    U->>API: POST /exams/start (Bearer)
    API->>FS: users/{uid} cek bukan in_progress/completed
    API->>FS: update examStatus=in_progress, examStartTime, examEndTime (+15m), extraDeadline=null
    API-->>U: { examStartTime, examEndTime }
    U->>FS: getDoc users/{uid} (baca examEndTime/extraDeadline untuk timer)
    Note over U: 90 soal dari src/data/questions.json (lokal) + localStorage.temp_answers
    U->>API: POST /exams/submit { answers, force }
    API->>FS: transaksi: cek status, deadline, resultId unik
    API->>FS: set user_results/{uid}_{startMs} + update users.examStatus
    API-->>U: { resultId, report, topTraits, duration, status }
```

### 3. Operasi admin

```mermaid
flowchart LR
    A[ManageUser.jsx] --> B[adminService.createUser/editUser/deleteUser/resetProgress]
    B --> C[api.js POST/PATCH/DELETE + Bearer]
    C --> D[server/controllers/users.js]
    D --> E[server/services/users.js]
    E --> F[(Firestore users + Auth claims)]
    G[TestResult.jsx] --> H[setReview → PATCH /users/:uid/review]
```

Daftar user & hasil tes di panel admin **tidak** lewat REST: keduanya memakai
listener Firestore (`manageUser.getUsers`, `getUserResults`) yang diizinkan
`firestore.rules` untuk admin.

## Sumber data statis

| Data | Frontend | Backend |
|---|---|---|
| Soal 90 | `src/data/questions.json` via `fetchJson.getQuestions()` | `server/data/questions.json` (tidak dipakai submit; hanya dokumentasi/konsistensi) |
| Aturan skor 180 | `src/data/scoringRules.json` | `server/data/scoringRules.json` (dipakai `submitExam`) |
| Trait 20 | `src/data/traits.json` | `server/data/traits.json` (dipakai `generateReport`) |
| Aturan label | `src/data/analysisRules.json` | `server/data/analysisRules.json` (dipakai `generateReport`) |

`src/data/scoringRules.json` dan `server/data/scoringRules.json` sudah dicek:
isi identik (180 baris, 0 selisih pada `id|trait|code`). `questions.json` juga
identik (90 soal). Keduanya **disalin manual** — tidak ada skrip sinkronisasi.

## Peta dependensi yang perlu dijaga

1. **Scoring ada di dua tempat** — `src/utils/*.js` (tidak lagi diimpor) dan
   `server/lib/scoring.js` (aktif). Bila mengubah logika skor, hanya server yang
   berpengaruh ke hasil. Lihat 12-gap untuk usulan hapus/arsip.
2. **`server/lib/scoring.js` juga diduplikasi di `functions/lib/scoring.js`**
   (identik). Folder `functions/` tidak di-deploy (`firebase.json` hanya berisi
   `firestore` + `emulators`).
3. **`users.role` harus selalu sinkron dengan custom claim.** Setiap perubahan
   role di `server/services/users.js` melakukan dua operasi: `setCustomUserClaims`
   lalu `update` dokumen `users/{uid}`. Bila salah satu gagal, UI bisa
   menampilkan role berbeda dari otorisasi sebenarnya.
