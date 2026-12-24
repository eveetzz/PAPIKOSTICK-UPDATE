# 12 — Gap, Dead Code, dan Known Issues (Terverifikasi)

Semua item di bawah dicek langsung ke kode commit `2ab3556`.

## A. Selisih dokumen lama vs kode aktual

| # | Klaim lama | Kenyataan sekarang | Bukti |
|---|---|---|---|
| A1 | Submit ujian memakai `saveResult` + `updateExamStatus` + `calculateScore` di client (`docs/documentation/03-ujian.md:85-88`, `04-scoring-analisis.md:45-47` merujuk `calculateScore.js:3`) | Client memanggil `POST /exams/submit`; seluruh perhitungan skor, laporan, topTraits, dan penulisan hasil terjadi di server (`server/lib/scoring.js`) | `src/pages/Quiz.jsx:205-208`, `server/services/exam.js:109-133` |
| A2 | `docs/documentation/*.md` dapat dibaca normal | Seluruh file lama rusak encoding-nya: em dash dan panah berubah menjadi rangkaian byte salah/replacement char (U+FFFD) | diperiksa pada seluruh berkas `docs/documentation/*.md` |
| A3 | `.github/copilot-instructions.md` menyebut rute `/pages/Home`, Home masih placeholder, `npm run lint`, `eslint.config.js` ada | Rute sekarang `/Index`, `/admin/*`; tidak ada `eslint.config.js`; `package.json` tidak punya script `lint` | `src/App.jsx:24-51`, `package.json:6-13` |
| A4 | Dokumen lama: data soal/scoring ada di koleksi Firestore `questions`/`scoring_rules` | Sumber aktif adalah file JSON statis di `src/data/` dan `server/data/`; koleksi Firestore ditolak rules | `src/services/fetchJson.js`, `firestore.rules:57-59` |

## B. Dead code yang masih ada di repo

| File | Kondisi | Dipakai? |
|---|---|---|
| `src/utils/calculateScore.js` | logika skor sisi klien | tidak diimpor siapa pun |
| `src/utils/generateReport.js` | logika laporan sisi klien | tidak |
| `src/utils/getTopTraits.js` | logika top traits sisi klien | tidak |
| `src/utils/getDuration.js` | durasi sisi klien | tidak |
| `src/utils/calcuateResult.js` | memanggil `generateReport`/`getDuration`/`./interpretationService` (file `interpretationService` **tidak ada**) | tidak |
| `src/utils/timer.js` | Timer berbasis `localStorage`, mengembalikan `timeLeft, clearTimeout` (ekspresi koma, bukan JSX) | tidak; Timer aktif ada di `src/components/Timer.jsx` |
| `src/services/fetchData.js` | `fetchQuestions/fetchScoringRules/fetchScoringKey/fetchAnalysisRules/fetchTraits/saveResult/updateExamStatus/startExam` — sisa alur lama | hanya `getDisplayReport` (`fetchData.js:127-136`) yang diimpor |
| `src/services/getUserResults.js` | `getCategory` dipakai; `getScores` & `getTraits` tidak | `getTraits` punya bug `results.Map(...)` (`getUserResults.js:33`, harusnya `map`) |
| `src/services/dataCharts.js` | tidak diimpor | tidak |
| `src/components/test-results/compare-user/TraitSection.jsx` | tidak diimpor | tidak |
| `functions/` (10 callable di `functions/index.js`, `lib/`, `data/`, `test/`) | arsip Cloud Functions; tidak ada `functions` block di `firebase.json` | tidak |
| `config/questions1.json`, `config/scoringRules.json`, `config/meta.json`, `papi_scoring_rules.json`, `questionsCode.json` | data format lama | tidak |

Catatan dead code yang masih hidup: `src/utils/beepSound.js` dipakai `Timer.jsx:2`;
`src/utils/formatTime.js` dipakai `Timer.jsx:3`; `src/utils/formatDate.js` dipakai
`ResultRow.jsx:3`, `DetailTestResult.jsx:3`, `TestResult.jsx:21`.

## C. Bug yang berpotensi muncul saat runtime

| # | Lokasi | Masalah | Dampak |
|---|---|---|---|
| C1 | `src/auth/Register.jsx:17-19` | `catch` memanggil `setError` yang tidak pernah dideklarasikan; `register()` (`authStore.js:45-47`) menelan error dan mengembalikan `{success:false}`, sehingga `handleRegister` tidak memeriksa hasilnya | registrasi gagal (mis. email sudah dipakai) tetap `navigate("/auth/Login")` tanpa pesan error; bila `register` benar-benar melempar, `catch` justru melempar `ReferenceError` |
| C2 | `src/auth/Register.jsx:16,110` | `navigate("/auth/Login")` dan `navigate("/auth/login")` | tidak ada rute berprefiks `/auth` → jatuh ke fallback `*` → `/` → `AuthGuard` → `/Login`; navigasi bergantung pada dua lapis redirect. Halaman `/Register` juga tidak punya link dari `/Login` (hanya bisa diakses via URL) |
| C3 | `src/auth/Login.jsx:28-37` | `handleLoginWithGoogle = async () => { e.preventDefault(); ... }` — `e` tidak ada; handler ini juga **tidak dipasang** ke elemen mana pun (tidak ada tombol Google di JSX) | dead code; bila nanti dipasang ke tombol, langsung melempar `ReferenceError` sebelum `googleLogin()` terpanggil |
| C4 | `src/auth/Login.jsx:33` | admin diarahkan ke `/Index` setelah login | `/Index` butuh role `user` → `ProtectedLayout` → `Navigate to="/"` → `AuthGuard` → `/admin/dashboard`; jalan tapi berantai |
| C5 | `src/components/security/ExamGuard.jsx:14,24,35` | navigasi ke `/login` dan `/index` (huruf kecil) padahal rute `/Login`, `/Index` | React Router v7 mencocokkan path secara case-insensitive, jadi umumnya tetap mendarat; tetap tidak konsisten. `/login` tidak punya guard role, sehingga `AuthGuard` yang menembak `/Login` lebih dulu |
| C6 | `src/components/ExamGuard` | tidak memeriksa `extraDeadline`; tidak menangani `uncompleted` | user dengan waktu tambahan yang refresh setelah `examEndTime` lewat dikeluarkan dari `/Quiz`; user `uncompleted` tetap bisa masuk |
| C7 | `src/components/exam/FormQuestion.jsx:3-4` | import `"../timer"` dan `"../sidebar"` huruf kecil, file aktual `Timer.jsx`/`Sidebar.jsx` | Windows: lolos; filesystem case-sensitive (Linux/CI): build gagal |
| C8 | `src/pages/admin/ManageUser.jsx:23` | import `DeleteUser` dari `"../../components/admin/deleteUser"`, file aktual `DeleteUser.jsx` | sama seperti C7 (case-only mismatch) |
| C9 | `src/services/getUserResults.js:33` | `results.Map` (bukan `map`) | `getTraits` akan gagal; saat ini tidak dipanggil |
| C10 | `src/pages/Quiz.jsx:52` | `getDoc(doc(db, "users", auth.currentUser.uid))` tanpa cek `auth.currentUser` | bila sesi hilang sebelum mount, `TypeError`; tertutup catch (`Quiz.jsx:69-71`) sehingga timer tidak pernah diset (ujian tanpa batas waktu di UI) |
| C11 | `src/pages/Quiz.jsx:168` | timer tambahan memanggil submit dengan `{ forceSubmit: true, status: "uncompleted" }`, tetapi `status` tidak pernah dibaca (`Quiz.jsx:182`) | status akhir tetap dihitung server dari jumlah jawaban; benar untuk kasus ini, tetapi parameter `status` menyesatkan saat membaca kode |

## D. Data & konsistensi scoring

| # | Masalah | Lokasi data | Dampak |
|---|---|---|---|
| D1 | Soal 81 hanya punya aturan untuk opsi A, dua-duanya (G dan L); opsi B tidak ada aturan | `src/data/scoringRules.json` | memilih B tidak menambah skor; trait maksimum tetap 9 karena tiap trait selalu punya 9 aturan |
| D2 | `traits.G.interpretations` tidak menutup skor 0-2 dan 8-9 | `src/data/traits.json` | `interpretation` = `"-"` |
| D3 | `traits.T` tidak menutup 7-9; `traits.V` tidak menutup 8-9 | `src/data/traits.json` | `interpretation` = `"-"` |
| D4 | `traits.X` item ke-3 memakai key `"msx"` alih-alih `"max"` | `src/data/traits.json` | skor 4-5 tidak terpetakan |
| D5 | Rentang tumpang tindih: G, N (4 dan 6), T, V, X, Z | `src/data/traits.json` | `generateReport` memakai `.find()` sehingga selalu ambil item pertama; hasil deterministik tapi bisa mengejutkan |
| D6 | `src/data/*.json` = `server/data/*.json` disalin manual; `functions/data/*` juga | — | perubahan data harus diulang di 3 tempat agar konsisten |
| D7 | Aturan skor terduplikasi: `server/lib/scoring.js` vs `functions/lib/scoring.js` | — | perbaikan logika harus disamakan manual |

Detail anomali D1–D5 beserta rentang lengkap ada di
[appendix/scoring-table.md](./appendix/scoring-table.md) bagian A.4.

## E. Celah keamanan / konsistensi otorisasi

| # | Temuan | Dampak | Rekomendasi |
|---|---|---|---|
| E1 | `users.password` disimpan plaintext | siapa pun dengan akses baca Firestore (owner sendiri / admin) melihat password; bocornya Firestore = bocornya kredensial awal | pakai `generatePasswordResetLink` atau reset password via Admin SDK; minimal tandai password sebagai sementara |
| E2 | `firestore.rules` memberi admin `update` penuh pada `users/{uid}` (tanpa batasan field) | admin lewat SDK client bisa menurunkan/menghapus admin terakhir tanpa melewati `ensureNotLastAdmin` (proteksi hanya di REST) | batasi field yang boleh diubah admin lewat rules, atau wajibkan perubahan role lewat server |
| E3 | `setAdminRole` hanya memeriksa "admin terakhir" saat menurunkan diri sendiri (`server/services/users.js:23-33`) | konsisten pada praktiknya (jika target admin lain, berarti ≥ 2 admin), tapi tidak dijaga eksplisit | panggil `ensureNotLastAdmin` tanpa kondisi |
| E4 | Registrasi mandiri hanya butuh `role == "user"`; tidak ada validasi domain email | siapa pun bisa mendaftar dan mendapat akses ujian | validasi domain / enable/disable user di Auth |
| E5 | Token tidak di-refresh otomatis setelah role berubah | UI bisa menampilkan role lama sampai re-login | panggil `refreshMyToken()` setelah perubahan role |
| E6 | `googleLogin` tidak membuat dokumen `users/{uid}` | login Google berujung `userData === null` dan `404` di `startExam` | buat dokumen `users/{uid}` bila belum ada (dengan `role: "user"`) |

## F. Batasan operasional

| # | Hal | Keterangan |
|---|---|---|
| F1 | `POST /emails/exam` maks 50 uid dan loop tanpa jeda | rate limit EmailJS ±1/detik → sebagian bisa gagal; UI tidak memotong pilihan > 50 sehingga server menjawab `400` |
| F2 | Error non-`HttpsError` → `500` | pesan asli `firebase-admin` bocor ke klien; `editUser` dengan email duplikat mengembalikan 500, bukan 409 |
| F3 | CORS origin tak diizinkan → `500` | browser melihat 500, bukan 403 |
| F4 | `extraDeadline` disimpan sebagai number ms, sementara `examStartTime`/`examEndTime` sebagai Timestamp | kode pembaca sudah menangani keduanya (`toMillis` di server, `?.toDate` di klien); tipe tak konsisten |
| F5 | `DashboardAdmin` "Tes Bulan Ini" hanya membandingkan bulan | data tahun lain ikut terhitung (`DashboardAdmin.jsx:51-57`) |
| F6 | `DashboardAdmin` "Aktivitas Terbaru" memeriksa `res.examStatus` pada dokumen `user_results` | field tidak ada → label selalu "Menyelesaikan tes" (`DashboardAdmin.jsx:83-85`) |
| F7 | Tagihan "Pending Review" memakai `users.hasReviewed`, tidak ada di dokumen lama hasil migrasi | dokumen lama tanpa `hasReviewed` tidak dihitung pending (`=== false`) |
| F8 | `vite.config.js` tidak punya `base` sementara `homepage` menunjuk subpath `gh-pages` | aset build memakai `/assets/...` absolut; **perlu verifikasi** apakah deploy subpath bekerja |
| F9 | CRUD user lewat REST tidak atomik (Auth → Firestore, atau hasil → user → Auth) | kegagalan di tengah meninggalkan state setengah jadi, tanpa rollback |
| F10 | Tidak ada test otomatis untuk `server/` | `functions/test/run.js` menguji callable lama + rules; tidak dijalankan CI |

## G. Item yang belum bisa diverifikasi dari repo

- Konfigurasi hosting produksi (Render) dan isi `FIREBASE_SERVICE_ACCOUNT`,
  `ALLOWED_ORIGIN` di sana.
- Paket Firebase project (`Spark` vs `Blaze`) — memengaruhi apakah `functions/`
  bisa di-deploy kembali.
- Apakah `npm run deploy` (gh-pages) masih jalur rilis yang dipakai.

## H. Prioritas perbaikan yang disarankan

1. **C1** — registrasi gagal tanpa pesan error; `setError` tidak ada dan
   `register()` tidak memeriksa `{success:false}`.
2. **C6** — user dengan waktu tambahan bisa terkunci dari `/Quiz` setelah
   refresh.
3. **E1** — hentikan penyimpanan password plaintext.
4. **D1–D5** — rapikan `traits.json` dan aturan soal 81, lalu generate ulang
   lampiran (`node docs/fixed/appendix/generate-scoring-table.js`).
5. **C7, C8** — perbaiki kapitalisasi import agar build tidak bergantung OS.
6. **A2/A3** — arsipkan `docs/documentation/` dan perbarui
   `.github/copilot-instructions.md` (atau hapus).
7. **B** — hapus/arsipkan dead code (`src/utils/*` lama, `fetchData` sisa,
   `functions/`, `config/`) agar tidak ada dua sumber logika.
