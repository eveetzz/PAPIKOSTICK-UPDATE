# API_DOCUMENTATION.md — Dokumentasi API

> **Catatan revisi (Desember 2026).** Dokumen ini adalah hasil audit awal dan
> menggambarkan kondisi **EXISTING**, sebelum lapisan API Express ditambahkan.
> Kondisi setelah implementasi dijelaskan di dokumen terpisah.
> Kontrak endpoint setelah implementasi: `API_REFERENCE.md`.

## 1. Tujuan dokumentasi

Mendokumentasikan seluruh jalur komunikasi data yang ditemukan pada repository: panggilan SDK Firebase, endpoint REST pihak ketiga, layanan eksternal, dan fungsi internal yang bukan endpoint HTTP. Dokumen juga menegaskan status aplikasi terhadap kebutuhan API backend sendiri.

## 2. Ruang lingkup

Mencakup:

1. Panggilan Firebase SDK langsung dari browser.
2. Satu endpoint REST Identity Toolkit.
3. Panggilan EmailJS.
4. Satu Cloud Function callable yang tidak dipakai.
5. Fungsi internal layanan aplikasi.
6. Rancangan endpoint usulan, ditandai **PROPOSED / BELUM DIIMPLEMENTASIKAN**.

Tidak mencakup API internal Firebase yang tidak dipanggil langsung oleh kode aplikasi.

## 3. Hasil audit

### 3.1 Kesimpulan utama

**Aplikasi belum memiliki API backend sendiri.** Tidak ditemukan server aplikasi, router HTTP, controller, atau endpoint dengan domain milik aplikasi. Semua akses data dilakukan dari browser melalui SDK Firebase, satu panggilan REST pihak ketiga, dan SDK EmailJS.

| Kategori | Jumlah ditemukan | Keterangan |
| --- | --- | --- |
| API backend milik aplikasi | 0 | Tidak ada server aplikasi |
| Endpoint REST pihak ketiga | 1 | Identity Toolkit `accounts:signUp` |
| SDK Firebase yang dipanggil langsung | 2 layanan | Auth dan Firestore |
| Layanan eksternal non-Firebase | 1 | EmailJS |
| Cloud Function callable | 1 | `setAdminRole`, tidak dipakai frontend |
| Fungsi internal layanan | 20+ | Bukan endpoint HTTP |

### 3.2 Ringkasan seluruh komunikasi

| Kategori | Method / Operasi | Endpoint atau fungsi | Fungsi | Autentikasi | Status |
| --- | --- | --- | --- | --- | --- |
| REST pihak ketiga | POST | `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=<API_KEY>` | Membuat akun Auth | API key di URL | Aktif |
| Firebase SDK | — | `createUserWithEmailAndPassword` | Registrasi mandiri | Tidak ada sesi awal | Aktif |
| Firebase SDK | — | `signInWithEmailAndPassword` | Login | Kredensial | Aktif |
| Firebase SDK | — | `signInWithPopup` dengan `GoogleAuthProvider` | Login Google | OAuth popup | Sebagian aktif |
| Firebase SDK | — | `signOut` | Logout | Sesi aktif | Aktif |
| Firebase SDK | — | `onAuthStateChanged` | Pemantauan sesi | Sesi aktif | Aktif |
| Firebase SDK | — | `setPersistence` | Mode persistensi sesi | — | Aktif |
| Firestore SDK | — | `getDoc`, `setDoc`, `updateDoc`, `deleteDoc` | Operasi dokumen | Sesi Firebase | Aktif |
| Firestore SDK | — | `getDocs`, `query`, `where`, `orderBy` | Query koleksi | Sesi Firebase | Aktif |
| Firestore SDK | — | `onSnapshot` | Langganan realtime | Sesi Firebase | Aktif |
| Firestore SDK | — | `writeBatch` | Operasi batch | Sesi Firebase | Aktif |
| Layanan eksternal | — | `emailjs.send` | Kirim email | Public key | Aktif |
| Cloud Function | callable | `setAdminRole` | Set custom claim admin | Firebase Auth context | Tidak aktif |
| Internal | — | Fungsi di `src/services/*` | Logika aplikasi | — | Aktif atau tidak aktif sesuai fungsi |

### 3.3 Detail endpoint REST Identity Toolkit

#### POST `/v1/accounts:signUp`

| Atribut | Nilai |
| --- | --- |
| Kategori | API layanan pihak ketiga (Firebase Identity Toolkit) |
| Base URL | `https://identitytoolkit.googleapis.com` |
| Path | `/v1/accounts:signUp` |
| Query | `key=<VITE_FIREBASE_API_KEY>` |
| Method | `POST` |
| Header | `Content-Type: application/json` |
| Autentikasi | API key Firebase di query string |
| Implementasi | `src/services/manageUser.js:52-61` |
| Pemanggil | `addUser` dari `ManageUser.jsx:72` dan `ImportPreview.jsx:38` |
| Status penggunaan | Aktif |

Request body:

```json
{
  "email": "kandidat@example.com",
  "password": "<password-yang-diisi-admin>",
  "returnSecureToken": true
}
```

Response sukses yang dipakai aplikasi:

```json
{
  "localId": "<uid>",
  "email": "kandidat@example.com",
  "idToken": "<token>",
  "refreshToken": "<token>",
  "expiresIn": "3600"
}
```

Field yang benar-benar dibaca kode: `localId` (`manageUser.js:71`).

Response galat yang ditangani:

```json
{
  "error": {
    "code": 400,
    "message": "EMAIL_EXISTS",
    "errors": []
  }
}
```

Kode mengakses `signUpData.error.message` lalu melempar `Error` (`manageUser.js:66-69`).

Validasi input: tidak ada validasi di sisi server aplikasi. Validasi hanya di `AddUser.jsx:26-46` (nama wajib, format email, password wajib). Email dinormalisasi dengan `toLowerCase().trim()` sebelum dikirim (`manageUser.js:56`).

Catatan keamanan: API key Firebase bersifat publik menurut desain, tetapi endpoint ini membuat akun tanpa memverifikasi bahwa pemanggil adalah admin. Pembatasan hanya ada di UI.

### 3.4 Detail panggilan Firebase SDK

#### 3.4.1 `createUserWithEmailAndPassword`

| Atribut | Nilai |
| --- | --- |
| Kategori | SDK Firebase langsung |
| Implementasi | `src/store/authStore.js:24-28` |
| Input | `email`, `password` |
| Output | `userCredential.user` |
| Efek lanjutan | `updateProfile`, `setDoc users/{uid}` |
| Status | Aktif |

#### 3.4.2 `signInWithEmailAndPassword`

| Atribut | Nilai |
| --- | --- |
| Implementasi | `src/store/authStore.js:54-58` |
| Prasyarat | `setPersistence(auth, browserSessionPersistence)` pada baris 52 |
| Output | `userCredential.user` |
| Galat | Dilempar ulang ke pemanggil (`authStore.js:70`) |
| Status | Aktif |

#### 3.4.3 `signInWithPopup` dan `GoogleAuthProvider`

| Atribut | Nilai |
| --- | --- |
| Implementasi | `src/store/authStore.js:74-82` |
| Output | `result.user` |
| Efek | Tidak ada penulisan dokumen `users` |
| Status | Sebagian aktif |

#### 3.4.4 `signOut`

| Atribut | Nilai |
| --- | --- |
| Implementasi | `src/store/authStore.js:84-92` |
| Efek tambahan | `localStorage.removeItem("tutorialDone")` |
| Status | Aktif |

#### 3.4.5 `onAuthStateChanged`

| Atribut | Nilai |
| --- | --- |
| Implementasi | `src/store/authStore.js:94-108` |
| Callback | `(user, snap)` |
| Status | Aktif |

#### 3.4.6 Operasi Firestore

| Operasi | Target | Implementasi | Status |
| --- | --- | --- | --- |
| `getDoc` | `users/{uid}` | `authStore.js:60`, `:101`, `ExamGuard.jsx:16`, `Quiz.jsx:74` | Aktif |
| `setDoc` | `users/{uid}` | `authStore.js:34`, `manageUser.js:73` | Aktif |
| `updateDoc` | `users/{uid}` | `manageUser.js:94`, `:117`, `:133`, `fetchData.js:106`, `:116` | Aktif |
| `deleteDoc` | `users/{uid}` | `manageUser.js:108` | Aktif |
| `setDoc` | `user_results/{id}` | `fetchData.js:89` | Aktif |
| `getDocs` + `query` + `orderBy` | `users`, `user_results` | `manageUser.js:19`, `:31`, `DashboardAdmin.jsx:54-72` | Aktif |
| `query` + `where` | `users` berdasarkan email | `importService.js:36` | Aktif |
| `onSnapshot` | `users`, `user_results` | `manageUser.js:20`, `:34` | Aktif |
| `writeBatch` | `users` dan `user_results` | `manageUser.js:129-149`, `emailService.js:12-45` | Aktif |
| `getDoc` | `app_config/*` | `fetchData.js:46`, `:55` | Tidak aktif |
| `getDocs` | `questions`, `scoring_rules`, `traitDefinitions` | `fetchData.js:16`, `:29`, `:64` | Tidak aktif |

### 3.5 Detail panggilan EmailJS

| Atribut | Nilai |
| --- | --- |
| Kategori | Layanan eksternal |
| SDK | `@emailjs/browser` |
| Implementasi | `src/services/emailService.js:33-38` |
| Parameter | `SERVICE_ID`, `TEMPLATE_ID`, `templateParams`, `PUBLIC_KEY` |
| Template params | `to_name`, `to_email`, `to_password` |
| Autentikasi | Public key EmailJS |
| Status | Aktif |

Payload yang dikirim ke EmailJS:

```json
{
  "to_name": "<displayName>",
  "to_email": "<email>",
  "to_password": "<password-plaintext>"
}
```

Nilai berasal dari dokumen `users` (`emailService.js:27-31`). Tidak ada endpoint HTTP eksplisit di kode; URL ditentukan SDK EmailJS.

### 3.6 Detail Cloud Function callable

#### `setAdminRole`

| Atribut | Nilai |
| --- | --- |
| Kategori | Fungsi server, bukan endpoint REST aplikasi |
| Implementasi | `functions/index.js:38-53` |
| Trigger | HTTPS callable v1 |
| Input | `{ uid }` |
| Output | `{ message }` |
| Autentikasi | `context.auth` |
| Otorisasi | `context.auth.token.role` dengan bug logika |
| Pemanggil frontend | Tidak ditemukan |
| Status | Tidak aktif |

Bug pada baris 39:

```js
if (!context.auth || !context.auth.token.role !== "admin") {
```

`!context.auth.token.role` menghasilkan boolean, lalu dibandingkan dengan string `"admin"`. Perbandingan selalu `true`, sehingga setiap panggilan melempar `permission-denied`.

### 3.7 Fungsi internal yang bukan endpoint HTTP

| Fungsi | Berkas | Peran | Dipanggil oleh |
| --- | --- | --- | --- |
| `register` | `src/store/authStore.js:22` | Registrasi | `Register.jsx:15` |
| `login` | `src/store/authStore.js:49` | Login | `Login.jsx:21` |
| `googleLogin` | `src/store/authStore.js:74` | Login Google | `Login.jsx:32` |
| `logout` | `src/store/authStore.js:84` | Logout | `src/components/Logout.jsx` |
| `checkAuth` | `src/store/authStore.js:94` | Pemantauan sesi | `AuthGuard.jsx:17` |
| `getUsers` | `src/services/manageUser.js:18` | Langganan pengguna | `ManageUser.jsx:57`, `DashboardAdmin.jsx:39`, `TestResult.jsx:84` |
| `getUserResults` | `src/services/manageUser.js:29` | Langganan hasil | `DashboardAdmin.jsx:45`, `TestResult.jsx:69` |
| `addUser` | `src/services/manageUser.js:43` | Buat akun | `ManageUser.jsx:72`, `ImportUser.jsx:56` |
| `editUser` | `src/services/manageUser.js:92` | Ubah profil | `ManageUser.jsx:93` |
| `deleteUser` | `src/services/manageUser.js:106` | Hapus dokumen | `ManageUser.jsx:157` |
| `updateStatusReview` | `src/services/manageUser.js:115` | Tandai review | `TestResult.jsx:110`, `DetailTestResult.jsx` |
| `resetStatusUser` | `src/services/manageUser.js:126` | Reset progres | `ManageUser.jsx:129` |
| `saveResult` | `src/services/fetchData.js:79` | Simpan hasil | `Quiz.jsx:230` |
| `updateExamStatus` | `src/services/fetchData.js:104` | Ubah status ujian | `Quiz.jsx:241` |
| `startExam` | `src/services/fetchData.js:114` | Mulai ujian | `Index.jsx:60` |
| `getDisplayReport` | `src/services/fetchData.js:127` | Kelompokkan laporan | `UserReportPDF.jsx:17`, `DetailTestResult.jsx:18`, `TestResult.jsx` |
| `sendEmail` | `src/services/emailService.js:10` | Kirim email | `ManageUser.jsx:263` |
| `importUsers` | `src/services/importService.js:6` | Baca XLSX | `ImportUser.jsx:25` |
| `checkExistingUsers` | `src/services/importService.js:23` | Deteksi duplikat | `ImportUser.jsx:26` |
| `generateRandomPassword` | `src/services/importService.js:51` | Buat password | `ImportPreview.jsx:35` |
| `fetchQuestions` dan sejenisnya | `src/services/fetchData.js:14-77` | Baca konfigurasi Firestore | Tidak ada pemanggil |
| `calcuateResult` | `src/utils/calcuateResult.js:4` | Versi alternatif hasil | Tidak ada pemanggil, impor modul hilang |
| `calculateTotalPersonalityScores` | `src/services/dataCharts.js:3` | Agregasi skor | Diimpor `DashboardAdmin.jsx:20`, tidak dipakai |
| `getScores`, `getTraits` | `src/services/getUserResults.js:17`, `:31` | Filter hasil | Tidak ada pemanggil |

### 3.8 Endpoint dan fungsi yang tidak ditemukan

| Kebutuhan umum | Status |
| --- | --- |
| Login endpoint REST | Belum ditemukan, login melalui SDK |
| Logout endpoint REST | Belum ditemukan, logout melalui SDK |
| Endpoint daftar kandidat | Belum ditemukan, query SDK langsung |
| Endpoint mulai ujian | Belum ditemukan, tulis langsung Firestore |
| Endpoint submit jawaban | Belum ditemukan, tulis langsung Firestore |
| Endpoint hitung skor | Belum ditemukan, dihitung di klien |
| Endpoint hasil tes | Belum ditemukan, query SDK langsung |
| Endpoint komparasi | Belum ditemukan, dihitung di klien |
| Endpoint ekspor laporan | Belum ditemukan, dibuat di klien |
| Endpoint hapus akun Auth | Belum ditemukan |
| Endpoint ubah email Auth | Belum ditemukan |
| Middleware autentikasi | Belum ditemukan |
| Rate limiting | Belum ditemukan |
| Log audit | Belum ditemukan |

## 4. Penjelasan teknis

### 4.1 Mengapa tidak ada API backend

Aplikasi dibangun sebagai SPA statis yang dideploy ke GitHub Pages (`package.json:9`). Firebase menyediakan Auth dan Firestore langsung ke klien, sehingga pengembang tidak perlu menulis server. Pola ini lazim disebut Backend-as-a-Service.

Konsekuensi:

1. Tidak ada tempat terpusat untuk validasi dan otorisasi.
2. Aturan bisnis dapat berubah tanpa deploy server, tetapi juga dapat dimanipulasi pengguna.
3. Audit dan pencatatan aktivitas tidak tersedia kecuali ditambahkan manual.
4. Perubahan aturan keamanan dilakukan di konsol Firebase, bukan di repository.

### 4.2 Pemisahan kategori yang diminta

| Kategori | Isi |
| --- | --- |
| API backend milik aplikasi | Tidak ada |
| Firebase REST API dan pihak ketiga | Identity Toolkit `accounts:signUp`, EmailJS |
| Firebase SDK langsung | Auth dan Firestore, daftar lengkap di bagian 3.4 |
| Fungsi internal bukan endpoint | Daftar di bagian 3.7 |

### 4.3 Analisis kebutuhan API untuk pengembangan berikutnya

Kebutuhan muncul dari celah berikut:

1. Operasi sensitif (pembuatan akun, perubahan peran, penghapusan pengguna) harus melewati server.
2. Perhitungan skor dan penentuan waktu ujian harus dipindahkan ke server.
3. Data kandidat perlu endpoint dengan otorisasi eksplisit.
4. Hasil tes perlu endpoint baca yang tidak mengekspos seluruh koleksi.
5. Perlu log audit untuk operasi admin.

Rancangan endpoint lengkap ada di `PROPOSED_API_DESIGN.md`. Semua endpoint di sana berstatus **PROPOSED / BELUM DIIMPLEMENTASIKAN**.

### 4.4 Contoh usulan kontrak, ditandai PROPOSED

Contoh berikut hanya ilustrasi arah pengembangan, bukan kode yang ada.

```http
POST /api/v1/candidates
Authorization: Bearer <firebase-id-token>
Content-Type: application/json

{
  "name": "Kandidat Contoh",
  "email": "kandidat@example.com",
  "position": "Staf Administrasi",
  "company": "Universitas Contoh"
}
```

```json
{
  "success": true,
  "data": {
    "uid": "<uid>",
    "email": "kandidat@example.com",
    "role": "user",
    "examStatus": "-"
  }
}
```

Status: **PROPOSED / BELUM DIIMPLEMENTASIKAN**.

## 5. Diagram atau tabel terkait

```mermaid
flowchart LR
    subgraph Existing
        A[React SPA] --> B[Firebase Auth SDK]
        A --> C[Firestore SDK]
        A --> D[Identity Toolkit REST]
        A --> E[EmailJS SDK]
        F[Cloud Function setAdminRole] -.-> B
    end
```

| Kebutuhan | Lokasi |
| --- | --- |
| Ringkasan komunikasi | Bagian 3.2 |
| Endpoint REST | Bagian 3.3 |
| SDK Firebase | Bagian 3.4 |
| EmailJS | Bagian 3.5 |
| Cloud Function | Bagian 3.6 |
| Fungsi internal | Bagian 3.7 |
| Yang tidak ditemukan | Bagian 3.8 |
| Usulan | Bagian 4.4 dan `PROPOSED_API_DESIGN.md` |

## 6. Referensi file sumber

| Topik | Berkas |
| --- | --- |
| Konfigurasi Firebase | `src/firebase.js` |
| Autentikasi | `src/store/authStore.js` |
| REST Identity Toolkit | `src/services/manageUser.js:43-90` |
| Operasi Firestore | `src/services/manageUser.js`, `fetchData.js`, `emailService.js`, `importService.js` |
| EmailJS | `src/services/emailService.js` |
| Cloud Function | `functions/index.js` |
| Variabel environment | `src/firebase.js:8-13`, `src/services/emailService.js:6-8` |

## 7. Keterbatasan dan hal yang belum dapat diverifikasi

1. **Belum dapat diverifikasi dari kode sumber:** apakah endpoint Identity Toolkit dibatasi oleh App Check atau pembatasan domain. Bukti yang dibutuhkan: konfigurasi Firebase Authentication dan API key restriction.
2. **Belum dapat diverifikasi dari kode sumber:** konfigurasi template EmailJS, termasuk apakah password benar-benar ditampilkan di email. Bukti yang dibutuhkan: tangkapan template di dasbor EmailJS.
3. **Belum dapat diverifikasi dari kode sumber:** apakah Cloud Function pernah dideploy dan dipanggil manual. Bukti yang dibutuhkan: log Functions.
4. **Belum dapat diverifikasi dari kode sumber:** apakah ada API lain di luar repository, misalnya skrip admin terpisah. Bukti yang dibutuhkan: inventaris repositori organisasi.
5. **Belum dapat diverifikasi dari kode sumber:** versi API Firebase yang aktif pada proyek. Bukti yang dibutuhkan: konfigurasi proyek di konsol.
