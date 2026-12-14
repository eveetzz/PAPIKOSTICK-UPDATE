# CHANGE_LOG.md — Daftar Perubahan Implementasi

## 1. Tujuan

Mencatat setiap berkas yang ditambah, diubah, dipindah, atau dihapus pada pekerjaan implementasi API, beserta alasannya. Dokumen ini menjadi jejak perubahan untuk Bab IV dan untuk tinjauan pembimbing.

## 2. Ruang lingkup

Mencakup seluruh perubahan di repository `psi-app` pada pekerjaan ini. Tidak mencakup perubahan konfigurasi Firebase Console yang dilakukan di luar repository.

## 3. Berkas baru

| Berkas | Isi | Alasan |
| --- | --- | --- |
| `shared/scoring/calculateScore.js` | Skor 20 dimensi | Sumber tunggal algoritma |
| `shared/scoring/generateReport.js` | Label dan interpretasi | Sumber tunggal |
| `shared/scoring/getTopTraits.js` | Tiga dimensi dominan | Sumber tunggal |
| `shared/scoring/index.js` | Ekspor bersama | Memudahkan impor |
| `shared/scoring/data/questions.json` | 90 soal | Dipindah dari `src/data` |
| `shared/scoring/data/scoringRules.json` | 180 aturan | Dipindah dari `src/data` |
| `shared/scoring/data/traits.json` | 20 dimensi | Dipindah dari `src/data` |
| `shared/scoring/data/analysisRules.json` | 2 label | Dipindah dari `src/data` |
| `server/package.json` | Dependensi server | Fondasi API |
| `server/.env.example` | Contoh environment | Panduan konfigurasi |
| `server/.gitignore` | Abaikan rahasia | Mencegah kebocoran |
| `server/README.md` | Panduan server | Orientasi |
| `server/postman/psi-api.postman_collection.json` | 22 request | Alat uji manual |
| `server/src/server.js` | Titik masuk | Menjalankan server |
| `server/src/app.js` | Rakitan Express | Pemisahan dari titik masuk |
| `server/src/config/env.js` | Pembacaan environment | Konfigurasi terpusat |
| `server/src/config/firebase.js` | Firebase Admin SDK | Akses server |
| `server/src/config/scoring.js` | Pemuat data skoring | Versi konfigurasi |
| `server/src/middleware/auth.js` | Verifikasi token dan peran | Keamanan |
| `server/src/middleware/validate.js` | Validasi Zod | Validasi masukan |
| `server/src/middleware/errorHandler.js` | Format galat | Konsistensi |
| `server/src/routes/authRoutes.js` | 2 endpoint | Profil |
| `server/src/routes/candidateRoutes.js` | 9 endpoint | Kandidat |
| `server/src/routes/examRoutes.js` | 5 endpoint | Ujian |
| `server/src/routes/resultRoutes.js` | 4 endpoint | Hasil |
| `server/src/routes/auditRoutes.js` | 1 endpoint | Audit |
| `server/src/services/candidateService.js` | Logika kandidat | Pemisahan lapisan |
| `server/src/services/examService.js` | Logika ujian dan skoring | Inti |
| `server/src/services/resultService.js` | Logika hasil | Baca dan komparasi |
| `server/src/services/emailService.js` | Undangan | Email di server |
| `server/src/services/auditService.js` | Log audit | Ketertelusuran |
| `server/src/utils/AppError.js` | Kelas galat | Konsistensi |
| `server/src/utils/http.js` | Pembantu response | Konsistensi |
| `server/tests/scoring.test.js` | 12 uji | Bukti pengujian mesin skoring |
| `server/tests/api.test.js` | 6 uji | Bukti pengujian lapisan HTTP |
| `server/postman/psi-api.postman_collection.json` | 22 request | Koleksi uji manual |
| `src/services/apiClient.js` | Klien HTTP | Satu jalur ke API |
| `firestore.rules` | Aturan keamanan | Tolak tulis dari klien |
| `.env.example` | Contoh env klien | Panduan konfigurasi |
| `docs/documentation/*.md` | 24 dokumen | Dokumentasi lengkap |

## 4. Berkas yang diubah

| Berkas | Perubahan | Alasan |
| --- | --- | --- |
| `src/services/fetchData.js` | Ditulis ulang: 3 fungsi jadi pemanggil API, pembaca Firestore mati dihapus | Tulis lewat API |
| `src/services/manageUser.js` | Ditulis ulang: penulisan lewat API, pembacaan tetap `onSnapshot` | Tulis lewat API |
| `src/services/emailService.js` | Ditulis ulang: memanggil `POST /candidates/invite` | Email di server |
| `src/services/importService.js` | `checkExistingUsers` memanggil API | Query di server |
| `src/store/authStore.js` | `register` dan `googleLogin` memanggil `sync-profile`; impor Firestore dikurangi | Profil konsisten |
| `src/services/fetchJson.js` | Jalur impor JSON diarahkan ke `shared/scoring/data` | Data dipindah |
| `src/utils/calculateScore.js` | Menjadi re-export | Sumber tunggal |
| `src/utils/generateReport.js` | Menjadi re-export | Sumber tunggal |
| `src/utils/getTopTraits.js` | Menjadi re-export | Sumber tunggal |
| `vite.config.js` | Tambah alias `@shared` | Impor modul bersama |
| `firebase.json` | Tambah blok `firestore` | Rujukan aturan |
| `package.json` | Tambah `type: module` dan 4 skrip | Menjalankan server dan uji |

## 5. Berkas yang dipindah

| Dari | Ke | Alasan |
| --- | --- | --- |
| `src/data/questions.json` | `shared/scoring/data/questions.json` | Dipakai klien dan server |
| `src/data/scoringRules.json` | `shared/scoring/data/scoringRules.json` | Sama |
| `src/data/traits.json` | `shared/scoring/data/traits.json` | Sama |
| `src/data/analysisRules.json` | `shared/scoring/data/analysisRules.json` | Sama |
| `docs/thesis-documentation/*.md` | `docs/documentation/*.md` | Satu lokasi dokumentasi |

## 6. Berkas yang dihapus

| Berkas | Alasan |
| --- | --- |
| `src/data/` (folder, setelah pemindahan) | Tidak ada lagi berkas aktif |
| `docs/thesis-documentation/` (folder) | Digabung ke `docs/documentation/` |

Berkas `config/questions1.json`, `config/scoringRules.json`, `config/meta.json`, `papi_scoring_rules.json`, `questionsCode.json`, dan `importService.json` **tidak dihapus** karena di luar cakupan pekerjaan ini. Berkas tersebut tidak diimpor aplikasi.

## 7. Berkas yang sengaja tidak diubah

| Berkas | Alasan |
| --- | --- |
| `src/pages/**` | Alur pengguna dan admin dijaga tetap |
| `src/components/**` | Sama |
| `src/auth/Login.jsx`, `Register.jsx` | Memakai `authStore` yang signature-nya tetap |
| `src/utils/calcuateResult.js` | Tidak aktif, di luar cakupan |
| `functions/index.js` | Cloud Function tidak dipakai; dibiarkan sebagai catatan |
| `src/firebase.js` | Konfigurasi klien tetap |

## 8. Perubahan skema data

| Koleksi | Perubahan |
| --- | --- |
| `users` | Field `password` tidak lagi ditulis. Tambah `hasReviewed`, `createdBy`, `updatedAt`, `reviewedBy`, `reviewedAt` |
| `user_results` | Tambah `status`, `sessionId`, `scoringVersion`, `answeredCount`, `totalQuestions` |
| `exam_sessions` | Koleksi baru |
| `user_credentials` | Koleksi baru, tertutup untuk klien |
| `audit_logs` | Koleksi baru |

## 9. Urutan perubahan yang disarankan saat meninjau

1. `shared/scoring/` dan `server/tests/` - pastikan 18 uji lulus.
2. `server/src/config/`, `middleware/`, `utils/` — fondasi.
3. `server/src/services/` — logika.
4. `server/src/routes/`, `app.js`, `server.js` — rakitan.
5. `src/services/apiClient.js` dan lima layanan klien.
6. `firestore.rules`, `firebase.json`, `vite.config.js`, `package.json`.
7. `docs/documentation/`.

## 10. Keterbatasan

1. Perubahan belum di-commit ke Git.
2. Aturan Firestore belum diterapkan ke proyek Firebase.
3. Belum ada perubahan pada konfigurasi Firebase Console.
4. Data lama dengan `users.password` belum dibersihkan.
