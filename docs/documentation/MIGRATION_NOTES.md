# MIGRATION_NOTES.md — Catatan Migrasi Klien ke API

## 1. Tujuan

Mendokumentasikan perubahan pada setiap berkas layanan klien, alasan perubahan, dan cara mempertahankan kompatibilitas agar komponen UI tidak perlu diubah.

## 2. Ruang lingkup

Mencakup lima berkas layanan yang berubah, satu berkas baru, dan pemindahan modul skoring. Tidak mencakup komponen UI karena tidak ada yang diubah.

## 3. Prinsip migrasi

1. **Signature dipertahankan.** Nama fungsi, urutan argumen, dan bentuk nilai balik lama tetap diterima.
2. **Perubahan berhenti di lapisan layanan.** Komponen memanggil fungsi yang sama.
3. **Pembacaan tetap di klien.** Hanya penulisan yang dipindah ke API.
4. **Galat diteruskan.** Fungsi yang dulu menelan galat kini mengembalikan `{ success: false, error }`.

## 4. Ringkasan perubahan

| Berkas | Jenis perubahan | Pemanggil yang terpengaruh |
| --- | --- | --- |
| `src/services/apiClient.js` | Baru | Tidak langsung |
| `src/services/fetchData.js` | Ditulis ulang | `Index.jsx`, `Quiz.jsx`, `UserReportPDF.jsx`, `DetailTestResult.jsx` |
| `src/services/manageUser.js` | Ditulis ulang | `ManageUser.jsx`, `DashboardAdmin.jsx`, `TestResult.jsx`, `DetailTestResult.jsx`, `ImportUser.jsx` |
| `src/services/emailService.js` | Ditulis ulang | `ManageUser.jsx` |
| `src/services/importService.js` | Sebagian ditulis ulang | `ImportUser.jsx`, `ImportPreview.jsx` |
| `src/store/authStore.js` | Sebagian diubah | `Login.jsx`, `Register.jsx`, `AuthGuard.jsx`, `Navbar.jsx`, `Logout.jsx` |
| `src/services/fetchJson.js` | Jalur impor diubah | `Quiz.jsx` |
| `src/utils/calculateScore.js`, `generateReport.js`, `getTopTraits.js` | Menjadi re-export | `Quiz.jsx` |

## 5. Detail per berkas

### 5.1 `src/services/apiClient.js` (baru)

Menyediakan `apiRequest(path, options)` dan kelas `ApiError`.

| Fitur | Perilaku |
| --- | --- |
| Token | Diambil dari `auth.currentUser.getIdToken()` setiap permintaan |
| Header | `Authorization: Bearer`, `Accept: application/json` |
| Body | JSON otomatis bila `body` dikirim |
| Query | Disusun dari objek `query` |
| Galat | Melempar `ApiError` berisi `status`, `code`, `details` |
| Galat jaringan | `ApiError` dengan kode `NETWORK_ERROR` |

### 5.2 `src/services/fetchData.js`

| Fungsi | Sebelum | Sesudah |
| --- | --- | --- |
| `startExam` | Menulis `users` dari klien dengan `now` dan `deadline` | `POST /exam-sessions`, menyimpan `sessionId` di `localStorage` |
| `saveResult` | Menulis `user_results` dari klien | `POST /exam-sessions/{id}/submit` dengan `answers` |
| `updateExamStatus` | Menulis `users.examStatus` | Tidak melakukan apa pun; status ditetapkan server |
| `getDisplayReport` | Tidak berubah | Tidak berubah |
| Pembaca `questions`, `scoring_rules`, `app_config`, `traitDefinitions` | Ada, tidak dipakai | Dihapus |

Kompatibilitas: `saveResult` tetap menerima `{ user, userData, answers, report, duration, topTraits, status }`. Hanya `answers` dan `status` yang dipakai. `status: "uncompleted"` diperlakukan sebagai submit paksa.

Nilai balik `saveResult` berubah dari `undefined` menjadi objek hasil server. Pemanggil lama mengabaikan nilai balik, sehingga tetap berjalan.

### 5.3 `src/services/manageUser.js`

| Fungsi | Sebelum | Sesudah |
| --- | --- | --- |
| `getUsers` | `onSnapshot` | Tetap `onSnapshot`, field `password` dibuang dari hasil |
| `getUserResults` | `onSnapshot` | Tetap |
| `addUser` | REST Identity Toolkit + `setDoc` | `POST /candidates` |
| `editUser` | `updateDoc` | `PATCH /candidates/:uid` |
| `deleteUser` | `deleteDoc` dokumen saja | `DELETE /candidates/:uid`, ikut menghapus akun Auth |
| `updateStatusReview` | `updateDoc` | `PATCH /candidates/:uid/review` |
| `resetStatusUser` | `writeBatch` | `POST /candidates/:uid/reset` |

Nilai balik tetap `{ success, error }` atau `{ success, message }` agar `ManageUser.jsx` tidak berubah.

Perubahan perilaku: `deleteUser` kini juga menghapus akun Firebase Authentication dan seluruh `user_results`.

### 5.4 `src/services/emailService.js`

| Aspek | Sebelum | Sesudah |
| --- | --- | --- |
| Pemanggil EmailJS | Browser | Server |
| Sumber password | `users.password` | `user_credentials/{uid}` |
| Kunci EmailJS | `VITE_*` di bundel | `.env` server |
| Penanda `emailSentAt` | Ditulis browser | Ditulis server |
| Setelah kirim | Kredensial tetap ada | Kredensial dihapus |

Signature `sendEmail(selectedUsersIds, usersData)` dipertahankan. Parameter kedua tidak lagi dipakai.

### 5.5 `src/services/importService.js`

| Fungsi | Sebelum | Sesudah |
| --- | --- | --- |
| `importUsers` | `FileReader` + `XLSX` | Tetap di klien |
| `checkExistingUsers` | Query Firestore `where in` per 30 | `POST /candidates/check-duplicates` |
| `generateRandomPassword` | Fungsi murni | Tetap |

Alasan `importUsers` tetap di klien: berkas tidak perlu dikirim ke server, dan `FileReader` hanya tersedia di browser.

### 5.6 `src/store/authStore.js`

| Fungsi | Perubahan |
| --- | --- |
| `register` | Setelah membuat akun Auth, memanggil `POST /auth/sync-profile` |
| `googleLogin` | Setelah popup, memanggil `POST /auth/sync-profile` |
| `login` | Tidak berubah |
| `logout` | Tidak berubah |
| `checkAuth` | Tidak berubah |

Efek samping: login Google kini membuat dokumen `users` dengan peran `user`.

### 5.7 Modul skoring

| Berkas lama | Isi baru |
| --- | --- |
| `src/utils/calculateScore.js` | `export { calculateScore } from "../../shared/scoring/calculateScore.js";` |
| `src/utils/generateReport.js` | re-export serupa |
| `src/utils/getTopTraits.js` | re-export serupa |

Empat berkas JSON dipindah dari `src/data/` ke `shared/scoring/data/`. `src/services/fetchJson.js` diarahkan ke lokasi baru.

## 6. Yang tidak berubah

| Berkas | Alasan |
| --- | --- |
| `src/pages/Index.jsx` | Memanggil `startExam(user, now, deadline)`; argumen tambahan diabaikan |
| `src/pages/Quiz.jsx` | Memakai fungsi yang sama untuk tampilan |
| `src/components/**` | Hanya memakai layanan dan pembacaan Firestore |
| `src/auth/Login.jsx`, `Register.jsx` | Memakai fungsi `authStore` yang sama |
| `src/components/security/*` | Membaca `users` langsung, masih diizinkan aturan |

## 7. Perubahan perilaku yang terlihat pengguna

| Sebelum | Sesudah |
| --- | --- |
| Submit gagal tidak terlihat, layar selesai tetap tampil | Galat muncul dan pengguna diminta mencoba lagi |
| Deadline dihitung dari jam klien | Deadline ditetapkan server |
| Hapus pengguna meninggalkan akun Auth | Akun Auth ikut terhapus |
| Login Google tanpa dokumen profil | Profil dibuat otomatis |
| Email dikirim dari browser | Email dikirim server, isi sama |

## 8. Langkah bila terjadi galat

| Gejala | Kemungkinan penyebab | Tindakan |
| --- | --- | --- |
| `Tidak dapat menghubungi server API` | API belum berjalan | Jalankan `npm run server` |
| `401 UNAUTHENTICATED` | Token kedaluwarsa atau tidak dikirim | Login ulang |
| `403 FORBIDDEN` | Peran bukan admin | Periksa `users.role` |
| `NO_ACTIVE_SESSION` | Belum memulai sesi | Klik Ikuti Tes |
| `SESSION_EXPIRED` | Deadline lewat | Hubungi admin untuk reset |
| `INCOMPLETE_ANSWERS` | Jawaban kurang dan bukan submit paksa | Lengkapi jawaban |
| `Sesi ujian tidak ditemukan` | `localStorage` dibersihkan saat ujian | Mulai ulang tes |

## 9. Keterbatasan

1. Sesi ujian disimpan di `localStorage` klien; membersihkan penyimpanan menghilangkan tautan ke sesi.
2. Belum ada migrasi data lama: dokumen `users` yang masih memiliki `password` tidak dibersihkan otomatis.
3. Kredensial untuk kandidat lama tidak tersedia, sehingga undangan ulang memerlukan reset password.
4. Belum ada penanganan khusus bila API mati di tengah ujian.
