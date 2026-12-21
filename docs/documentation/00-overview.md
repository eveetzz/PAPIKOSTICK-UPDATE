# Overview — PSI App (PAPI Kostick)

## Tujuan

Aplikasi ujian psikotes PAPI Kostick berbasis web. User mengerjakan 90 soal pilihan A/B dalam 15 menit, lalu sistem menghitung skor 20 trait dan menghasilkan laporan. Admin mengelola user, melihat hasil, membandingkan kandidat, dan mengekspor laporan PDF.

## Tech stack

| Lapisan | Teknologi |
|---|---|
| Framework | React 19 + Vite 7 |
| Routing | React Router DOM 7 |
| Styling | Tailwind CSS 4 (via `@tailwindcss/vite`) |
| Backend | Firebase Auth + Cloud Firestore |
| Email | EmailJS (`@emailjs/browser`) |
| Excel | `xlsx` |
| PDF | `@react-pdf/renderer`, `html-to-image` |
| Chart | Recharts, Chart.js |
| Notifikasi | SweetAlert2 |
| Bahasa | JavaScript (JSX), tanpa TypeScript |

## Cara jalan

```bash
npm install
npm run dev      # development server
npm run build    # build produksi ke dist/
npm run preview  # preview build
```

Tidak ada script `lint` di `package.json`.

## Environment variables

File `.env` (ditandai `.gitignore`) berisi:

| Variable | Fungsi |
|---|---|
| `VITE_FIREBASE_API_KEY` | Firebase Web API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Domain auth Firebase |
| `VITE_FIREBASE_PROJECT_ID` | Project ID Firebase |
| `VITE_FIREBASE_STORAGE_BUCKET` | Storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Sender ID |
| `VITE_FIREBASE_APP_ID` | App ID |
| `VITE_EMAILJS_SERVICE_ID` | EmailJS service |
| `VITE_EMAILJS_TEMPLATE_ID` | EmailJS template |
| `VITE_EMAILJS_PUBLIC_KEY` | EmailJS public key |

Semua dibaca di `src/firebase.js` dan `src/services/emailService.js`.

## Struktur folder

```
src/
├── auth/               # Login, Register
├── components/
│   ├── admin/          # AddUser, EditUser, DeleteUser, NavbarAdmin
│   ├── exam/           # FormQuestion, ResultScreen, TutorialOverlay
│   ├── export/         # PreviewPDF, UserReportPDF
│   ├── import/         # ImportUser, ImportPreview
│   ├── security/       # AuthGuard, ProtectedLayout, ExamGuard
│   └── test-results/   # ResultRow, ScoreRadar, CompareModal, compare-user/
├── data/               # questions.json, scoringRules.json, traits.json, analysisRules.json
├── pages/
│   ├── admin/          # AdminLayout, DashboardAdmin, ManageUser, TestResult, DetailTestResult
│   ├── Index.jsx
│   ├── Quiz.jsx
│   ├── InstructionScreen.jsx
│   └── TutorialScreen.jsx
├── services/           # fetchData, fetchJson, manageUser, getUserResults, importService, emailService, dataCharts
├── store/authStore.js  # Fungsi auth (register, login, googleLogin, logout, checkAuth)
├── utils/              # calculateScore, generateReport, getTopTraits, getDuration, formatDate, formatTime
├── App.jsx             # Routing
├── firebase.js         # Inisialisasi Firebase
└── main.jsx            # Entry point
```

## Daftar dokumentasi flow

| File | Flow |
|---|---|
| [01-autentikasi.md](./01-autentikasi.md) | Login, register, role, guard |
| [02-onboarding.md](./02-onboarding.md) | Tutorial, instruksi, mulai tes |
| [03-ujian.md](./03-ujian.md) | Pengerjaan soal, timer, submit |
| [04-scoring-analisis.md](./04-scoring-analisis.md) | Perhitungan skor & laporan |
| [05-manajemen-user.md](./05-manajemen-user.md) | CRUD user, import, kirim email |
| [06-hasil-tes-admin.md](./06-hasil-tes-admin.md) | Daftar hasil, detail, komparasi |
| [07-export-pdf.md](./07-export-pdf.md) | Ekspor laporan PDF |
| [08-dashboard-admin.md](./08-dashboard-admin.md) | Statistik dashboard admin |
| [09-firestore-migrasi.md](./09-firestore-migrasi.md) | Model data & migrasi schema |
| [10-progress.md](./10-progress.md) | Progress rencana backend Cloud Functions |

## Catatan arsitektur penting

- `user_results` adalah **dokumen independen**. Aplikasi **tidak** membaca status ujian dari koleksi ini. Status ujian (`examStatus`) dibaca dari dokumen `users`.
- Data soal, aturan skor, trait, dan aturan analisis dibaca dari file JSON lokal di `src/data/` melalui `src/services/fetchJson.js`, **bukan** dari Firestore.
- Firebase project aktif: `tugas-akhir-papikostick` (lihat `.env` dan `.firebaserc`).
