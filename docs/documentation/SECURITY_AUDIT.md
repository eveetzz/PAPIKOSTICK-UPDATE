# SECURITY_AUDIT.md — Audit Keamanan

> **Catatan revisi (Desember 2026).** Dokumen ini adalah hasil audit awal dan
> menggambarkan kondisi **EXISTING**, sebelum lapisan API Express ditambahkan.
> Kondisi setelah implementasi dijelaskan di dokumen terpisah.
> Kontrol keamanan setelah implementasi: `ARCHITECTURE.md` bagian 5 dan
> `KNOWN_ISSUES.md`.

## 1. Tujuan dokumentasi

Mendokumentasikan temuan keamanan pada aplikasi berdasarkan kode sumber, lengkap dengan bukti, tingkat prioritas, dampak, dan rekomendasi. Tidak ada nilai rahasia yang ditampilkan.

## 2. Ruang lingkup

Mencakup penyimpanan kredensial, autentikasi, otorisasi, hak akses, aturan basis data, validasi input, perlindungan data pribadi, penggunaan API key, konfigurasi environment, keamanan Cloud Functions, potensi manipulasi skor, akses tidak sah, serta pengelolaan sesi dan token.

Di luar ruang lingkup: pengujian penetrasi terhadap sistem produksi, audit infrastruktur Firebase di luar repository, dan audit perangkat pengguna.

## 3. Hasil audit

### 3.1 Ringkasan temuan

| ID | Temuan | Prioritas | Bukti |
| --- | --- | --- | --- |
| SEC-01 | Password plaintext pada dokumen `users` | Kritis | `src/services/manageUser.js:76` |
| SEC-02 | Password dikirim melalui EmailJS | Kritis | `src/services/emailService.js:30` |
| SEC-03 | Tidak ada aturan keamanan Firestore di repository | Kritis | `firebase.json:1-16` |
| SEC-04 | Otorisasi admin hanya di sisi klien | Tinggi | `src/components/security/ProtectedLayout.jsx:14-16` |
| SEC-05 | Pembuatan akun admin tidak diverifikasi server | Tinggi | `src/services/manageUser.js:52-84` |
| SEC-06 | Penghapusan pengguna tidak menghapus akun Auth | Tinggi | `src/services/manageUser.js:106-113` |
| SEC-07 | Deadline ujian ditentukan klien | Tinggi | `src/pages/Index.jsx:56-60` |
| SEC-08 | Skor dihitung di klien | Tinggi | `src/utils/calculateScore.js:3-68` |
| SEC-09 | `setAdminRole` tidak berfungsi dan tidak terpakai | Sedang | `functions/index.js:39` |
| SEC-10 | Email pengguna ditampilkan penuh di tabel admin | Sedang | `src/pages/admin/ManageUser.jsx:471-473` |
| SEC-11 | API key Firebase dipakai pada URL REST dari browser | Sedang | `src/services/manageUser.js:52` |
| SEC-12 | Tidak ada validasi input di sisi server | Sedang | Tidak ada API backend |
| SEC-13 | `saveResult` menelan galat sehingga kegagalan tidak terlihat | Sedang | `src/services/fetchData.js:99-101` |
| SEC-14 | Tidak ada log audit operasi admin | Sedang | Tidak ditemukan kode log |
| SEC-15 | Field password dapat dibaca kandidat sendiri bila aturan mengizinkan | Tinggi | `users.password` pada dokumen yang dibaca `AuthGuard` |
| SEC-16 | Jawaban ujian dapat diubah dari `localStorage` sebelum submit | Sedang | `src/pages/Quiz.jsx:41-44`, `:113-117` |
| SEC-17 | Tidak ada pembatasan percobaan login di sisi aplikasi | Rendah | Bergantung Firebase Auth |
| SEC-18 | `googleLogin` tidak membuat dokumen `users` | Rendah | `src/store/authStore.js:74-82` |
| SEC-19 | Galat `handleLoginWithGoogle` memakai `e` yang tidak ada | Rendah | `src/auth/Login.jsx:28-30` |

### 3.2 Penyimpanan kredensial

| Aspek | Temuan |
| --- | --- |
| Lokasi | Field `password` pada dokumen `users/{uid}` |
| Isi | Password yang diketik admin saat membuat akun |
| Bentuk | String apa adanya, tanpa hash |
| Penulis | `src/services/manageUser.js:76` |
| Pembaca | `src/services/emailService.js:30`, tabel admin melalui `getUsers` |
| Kontrol | Tidak ada |

Bukti:

```js
await setDoc(doc(db, "users", newUid), {
  email: email.toLowerCase().trim(),
  displayName: name,
  password: password,
  role: role,
  ...
});
```

Prioritas: **Kritis**. Dampak: siapa pun yang dapat membaca dokumen `users` memperoleh password asli. Karena password juga dipakai untuk login, kebocoran dokumen berakibat pengambilalihan akun.

Rekomendasi:

1. Hapus penulisan field `password` dari `users`.
2. Gunakan mekanisme reset password Firebase atau tautan aktivasi sekali pakai.
3. Jika password awal harus dikomunikasikan, kirim melalui kanal aman dan jangan simpan.

### 3.3 Pengiriman password melalui EmailJS

| Aspek | Temuan |
| --- | --- |
| Lokasi | `src/services/emailService.js:27-38` |
| Data | `to_name`, `to_email`, `to_password` |
| Pihak ketiga | EmailJS |
| Kontrol | Tidak ada |

Prioritas: **Kritis**. Dampak: kredensial melewati penyedia pihak ketiga, tersimpan pada template dan log penyedia, serta berisiko terbaca jika akun EmailJS disalahgunakan.

Rekomendasi: kirim tautan aktivasi atau reset, bukan password. Pindahkan pengiriman ke server agar tidak bergantung pada kunci publik di browser.

### 3.4 Autentikasi

| Aspek | Temuan | Bukti |
| --- | --- | --- |
| Metode | Email/password dan Google | `src/store/authStore.js:22-82` |
| Persistensi | `browserSessionPersistence` | `authStore.js:52` |
| Logout | `signOut` dan hapus penanda lokal | `authStore.js:84-92` |
| Pemantauan sesi | `onAuthStateChanged` | `authStore.js:94-108` |
| Token manual | Tidak ada | Tidak ditemukan |

Penilaian: mekanisme autentikasi mengandalkan Firebase Auth dan tidak menyimpan token secara manual. Persistensi sesi per tab mengurangi risiko sesi tertinggal di komputer bersama. Namun, tidak ada pemeriksaan ulang peran dari token pada setiap operasi.

### 3.5 Otorisasi

| Lapisan | Mekanisme | Dapat dihindari klien? |
| --- | --- | --- |
| Rute UI | `ProtectedLayout` memeriksa `allowedRoles` | Ya |
| Tampilan tombol | Kondisi role di komponen | Ya |
| Basis data | Bergantung aturan Firestore | Tidak dapat diverifikasi |
| Server | Tidak ada | Tidak berlaku |

Bukti: `ProtectedLayout.jsx:14-16` hanya mengembalikan `Navigate` jika role tidak cocok. Pemeriksaan ini tidak mencegah pemanggilan SDK Firestore langsung dari konsol browser.

Prioritas: **Tinggi**. Dampak: pengguna dengan peran `user` yang mengetahui struktur koleksi dapat mencoba operasi tulis jika aturan Firestore mengizinkan.

Rekomendasi:

1. Terapkan aturan Firestore berbasis `request.auth` dan role pada dokumen pengguna.
2. Pindahkan operasi sensitif ke Cloud Functions yang memeriksa token.
3. Gunakan custom claims untuk peran dan periksa di aturan maupun server.

### 3.6 Hak akses admin dan kandidat

| Aktor | Hak di UI | Hak efektif terhadap data |
| --- | --- | --- |
| Kandidat | Index, Tutorial, Quiz | Menulis `users.examStatus`, `users.examStartTime`, `users.examEndTime`, `users.hasReviewed`, membuat `user_results` |
| Admin | Dashboard, kelola pengguna, hasil | Membaca seluruh `users` dan `user_results`, menulis profil, menghapus dokumen |
| Publik | Login, registrasi | Membuat akun baru melalui SDK atau REST |

Catatan: kandidat dapat menulis `users.hasReviewed` karena `startExam` mengirim field itu (`fetchData.js:120`). Field tersebut seharusnya hanya ditulis admin.

### 3.7 Aturan keamanan Firestore

**Belum dapat diverifikasi dari kode sumber.** Tidak ada `firestore.rules` di repository. `firebase.json` hanya memuat blok `functions`.

Konsekuensi: tidak mungkin membuktikan apakah:

- Kandidat hanya dapat membaca dokumennya sendiri.
- Field `password` tidak dapat dibaca kandidat.
- Operasi tulis dibatasi berdasarkan peran.
- Koleksi konfigurasi hanya dapat dibaca.

Prioritas: **Kritis**, karena seluruh model keamanan bergantung pada aturan ini.

Rekomendasi: simpan aturan di repository, terapkan prinsip tolak secara default, dan uji dengan emulator Firestore.

### 3.8 Validasi input

| Input | Validasi klien | Validasi server |
| --- | --- | --- |
| Form tambah pengguna | Nama wajib, format email, password wajib | Tidak ada |
| Form ubah pengguna | Nama wajib, format email | Tidak ada |
| Form login | `required` pada HTML | Firebase Auth |
| Form registrasi | Tidak ada validasi eksplisit | Firebase Auth |
| Impor XLSX | Kolom `Nama`, `Email`, `Password` dibaca tanpa validasi format | Tidak ada |
| Endpoint `setAdminRole` | Tidak ada | Pemeriksaan auth yang salah logika |
| Submit jawaban | Jumlah jawaban harus sama dengan jumlah soal | Tidak ada |

Bukti validasi klien: `AddUser.jsx:26-46`, `EditUser.jsx:41-57`, `Login.jsx:82-107`.

Dampak: data tidak valid dapat masuk ke Firestore, termasuk email duplikat dari impor yang tidak tertandai.

### 3.9 Akses data kandidat dan perlindungan data pribadi

| Data pribadi | Lokasi | Terlihat oleh |
| --- | --- | --- |
| Nama | `users.displayName`, `user_results.displayName` | Admin, kandidat terkait (jika aturan mengizinkan) |
| Email | `users.email`, `user_results.email` | Admin, kandidat terkait |
| Password | `users.password` | Siapa pun yang dapat membaca dokumen |
| Jabatan dan instansi | `users.position`, `users.company` | Admin |
| Jawaban | `user_results.answers` | Admin |
| Hasil psikologis | `user_results.report` | Admin |

Prioritas: **Tinggi** untuk password, **Sedang** untuk data pribadi lain.

Rekomendasi:

1. Hapus password dari basis data.
2. Batasi pembacaan `user_results` hanya untuk admin dan pemilik.
3. Pertimbangkan penyamaran email pada tampilan tabel.
4. Tetapkan masa retensi dan prosedur penghapusan data kandidat.

### 3.10 Penggunaan API key dan konfigurasi environment

| Aspek | Temuan | Bukti |
| --- | --- | --- |
| Sumber konfigurasi | Variabel `VITE_*` | `src/firebase.js:8-13` |
| Pengecualian `.env` | Ada | `.gitignore:11` |
| API key di URL | Ya, untuk Identity Toolkit | `src/services/manageUser.js:52` |
| API key di bundel | Ya, hasil build memuat konfigurasi Firebase | Sifat aplikasi klien |
| Pembatasan API key | Belum dapat diverifikasi | Tidak ada bukti di repo |
| App Check | Belum ditemukan | Tidak ada kode App Check |

Penilaian: API key Firebase memang dirancang untuk dipakai di klien. Namun, tanpa pembatasan domain dan App Check, endpoint Identity Toolkit dapat dipanggil dari luar aplikasi. Pengiriman password melalui URL tidak terjadi; password ada di body, tetapi API key terlihat di URL dan log proksi.

Rekomendasi: aktifkan pembatasan HTTP referrer untuk API key, aktifkan App Check, dan pindahkan pembuatan akun ke server.

### 3.11 Keamanan Cloud Functions

| Aspek | Temuan | Bukti |
| --- | --- | --- |
| Fungsi | `setAdminRole` | `functions/index.js:38-53` |
| Trigger | HTTPS callable v1 | `functions/index.js:38` |
| Pemeriksaan auth | Ada, tetapi salah logika | `functions/index.js:39` |
| Efek | Menetapkan custom claim `role: admin` | `functions/index.js:48` |
| Dipanggil frontend | Tidak | Tidak ada `httpsCallable` |
| Status deploy | Belum dapat diverifikasi | Tidak ada bukti |

Analisis bug:

```js
if (!context.auth || !context.auth.token.role !== "admin") {
```

Urutan evaluasi:

1. `context.auth.token.role` dievaluasi.
2. `!` mengubahnya menjadi boolean.
3. Boolean dibandingkan dengan string `"admin"` memakai `!==`.
4. Hasil selalu `true`.

Karena `||` bernilai benar, fungsi selalu melempar `permission-denied`. Jika diperbaiki, tetap muncul masalah baru: siapa yang berwenang menetapkan admin pertama, dan bagaimana claim disinkronkan dengan `users.role`.

Rekomendasi: perbaiki kondisi, tambahkan mekanisme bootstrap admin yang terkontrol, atau hapus fungsi jika role tetap berbasis Firestore.

### 3.12 Potensi manipulasi skor dari sisi klien

| Celah | Mekanisme | Dampak |
| --- | --- | --- |
| Jawaban diubah sebelum submit | `localStorage.temp_answers` dapat diedit | Skor berubah |
| Waktu ujian diubah | `examEndTime` dikirim dari klien | Ujian dapat diperpanjang |
| Status ujian diubah | Klien menulis `examStatus` dan `hasReviewed` | Status dapat dipalsukan |
| Perhitungan skor di klien | `calculateScore` berjalan di browser | Hasil dapat dimodifikasi sebelum disimpan |
| Data hasil ditulis langsung | Klien menulis `user_results` | Dokumen hasil dapat dipalsukan |

Prioritas: **Tinggi**. Dampak: integritas hasil tes tidak dapat dijamin untuk keperluan rekrutmen.

Rekomendasi:

1. Hitung skor di server dari jawaban yang diterima.
2. Tetapkan deadline di server dengan `serverTimestamp`.
3. Tolak penulisan `examStatus` dan `hasReviewed` dari klien.
4. Simpan jawaban secara bertahap ke server dengan token sesi ujian.
5. Tambahkan tanda tangan atau hash pada dokumen hasil.

### 3.13 Akses tidak sah

| Skenario | Kemungkinan | Kontrol saat ini |
| --- | --- | --- |
| Kandidat membuka rute admin lewat URL | Terhalang di UI | `ProtectedLayout` |
| Kandidat memanggil SDK Firestore langsung | Bergantung aturan | Tidak dapat diverifikasi |
| Pengguna luar membuat akun lewat REST | Mungkin jika API key tidak dibatasi | Tidak ada App Check |
| Akses dokumen kandidat lain | Bergantung aturan | Tidak dapat diverifikasi |
| Eskalasi peran melalui `setAdminRole` | Tidak, karena fungsi selalu menolak | Bug justru memblokir |

### 3.14 Pengelolaan sesi dan token

| Aspek | Temuan | Bukti |
| --- | --- | --- |
| Penyimpanan token | Dikelola Firebase SDK | `src/firebase.js:20` |
| Mode persistensi | Per sesi browser | `authStore.js:52` |
| Token di kode aplikasi | Tidak ada | Tidak ditemukan |
| Pembaruan token | Otomatis oleh SDK | Tidak ada kode khusus |
| Pemeriksaan ulang peran | Hanya saat mount `AuthGuard` | `AuthGuard.jsx:16-40` |

Catatan: perubahan role di Firestore tidak langsung tercermin pada sesi yang sedang berjalan sampai `AuthGuard` membaca ulang dokumen. Tidak ada mekanisme pencabutan sesi paksa.

## 4. Penjelasan teknis

Model keamanan aplikasi bertumpu pada dua hal: Firebase Authentication untuk identitas, dan aturan Firestore untuk pembatasan data. Karena aturan Firestore tidak ada di repository, satu-satunya kontrol yang dapat dibuktikan adalah pemeriksaan di sisi klien. Pemeriksaan klien tidak dapat dianggap sebagai kontrol keamanan, karena kode yang berjalan di browser sepenuhnya berada di bawah kendali pengguna.

Temuan paling berat adalah penyimpanan password plaintext. Kombinasi penyimpanan plaintext dan pengiriman melalui EmailJS membuat password kandidat terekspos pada dua titik sekaligus. Karena password juga dipakai untuk login, ini bukan hanya masalah privasi data, tetapi masalah pengambilalihan akun.

Temuan berikutnya adalah integritas hasil. Skor dihitung di klien, deadline ditentukan klien, dan hasil ditulis langsung oleh klien. Untuk aplikasi rekrutmen, ini melemahkan nilai bukti hasil tes. Perbaikan memerlukan pemindahan perhitungan dan validasi ke server.

## 5. Diagram atau tabel terkait

```mermaid
flowchart TD
    A[Klien] -->|ID token| B[Firebase Auth]
    A -->|tulis langsung| C[(Firestore)]
    A -->|API key di URL| D[Identity Toolkit]
    A -->|password plaintext| E[EmailJS]
    C -.->|aturan tidak ada di repo| F[Tidak dapat diaudit]
    G[Cloud Function] -.->|bug logika| B
```

| Kebutuhan | Lokasi |
| --- | --- |
| Ringkasan temuan | Bagian 3.1 |
| Kredensial | Bagian 3.2 dan 3.3 |
| Otorisasi | Bagian 3.5 |
| Aturan Firestore | Bagian 3.7 |
| Manipulasi skor | Bagian 3.12 |
| Sesi dan token | Bagian 3.14 |

## 6. Referensi file sumber

| Topik | Berkas |
| --- | --- |
| Penulisan password | `src/services/manageUser.js:73-84` |
| Pengiriman password | `src/services/emailService.js:27-38` |
| Otorisasi rute | `src/components/security/AuthGuard.jsx`, `ProtectedLayout.jsx` |
| Autentikasi | `src/store/authStore.js` |
| Penulisan status ujian | `src/services/fetchData.js:104-125` |
| Skoring klien | `src/utils/calculateScore.js` |
| Cloud Function | `functions/index.js` |
| Konfigurasi | `firebase.json`, `src/firebase.js`, `.gitignore` |
| Validasi form | `src/components/admin/AddUser.jsx`, `EditUser.jsx` |

## 7. Keterbatasan dan hal yang belum dapat diverifikasi

1. **Belum dapat diverifikasi dari kode sumber:** aturan Firestore produksi. Bukti yang dibutuhkan: `firestore.rules` yang aktif.
2. **Belum dapat diverifikasi dari kode sumber:** pembatasan API key dan status App Check. Bukti yang dibutuhkan: tangkapan konfigurasi Google Cloud Console.
3. **Belum dapat diverifikasi dari kode sumber:** status deployment `setAdminRole`. Bukti yang dibutuhkan: daftar fungsi terdeploy.
4. **Belum dapat diverifikasi dari kode sumber:** konfigurasi template EmailJS dan retensi data di penyedia. Bukti yang dibutuhkan: pengaturan akun EmailJS.
5. **Belum dapat diverifikasi dari kode sumber:** apakah ada kebijakan perlindungan data pribadi institusi yang berlaku. Bukti yang dibutuhkan: dokumen kebijakan dari kampus.
6. **Belum dapat diverifikasi dari kode sumber:** apakah ada insiden kebocoran sebelumnya. Bukti yang dibutuhkan: catatan insiden dari pengelola sistem.
