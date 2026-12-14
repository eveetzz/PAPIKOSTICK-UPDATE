# Integrasi Backend — PAPIKOSTICK App

Dokumentasi teknis internal. Fokus pada layanan backend yang benar-benar dipanggil frontend.

## 1. Tujuan dan ruang lingkup

Dokumen ini menjelaskan bagaimana aplikasi React mengakses data dan layanan backend.

Ruang lingkup:

- Firebase Authentication.
- Cloud Firestore.
- REST Identity Toolkit untuk pembuatan akun oleh admin.
- EmailJS untuk pengiriman email.
- Satu Cloud Function yang tidak terhubung ke frontend, dicatat sebagai analisis kesenjangan di Bab 7.

Di luar ruang lingkup:

- Logika UI dan komponen React.
- Algoritma perhitungan skor dan generasi laporan di `src/utils/`.
- Aturan keamanan Firestore di konsol Firebase. File aturan tidak ada di repo ini.

## 2. Arsitektur dan konfigurasi

### 2.1 Inisialisasi

`src/firebase.js` menginisialisasi satu Firebase app lalu mengekspor `auth` dan `db`.

```js
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
```

Baris `export const functions = getFunctions(app);` masih berupa komentar di `src/firebase.js:22`. Frontend tidak memiliki SDK Functions yang aktif.

### 2.2 Variabel environment

Nama variabel yang dipakai:

| Variabel | Pemakaian | Sumber |
| --- | --- | --- |
| `VITE_FIREBASE_API_KEY` | Firebase + URL Identity Toolkit | `src/firebase.js:8`, `src/services/manageUser.js:52` |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase Auth | `src/firebase.js:9` |
| `VITE_FIREBASE_PROJECT_ID` | Firebase | `src/firebase.js:10` |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase | `src/firebase.js:11` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase | `src/firebase.js:12` |
| `VITE_FIREBASE_APP_ID` | Firebase | `src/firebase.js:13` |
| `VITE_EMAILJS_SERVICE_ID` | EmailJS | `src/services/emailService.js:6` |
| `VITE_EMAILJS_TEMPLATE_ID` | EmailJS | `src/services/emailService.js:7` |
| `VITE_EMAILJS_PUBLIC_KEY` | EmailJS | `src/services/emailService.js:8` |

File `.env` masuk `.gitignore` (`.gitignore:11`). Jangan menaruh nilai produksi di dokumen ini.

### 2.3 Model integrasi

Frontend memanggil layanan secara langsung dari browser. Tidak ada lapisan API milik sendiri.

```text
Browser (React)
  ├── Firebase Auth SDK ──> Firebase Authentication
  ├── Firestore SDK ──────> Cloud Firestore
  ├── fetch() ────────────> Identity Toolkit REST
  └── EmailJS SDK ────────> EmailJS REST
```

Konsekuensi: pembatasan akses bergantung pada Firebase Security Rules dan konfigurasi penyedia layanan, bukan pada kode server aplikasi.

## 3. Komponen layanan

### 3.1 Firebase Authentication

File: `src/store/authStore.js`.

| Operasi | SDK | Input | Output / efek |
| --- | --- | --- | --- |
| `register` | `createUserWithEmailAndPassword` | `email`, `password`, `name` | Akun Auth dibuat, profil diupdate, dokumen `users` dibuat dengan `role: "user"` |
| `login` | `signInWithEmailAndPassword` | `email`, `password` | Sesi dibuat dengan `browserSessionPersistence`, role dibaca dari `users` |
| `googleLogin` | `signInWithPopup` | — | Sesi Google dibuat; tidak ada penulisan dokumen `users` di fungsi ini |
| `logout` | `signOut` | — | Sesi dihapus, `localStorage.tutorialDone` dihapus |
| `checkAuth` | `onAuthStateChanged` | callback | Callback menerima `(user, snap)`; `snap` adalah dokumen `users` |

Role tidak berasal dari custom claims. `login` dan `checkAuth` membaca `users.role` dari Firestore. `AuthGuard` memakai nilai itu untuk routing (`src/components/security/AuthGuard.jsx:25`, `:58`, `:65`).

### 3.2 Cloud Firestore

Koleksi dan dokumen yang dipakai:

| Target | Operasi frontend | File pemanggil |
| --- | --- | --- |
| `users/{uid}` | `setDoc`, `getDoc`, `updateDoc`, `deleteDoc`, `onSnapshot`, `writeBatch` | `authStore.js`, `manageUser.js`, `fetchData.js`, `emailService.js`, `importService.js`, `ExamGuard.jsx`, `Quiz.jsx`, `Index.jsx`, `DashboardAdmin.jsx` |
| `user_results/{uid_timestamp}` | `setDoc`, `getDocs`, `onSnapshot`, `query` | `fetchData.js`, `manageUser.js`, `DashboardAdmin.jsx` |
| `app_config/scoringKey_mvp` | `getDoc` | `fetchData.js:46` |
| `app_config/analysisRules_mvp` | `getDoc` | `fetchData.js:55` |
| `questions` | `getDocs` | `fetchData.js:16` |
| `scoring_rules` | `getDocs` | `fetchData.js:29` |
| `traitDefinitions` | `getDocs` | `fetchData.js:64` |

Catatan penting: pembacaan konfigurasi/soal di atas didefinisikan di `fetchData.js`, tetapi tidak ada pemanggil di `src` maupun `dist`. Quiz memakai JSON statis yang dibundel melalui `src/services/fetchJson.js:1-4`:

```js
import questions from "../data/questions.json"
import scoringRules from "../data/scoringRules.json"
import traits from "../data/traits.json"
import analysisRules from "../data/analysisRules.json"
```

Jadi sumber soal dan aturan penilaian yang aktif adalah file JSON lokal, bukan Firestore. Fungsi `fetchQuestions`, `fetchScoringRules`, `fetchScoringKey`, `fetchAnalysisRules`, dan `fetchTraits` berstatus kode tidak aktif.

### 3.3 REST Identity Toolkit

File: `src/services/manageUser.js:52`.

```text
POST https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=<VITE_FIREBASE_API_KEY>
Body: { email, password, returnSecureToken: true }
```

Dipanggil oleh `addUser(name, email, password, role, position, company)`.

Alur:

1. `fetch` membuat akun Auth dan menerima `localId` sebagai UID.
2. Jika respons tidak `ok`, fungsi mengembalikan `{ success: false, error }`.
3. Jika berhasil, fungsi menulis dokumen `users/{uid}` lewat `setDoc`.

Pemanggil: `ManageUser.jsx:72` dan `ImportUser.jsx:56` melalui `ImportPreview.jsx:38`.

Tidak ada validasi peran admin di sisi server sebelum panggilan ini. Frontend hanya membatasi tampilan lewat `AuthGuard`.

### 3.4 EmailJS

File: `src/services/emailService.js`.

```text
emailjs.send(SERVICE_ID, TEMPLATE_ID, templateParams, PUBLIC_KEY)
```

`templateParams` berisi `to_name`, `to_email`, dan `to_password` (`emailService.js:27-31`). Nilai `to_password` diambil dari `users.password`.

Efek samping lain: dalam `writeBatch`, fungsi menulis `emailSentAt` ke setiap dokumen `users` yang dipilih (`emailService.js:22-25`, `:45`). `ManageUser.jsx:221` memakai `emailSentAt` untuk mengunci user yang sudah dikirimi email.

## 4. Kontrak operasi frontend

### 4.1 Autentikasi dan pengguna

| Fungsi | File | Parameter | Kembali | Efek samping |
| --- | --- | --- | --- | --- |
| `register` | `authStore.js:22` | `email, password, name` | `{ success, user }` | Akun Auth + dokumen `users` |
| `login` | `authStore.js:49` | `email, password` | `{ success, user, role }` | Sesi browser session |
| `googleLogin` | `authStore.js:74` | — | `{ success, user }` | Sesi popup Google |
| `logout` | `authStore.js:84` | — | `{ success }` | Hapus sesi + `tutorialDone` |
| `checkAuth` | `authStore.js:94` | `callback` | unsubscribe | Callback `(user, snap)` |
| `getUsers` | `manageUser.js:18` | `callback` | unsubscribe | `onSnapshot` `users` order by `createdAt` desc |
| `getUserResults` | `manageUser.js:29` | `callback` | unsubscribe | `onSnapshot` `user_results` order by `submittedAt` desc |
| `addUser` | `manageUser.js:43` | `name, email, password, role, position, company` | `{ success }` | Akun Auth + dokumen `users` |
| `editUser` | `manageUser.js:92` | `uid, name, email, role` | `{ success }` | Update `users`: `email`, `displayName`, `role` |
| `deleteUser` | `manageUser.js:106` | `uid` | `{ success }` | Hapus dokumen `users` |
| `updateStatusReview` | `manageUser.js:115` | `uid, newStatus` | `{ success }` | Update `users.hasReviewed` |
| `resetStatusUser` | `manageUser.js:126` | `uid` | `{ success, message }` | Batch: reset `examStatus`, `emailSentAt`, hapus semua `user_results` dengan `uid` sama |
| `checkExistingUsers` | `importService.js:23` | `data` | array dengan `isDuplicate` | Query `users` per 30 email, `where("email", "in", batch)` |
| `importUsers` | `importService.js:6` | `file` | Promise array | Parse XLSX di browser |
| `generateRandomPassword` | `importService.js:51` | `name, timeStamp` | string | Membuat password dari tiga huruf awal nama + tanggal, format `<tiga-huruf>.<YYYYMMDD>` |
| `sendEmail` | `emailService.js:10` | `selectedUsersIds, usersData` | `{ success }` | EmailJS + update `users.emailSentAt` |

`addUser` menerima enam parameter, tetapi `ManageUser.jsx:72` hanya mengirim empat. `position` dan `company` lalu bernilai `undefined` dan ditulis sebagai `"-"` oleh `manageUser.js:78-79`.

### 4.2 Alur ujian

| Fungsi | File | Parameter | Efek samping |
| --- | --- | --- | --- |
| `startExam` | `fetchData.js:114` | `user, now, deadline` | `users.examStatus = "in_progress"`, `examStartTime`, `examEndTime`, `hasReviewed = false` |
| `updateExamStatus` | `fetchData.js:104` | `status` | Update `users.examStatus` untuk `auth.currentUser` |
| `saveResult` | `fetchData.js:79` | `{ user, userData, answers, report, duration, topTraits }` | `setDoc` ke `user_results/{uid}_{Date.now()}` |
| `getDisplayReport` | `fetchData.js:127` | `results` | Helper murni, bukan panggilan backend |

`saveResult` menulis `submittedAt: serverTimestamp()` (`fetchData.js:95`). Dokumen `user_results` tidak menyimpan `status`, meskipun `Quiz.jsx:237` mengirim `status` ke fungsi ini.

`Index.jsx:56-60` menetapkan durasi 15 menit di sisi klien sebelum memanggil `startExam`. `ExamGuard.jsx:29-37` membandingkan `examEndTime` dengan waktu lokal browser.

## 5. Skema data Firestore

### 5.1 `users/{uid}`

| Field | Tipe dari kode | Ditulis oleh |
| --- | --- | --- |
| `email` | string | `authStore.js:35`, `manageUser.js:74`, `:95` |
| `displayName` | string | `authStore.js:36`, `manageUser.js:75`, `:96` |
| `password` | string plaintext | `manageUser.js:76` |
| `role` | string (`admin` / `user`) | `authStore.js:37`, `manageUser.js:77`, `:97` |
| `position` | string, default `"-"` | `manageUser.js:78` |
| `company` | string, default `"-"` | `manageUser.js:79` |
| `examStatus` | string (`-`, `in_progress`, `completed`, `uncompleted`) | `authStore.js:38`, `manageUser.js:80`, `:134`, `fetchData.js:107`, `:117` |
| `examStartTime` | `Date` atau `null` | `manageUser.js:81`, `fetchData.js:118` |
| `examEndTime` | `Date` atau `null` | `manageUser.js:82`, `fetchData.js:119` |
| `hasReviewed` | boolean | `fetchData.js:120`, `manageUser.js:118` |
| `createdAt` | number (`Date.now()`) | `authStore.js:41`, `manageUser.js:83` |
| `emailSentAt` | string tanggal lokal atau `null` | `emailService.js:24`, `manageUser.js:135` |

Catatan tipe: `createdAt` berupa number, sedangkan `examStartTime` dan `examEndTime` berupa objek `Date` Firebase. `Quiz.jsx:78-79` memanggil `.toMillis()`, `ExamGuard.jsx:31` memanggil `.toDate()`, dan `DashboardAdmin.jsx:120-121` menangani keduanya.

### 5.2 `user_results/{uid}_{timestamp}`

| Field | Tipe dari kode | Sumber |
| --- | --- | --- |
| `uid` | string | `fetchData.js:90` |
| `displayName` | string, default `"Anonymous"` | `fetchData.js:91` |
| `email` | string | `fetchData.js:92` |
| `duration` | string terformat | `fetchData.js:93` |
| `answers` | object | `fetchData.js:94` |
| `submittedAt` | Firestore `Timestamp` | `fetchData.js:95` |
| `report` | array | `fetchData.js:96` |
| `topTraits` | array | `fetchData.js:97` |

`DashboardAdmin.jsx:95-100` mengonversi `submittedAt` dengan `.toDate()` atau `new Date()`.

### 5.3 `app_config` dan koleksi konfigurasi

Dokumen dan field ini dibaca di `fetchData.js`, tetapi tidak dipanggil aplikasi saat ini:

- `app_config/scoringKey_mvp.keys` (`fetchData.js:47`).
- `app_config/analysisRules_mvp.rules` (`fetchData.js:56`).
- `questions` — semua dokumen, diurutkan berdasarkan `parseInt(id)` (`fetchData.js:21`).
- `scoring_rules` — semua dokumen, dipetakan ke objek berdasarkan `doc.id` (`fetchData.js:34`).
- `traitDefinitions` — field `category`, `description`, `interpretations` (`fetchData.js:68-70`).

## 6. Alur end-to-end

### 6.1 Registrasi mandiri

`Register` → `register` → `createUserWithEmailAndPassword` → `updateProfile` → `setDoc users/{uid}` → `AuthGuard` membaca role dari Firestore.

### 6.2 Login

`Login` → `setPersistence(browserSessionPersistence)` → `signInWithEmailAndPassword` → `getDoc users/{uid}` → role disimpan di context `AuthGuard`.

### 6.3 Buat user oleh admin

`ManageUser` atau `ImportUser` → `addUser` → REST `accounts:signUp` → `setDoc users/{uid}`. Untuk import, `checkExistingUsers` menandai email duplikat dan `generateRandomPassword` mengisi password bila kolom `Password` kosong.

### 6.4 Mulai dan selesaikan ujian

`Index` → `startExam` → `users.examStatus = in_progress` → `ExamGuard` memeriksa status dan deadline → `Quiz` memuat JSON lokal →submit → `saveResult` + `updateExamStatus`.

### 6.5 Kirim email

`ManageUser` memilih user yang belum punya `emailSentAt` → `sendEmail` → `emailjs.send` per user → `writeBatch.commit()` menulis `emailSentAt`.

### 6.6 Reset progres

`ManageUser` → `resetStatusUser` → `writeBatch` mereset field `users` dan menghapus dokumen `user_results` yang memiliki `uid` sama.

## 7. Layanan backend tidak terintegrasi: `setAdminRole`

File: `functions/index.js:38-53`.

Fungsi ini adalah satu-satunya kode Cloud Functions di repo. Trigger-nya callable HTTPS. Tujuannya menetapkan custom claim `role: admin` pada UID tertentu:

```js
await admin.auth().setCustomUserClaims(uid, { role: "admin" });
```

Status pemakaian:

- Tidak ada `httpsCallable` di `src` maupun `dist`.
- `getFunctions` di `src/firebase.js:22` masih dikomentari.
- Karena itu fungsi ini tidak termasuk kontrak API aktif pada Bab 3-6.

Temuan pada implementasi:

1. **Syarat admin selalu gagal.** `functions/index.js:39` memakai `!context.auth.token.role !== "admin"`. Operator `!` menghasilkan boolean, lalu dibandingkan dengan string `"admin"`, sehingga hasilnya selalu `true`. Setiap panggilan melempar `permission-denied`.
   - Perbaikan logika: `if (!context.auth || context.auth.token.role !== "admin")`.
   - Perbaikan itu tetap memerlukan mekanisme bootstrap admin, karena claim `admin` tidak pernah ditetapkan tempat lain.
2. **Tidak sinkron dengan frontend.** Fungsi menulis custom claim, sedangkan `AuthGuard`, `login`, dan `checkAuth` membaca `users.role` dari Firestore. Mengubah claim tidak akan mengubah role yang dipakai UI.
3. **Role tidak diperbarui dua arah.** `editUser` hanya mengubah dokumen Firestore, bukan custom claim.

Rekomendasi: perbaiki syarat autentikasi, lalu pilih satu sumber kebenaran role. Jika custom claims dipakai, frontend harus membaca `context.auth.token.role` dan `editUser` harus memperbarui claim. Jika Firestore dipakai, hapus atau alihkan fungsi ini agar tidak menyesatkan.

## 8. Temuan dan rekomendasi

| Temuan | Bukti | Dampak | Rekomendasi |
| --- | --- | --- | --- |
| Password disimpan plaintext di Firestore | `manageUser.js:76`, `emailService.js:30` | Kredensial terbaca oleh klien yang memiliki akses dokumen | Kirim password sekali saat pembuatan akun; jangan simpan di `users` |
| Email berisi password dikirim dari browser | `emailService.js:27-38` | Kredensial lewat penyedia email pihak ketiga | Pindahkan pengiriman ke server dan gunakan tautan reset/pengaturan password |
| Otorisasi admin hanya di UI | `AuthGuard.jsx:25`, `:58`, `:65` | Pemanggil API bisa dipalsukan dari klien | Terapkan aturan Firestore dan/atau pindahkan operasi sensitif ke Cloud Functions |
| File aturan Firestore tidak ada di repo | `firebase.json` hanya berisi konfigurasi `functions` | Aturan produksi tidak dapat diaudit dari kode | Simpan `firestore.rules` di repo dan sebutkan dalam `firebase.json` |
| `deleteUser` hanya menghapus dokumen Firestore | `manageUser.js:106-113` | Akun Auth tetap ada dan masih bisa login | Hapus akun Auth juga, misalnya lewat Admin SDK di Cloud Function |
| `editUser` tidak menyinkronkan email Auth | `manageUser.js:92-104` | Email login lama tetap berlaku | Perbarui `admin.auth().updateUser()` di server |
| `googleLogin` tidak membuat dokumen `users` | `authStore.js:74-82` | `checkAuth` tidak mendapat `snap`, role jatuh ke `"user"` di UI | Buat dokumen `users` saat login Google pertama |
| `status` tidak tersimpan di `user_results` | `Quiz.jsx:237` vs `fetchData.js:79-98` | Status `uncompleted` tidak tercatat di hasil | Tambahkan field `status` ke `saveResult` |
| Deadline dihitung dan disimpan dari klien | `Index.jsx:56-60`, `fetchData.js:114-121` | Waktu dapat diubah dari browser | Tentukan deadline di server menggunakan server timestamp |
| Fungsi pembaca Firestore tidak aktif | `fetchData.js:14-77` | Dokumentasi bisa keliru menyebut Firestore sebagai sumber soal | Tandai sebagai kode mati atau hapus |
| Bug pada `setAdminRole` | `functions/index.js:39` | Fungsi selalu menolak panggilan | Lihat Bab 7 |

## 9. Lampiran indeks bukti kode

| Topik | Lokasi |
| --- | --- |
| Inisialisasi Firebase | `src/firebase.js:1-24` |
| Autentikasi | `src/store/authStore.js:22-108` |
| Role dan routing | `src/components/security/AuthGuard.jsx:17-69` |
| Manajemen user | `src/services/manageUser.js:18-156` |
| Import user | `src/services/importService.js:6-67` |
| Email | `src/services/emailService.js:6-54` |
| Operasi ujian | `src/services/fetchData.js:14-136` |
| Sumber data statis | `src/services/fetchJson.js:1-9` |
| Mulai ujian | `src/pages/Index.jsx:54-66` |
| Guard ujian | `src/components/security/ExamGuard.jsx:11-43` |
| Submit ujian | `src/pages/Quiz.jsx:184-253` |
| Dashboard admin | `src/pages/admin/DashboardAdmin.jsx:38-147` |
| Kelola user UI | `src/pages/admin/ManageUser.jsx:53-290` |
| Cloud Function | `functions/index.js:34-53` |
| Konfigurasi Firebase CLI | `firebase.json:1-16` |
| Pengecualian `.env` | `.gitignore:11` |
