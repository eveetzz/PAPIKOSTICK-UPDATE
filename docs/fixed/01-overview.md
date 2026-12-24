# 01 — Overview

## Tujuan aplikasi

Aplikasi ujian psikotes **PAPI Kostick** berbasis web untuk rekrutmen/asesmen
HRD UPJ (Jaya Assessment Center).

- Kandidat (role `user`) login, melihat tutorial, mengerjakan **90 soal pilihan
  A/B dalam 15 menit**, lalu jawaban dikirim ke server.
- Server menghitung **20 skor trait**, label analisis, interpretasi, dan
  `topTraits` (3 tertinggi).
- Admin (role `admin`) mengelola akun, mengirim email berisi password ujian,
  melihat hasil, membandingkan kandidat, dan mengekspor laporan PDF.

## Tech stack

| Lapisan | Teknologi | Versi (package.json) |
|---|---|---|
| UI | React + React Router DOM | 19.1.1 / 7.9.5 |
| Build | Vite + `@vitejs/plugin-react` | 7.1.7 |
| Styling | Tailwind CSS via `@tailwindcss/vite` | 4.1.16 |
| Backend REST | Node + Express + `cors` | express 4.21.2 |
| Auth & DB | Firebase Auth + Cloud Firestore (client) | `firebase` 12.4.0 |
| Admin SDK | `firebase-admin` | 13.6.0 (`server/`), 14.6.0 (root devDep) |
| Email | EmailJS REST API (server-side, `access_token`) | — |
| PDF | `@react-pdf/renderer` + `html-to-image` | 4.5.1 / 1.11.13 |
| Grafik | Recharts, Chart.js | 3.6.0 / 4.5.1 |
| Excel import | `xlsx` | 0.18.5 |
| Notifikasi | SweetAlert2 (`sweetalert2-react-content`) | 11.26.x |
| Tanggal | `date-fns` | 4.1.0 |
| Bahasa | JavaScript (JSX), tanpa TypeScript | — |

Tidak ada konfigurasi ESLint di repo (`eslint.config.js` tidak ada) dan tidak
ada `npm run lint`. Build produksi sudah diverifikasi: `npm run build` sukses
(3420 modul, 17.7 detik).

## Fitur per peran

| Peran | Fitur |
|---|---|
| Publik (belum login) | `/Login`, `/Register` |
| `user` | `/Index` (beranda + mulai tes), `/Tutorial`, `/Quiz`, hasil akhir (`ResultScreen`) |
| `admin` | `/admin/dashboard`, `/admin/manage-user`, `/admin/test-result`, detail hasil, komparasi, ekspor PDF |

## Cara menjalankan (lokal)

```bash
npm install

# Terminal 1 — backend REST
cd server && npm install && npm start     # http://localhost:3001

# Terminal 2 — frontend Vite
npm run dev                               # http://localhost:5173
```

| Script `package.json` | Fungsi |
|---|---|
| `dev` | Vite dev server |
| `build` | Build produksi ke `dist/` |
| `preview` | Preview hasil build |
| `predeploy` / `deploy` | `gh-pages -d dist` (deploy ke GitHub Pages) |
| `backfill:claims` | `node scripts/backfill-admin-claims.js` — set custom claim `role=admin` untuk semua user Firestore ber-role admin |

Script khusus `server/package.json`: `start` / `dev` → `node index.js`
(port dari `PORT`, default 3001).

## Struktur folder (ringkas)

```text
src/                  # SPA React
  auth/               # Login, Register
  components/
    admin/            # AddUser, EditUser, DeleteUser, NavbarAdmin
    exam/             # FormQuestion, ResultScreen, TutorialOverlay
    export/           # PreviewPDF, UserReportPDF
    import/           # ImportUser, ImportPreview
    security/         # AuthGuard, ProtectedLayout, ExamGuard
    test-results/     # ResultRow, ScoreRadar, CompareModal, compare-user/
    *.jsx             # Navbar, Footer, Sidebar, Timer, Pagination, LoadingSpinner, Logout
  data/               # questions, scoringRules, traits, analysisRules (.json)
  pages/              # Index, TutorialScreen, InstructionScreen, Quiz
  pages/admin/        # AdminLayout, DashboardAdmin, ManageUser, TestResult, DetailTestResult
  services/           # api, adminService, examService, emailService, fetchJson,
                      # fetchData, manageUser, getUserResults, importService
  store/authStore.js  # register, login, googleLogin, logout, checkAuth, getRole
  utils/              # formatDate, formatTime, beepSound (+ 4 file tidak terpakai)
server/               # REST API Express + Admin SDK
  controllers/        # users, exams, emails
  services/           # users, exam, mail
  lib/                # firebase, admin, errors, scoring, mailer
  data/               # salinan soal/scoring/traits/analysis (.json)
functions/            # arsip Cloud Functions v1 (tidak dipakai lagi)
scripts/              # backfill-admin-claims.js
config/               # arsip data format lama (tidak dipakai)
docs/                 # dokumentasi
```

## Prinsip desain yang berlaku saat ini

1. **Semua penulisan data penting lewat server.** Submit ujian, CRUD user,
   reset progres, kirim email memakai REST API dengan Bearer ID token. Client
   hanya menulis dokumen `users/{uid}` saat registrasi mandiri.
2. **Role dipegang custom claim** (`request.auth.token.role`), bukan field
   Firestore. Field `users.role` tetap ada sebagai cermin untuk tampilan.
3. **Soal, aturan skor, trait, aturan analisis dibaca dari JSON statis** — di
   frontend `src/data/*.json` lewat `fetchJson.js` — baru `getQuestions` yang dipakai;
   `getScoringRules`/`getTraits`/`getAnalysisRules` diekspor tapi belum ada
   pemanggil), di server `server/data/*.json`.
   Koleksi Firestore `questions` / `scoring_rules` / `traitDefinitions` tidak
   dipakai runtime.
4. **Hasil tes adalah dokumen independen** di `user_results`; status ujian
   dibaca dari `users.examStatus`, bukan dari `user_results`.
