# Pemetaan Kebutuhan Fungsional → Implementasi

Tabel ini memetakan 14 kebutuhan fungsional ke kode yang berjalan di repo ini.
Nomor baris merujuk kondisi branch `rest-api` (commit terakhir `2ab3556`).

| # | Kebutuhan Fungsional | Status | Bukti kode | Penjelasan |
|---|---|---|---|---|
| 1 | Sistem dapat melakukan autentikasi pengguna berdasarkan peran | ✅ | `server/context.js:16`; `src/components/security/AuthGuard.jsx:17,24` | `verifyIdToken()` memvalidasi Firebase ID token; role diambil dari custom claim `role`, bukan field Firestore |
| 2 | Sistem dapat membedakan hak akses pengguna berdasarkan peran | ✅ | `server/lib/admin.js:6`; `server/services/exam.js:22`; `firestore.rules:23,30,45-51` | `requireAdmin` untuk aksi admin, `requireUser` menolak admin mengikuti ujian; Rules mengunci field sensitif `users` dan menolak tulis `user_results` dari client |
| 3 | Sistem memberikan hak kepada peran admin untuk melakukan pengelolaan data pengguna | ✅ | `server/services/users.js:11,39,83,102,118,138`; `server/index.js` route `/users` | 6 endpoint admin: `setAdminRole`, `createUser`, `editUser`, `deleteUser`, `resetProgress`, `setReview`; guard `ensureNotLastAdmin()` |
| 4 | Sistem dapat melakukan proses skoring secara otomatis berdasarkan standar yang digunakan oleh Universitas | ✅ | `server/services/exam.js:109-110`; `server/lib/scoring.js:14`; `server/data/{scoringRules,traits,analysisRules}.json` | `calculateScore` (20 trait PAPI Kostick) + `generateReport` berjalan di server saat submit, bukan di client |
| 5 | Sistem dapat mengatur waktu sesuai dengan standar tes yang dilaksanakan di Universitas | ✅ | `server/services/exam.js:145-165`; `src/pages/Quiz.jsx:49-76` | `startExam` menetapkan `examStartTime`, `examEndTime = now + 15 menit`, `extraDeadline: null`; timer client membaca deadline dari `users` |
| 6 | Sistem dapat memberikan waktu tambahan kepada pengguna ketika waktu tes telah habis | ✅ | `server/services/exam.js:63-79`; `src/pages/Quiz.jsx:117-141` | `requestExtraTime` memberi +5 menit dari saat dipanggil, hanya sekali, hanya saat `in_progress`; `Quiz.jsx` memanggilnya otomatis saat waktu utama habis |
| 7 | Sistem dapat mengumpulkan hasil jawaban peserta dengan format yang sesuai dengan standar yang digunakan | ✅ | `server/services/exam.js:40-61,85`; `src/pages/Quiz.jsx:205` | `validateAnswers` memastikan tepat 90 jawaban (atau `<90` untuk `force`), key `1..90`, nilai `a`/`b`; disimpan ke `user_results` |
| 8 | Sistem dapat menyediakan struktur data hasil tes yang sesuai untuk dilakukan visualisasi di sisi antarmuka | ✅ | `server/services/exam.js:109-127`; `src/services/manageUser.js:15-28`; `src/components/test-results/ScoreRadar.jsx:41-47`; `CompareModal.jsx:9-27` | `submitExam` menulis `report` (`{category, trait, description, score}`), `topTraits`, `duration`, `answers`, `submittedAt` ke `user_results`; dibaca client lewat `onSnapshot` lalu divisualisasikan |
| 9 | Sistem dapat menyediakan struktur data yang sesuai terkait informasi peserta tes, status pelaksanaan tes untuk digunakan sebagai data tampilan di sisi antarmuka | ✅ | `server/services/users.js:39-80`; `server/services/exam.js:145-165`; `src/services/manageUser.js:4-13`; `src/pages/admin/DashboardAdmin.jsx:36-73` | Field `users`: `displayName`, `email`, `role`, `position`, `company`, `examStatus`, `examStartTime`, `examEndTime`, `extraDeadline`, `hasReviewed`, `emailSentAt`; dibaca real-time untuk dashboard & tabel |
| 10 | Sistem dapat mengirimkan data kredensial pengguna secara otomatis via email | ✅ | `server/services/mail.js:8-49`; `server/lib/mailer.js`; `src/services/emailService.js` | `POST /emails/exam` membaca `password` dari `users`, kirim via EmailJS REST memakai `accessToken` (`EMAILJS_PRIVATE_KEY`), tulis `emailSentAt` |
| 11 | Sistem dapat memasukkan data pengguna dalam jumlah banyak | ✅ | `src/components/import/ImportUser.jsx`; `src/components/import/ImportPreview.jsx:18-47`; `src/services/importService.js` | Upload Excel `.xlsx`, preview + cek duplikat (`where("email","in",...)`), generate password, lalu loop `createUser` → `POST /users` per baris (validasi server sama seperti tambah user tunggal) |
| 12 | Sistem dapat mengatur ulang status dan histori tes pengguna untuk bisa dilakukannya tes ulang | ✅ | `server/services/users.js:118-136`; `server/lib/admin.js:36-43` | `resetProgress` men-null-kan 6 field `users` (`examStatus:"-"`, `examStartTime`, `examEndTime`, `extraDeadline`, `emailSentAt`, `hasReviewed:false`) + `deleteResultsForUid`; Auth & kredensial tetap |
| 13 | Sistem dapat memberikan informasi terkait status hasil tes untuk keperluan peninjauan hasil tes | ✅ | `server/services/users.js:138-149`; `server/services/exam.js:119,147`; `src/pages/admin/TestResult.jsx:103,128-130` | `examStatus` (`completed`/`uncompleted`) + `hasReviewed` di `users`; `PATCH /users/:uid/review`; filter Pending/Reviewed di daftar hasil |
| 14 | Sistem dapat menyediakan struktur data yang sesuai berupa hasil tes beserta identitas peserta untuk proses ekstraksi data kedalam bentuk PDF untuk proses interpretasi lebih lanjut oleh Assessor | ✅ | `server/services/exam.js:109-127`; `server/services/users.js:66-79`; `src/components/export/UserReportPDF.jsx:17,253,295,307,349`; `src/components/exam/ResultScreen.jsx:50-55` | Data hasil (`report`, `topTraits`, `duration`, `submittedAt`) + identitas (`displayName`, `email`) tersedia dalam satu alur tampilan; `UserReportPDF` merender keduanya + chart radar menjadi PDF untuk Assessor |

## Catatan arsitektur

1. **Pengiriman data visualisasi (#8, #9, #13, #14)** memakai Firestore `onSnapshot`
   (`src/services/manageUser.js`), **bukan endpoint REST**. Server menyediakan
   **struktur data** lewat penulisan tervalidasi di `submitExam` / `createUser` /
   `startExam` / `setReview`, dan `firestore.rules` mencegah client merusaknya.
2. **Validasi di awal** terjadi di server sebelum data tersimpan:
   `validateAnswers` (#4, #7, #8), `createUser` (#3, #9, #11),
   `requireUser`/`requireAdmin` + `verifyIdToken` (#1, #2),
   dan pengecekan duplikat `user_results` dalam transaksi (#7, #12).
3. **Bulk import (#11)** berjalan berurutan per baris dari frontend memanggil
   `POST /users`. Setiap baris tetap melalui validasi dan pembuatan akun yang
   sama dengan tambah user tunggal. Tidak atomik: gagal di tengah tidak
   me-rollback baris sebelumnya.
4. **Durasi 15 menit (#5)** adalah konstanta di
   `server/services/exam.js:154`; kesesuaian dengan standar UPJ mengikuti
   ketentuan yang berlaku di institusi.

## Hubungan dengan dokumentasi lain

- Referensi 11 endpoint REST: [`11-api-reference.md`](./11-api-reference.md)
- Collection Postman (10 poin langsung teruji, #8/#9 dibuktikan lewat 404 +
  browser, #11/#14 lewat UI): [`../postman/psi-api.postman_collection.json`](../postman/psi-api.postman_collection.json)
- Non-fungsional NF-01..NF-06: [`10-progress.md`](./10-progress.md) dan
  [`phase/`](./phase/)
