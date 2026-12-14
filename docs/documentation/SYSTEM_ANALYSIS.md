# SYSTEM_ANALYSIS.md — Analisis Sistem Berjalan

> **Catatan revisi (Desember 2026).** Dokumen ini adalah hasil audit awal dan
> menggambarkan kondisi **EXISTING**, sebelum lapisan API Express ditambahkan.
> Kondisi setelah implementasi dijelaskan di dokumen terpisah.
> Perubahan proses setelah implementasi: `ARCHITECTURE.md` bagian 6.

## 1. Tujuan dokumentasi

Mendokumentasikan proses bisnis yang benar-benar berjalan pada aplikasi, berdasarkan penelusuran kode, bukan asumsi. Setiap proses disertai aktor, langkah, bukti kode, dan status implementasi.

## 2. Ruang lingkup

Mencakup sepuluh proses: login, pengelolaan akun, pengelolaan kandidat, pelaksanaan tes, penyimpanan jawaban, perhitungan skor, penyimpanan hasil, interpretasi hasil, melihat dan membandingkan kandidat, serta administrasi. Proses yang tidak ditemukan tidak dibuat alurnya.

## 3. Hasil audit

### 3.1 Ringkasan proses dan status

| Proses | Status | Bukti utama |
| --- | --- | --- |
| Login email/password | Aktif | `src/auth/Login.jsx:17-26`, `src/store/authStore.js:49-72` |
| Login Google | Sebagian aktif, dokumen `users` tidak dibuat | `src/store/authStore.js:74-82` |
| Registrasi mandiri | Aktif, navigasi tujuan tidak valid | `src/auth/Register.jsx:12-20` |
| Kelola akun oleh admin | Aktif | `src/services/manageUser.js:43-113` |
| Impor kandidat XLSX | Aktif | `src/components/import/ImportUser.jsx:19-45` |
| Kirim email kandidat | Aktif | `src/services/emailService.js:10-54` |
| Mulai tes | Aktif, deadline di klien | `src/pages/Index.jsx:54-66`, `fetchData.js:114-125` |
| Jawab 90 soal | Aktif | `src/pages/Quiz.jsx:258-266`, `shared/scoring/data/questions.json` |
| Autosimpan jawaban | Aktif di `localStorage` | `src/pages/Quiz.jsx:41-44`, `:113-117` |
| Hitung skor | Aktif di klien | `src/utils/calculateScore.js:3-68` |
| Simpan hasil | Aktif | `src/services/fetchData.js:79-102` |
| Interpretasi hasil | Aktif di klien | `src/utils/generateReport.js:3-39` |
| Lihat hasil kandidat | Aktif | `src/pages/admin/TestResult.jsx:67-107`, `DetailTestResult.jsx:16-20` |
| Bandingkan kandidat | Aktif di klien | `src/pages/admin/TestResult.jsx:229-258` |
| Tandai hasil sudah direview | Aktif | `src/services/manageUser.js:115-124`, `TestResult.jsx:109-114` |
| Reset progres kandidat | Aktif | `src/services/manageUser.js:126-155` |
| Ekspor PDF | Aktif | `src/components/export/UserReportPDF.jsx`, `PreviewPDF.jsx` |
| Otorisasi sisi server | Belum ditemukan | Tidak ada API backend |
| Audit log aktivitas | Belum ditemukan | Tidak ada koleksi atau penulisan log |
| Notifikasi hasil otomatis | Belum ditemukan | Tidak ada kode pengiriman hasil otomatis |

### 3.2 Tabel aktor, aktivitas, dan hasil

| Aktor | Aktivitas | Hasil | Bukti |
| --- | --- | --- | --- |
| Publik | Membuka halaman login/registrasi | Sesi atau pesan galat | `App.jsx:24-25`, `Login.jsx:17-26` |
| Kandidat | Login | Sesi Auth dan role dari `users` | `authStore.js:49-72` |
| Kandidat | Melihat tutorial | `localStorage.tutorialDone = "true"` | `TutorialScreen.jsx:16` |
| Kandidat | Memulai tes | `users.examStatus = "in_progress"`, `examStartTime`, `examEndTime` | `fetchData.js:114-125` |
| Kandidat | Menjawab soal | Objek jawaban di state dan `localStorage` | `Quiz.jsx:258-266`, `:113-117` |
| Kandidat | Submit | Dokumen `user_results`, `users.examStatus` diperbarui | `Quiz.jsx:230-241` |
| Kandidat | Melihat hasil ringkas | Layar konfirmasi tanpa rincian skor | `ResultScreen.jsx:6-60` |
| Admin | Login | Diarahkan ke dashboard | `AuthGuard.jsx:58`, `:65` |
| Admin | Melihat statistik | Ringkasan total user, selesai, bulan ini, pending | `DashboardAdmin.jsx:129-137` |
| Admin | Menambah pengguna | Akun Auth dan dokumen `users` | `manageUser.js:43-90` |
| Admin | Mengubah pengguna | Perubahan `email`, `displayName`, `role` | `manageUser.js:92-104` |
| Admin | Menghapus pengguna | Dokumen `users` dihapus | `manageUser.js:106-113` |
| Admin | Impor kandidat | Beberapa akun dan dokumen baru | `ImportPreview.jsx:18-59` |
| Admin | Kirim email | Email terkirim, `users.emailSentAt` terisi | `emailService.js:10-54` |
| Admin | Review hasil | `users.hasReviewed` berubah | `manageUser.js:115-124` |
| Admin | Bandingkan kandidat | Tampilan perbandingan di klien | `CompareModal.jsx` |
| Admin | Ekspor PDF | Berkas PDF berisi laporan | `UserReportPDF.jsx` |

## 4. Penjelasan teknis

### 4.1 Proses login

| Langkah | Aksi | Komponen | Bukti |
| --- | --- | --- | --- |
| 1 | Pengguna mengisi email dan password | `Login` | `Login.jsx:82-107` |
| 2 | Form dikirim, memanggil `login` | `Login` | `Login.jsx:17-22` |
| 3 | Persistensi disetel ke `browserSessionPersistence` | `authStore` | `authStore.js:52` |
| 4 | Firebase memverifikasi kredensial | Firebase Auth | `authStore.js:54-58` |
| 5 | Dokumen `users/{uid}` dibaca untuk role | Firestore | `authStore.js:60-65` |
| 6 | Navigasi ke `/Index` | Router | `Login.jsx:22` |
| 7 | `AuthGuard` membaca ulang data dan mengarahkan sesuai role | `AuthGuard` | `AuthGuard.jsx:42-69` |

Catatan: `Login.jsx:22` selalu mengarahkan ke `/Index`, tetapi `AuthGuard.jsx:57-60` akan memindahkan admin ke `/admin/dashboard`.

### 4.2 Sequence diagram — login dan penentuan peran (EXISTING)

```mermaid
sequenceDiagram
    actor P as Pengguna
    participant UI as Login.jsx
    participant AUTH as authStore.js
    participant FA as Firebase Auth
    participant DB as Cloud Firestore
    participant G as AuthGuard
    P->>UI: isi email dan password
    UI->>AUTH: login(email, password)
    AUTH->>FA: setPersistence(browserSessionPersistence)
    AUTH->>FA: signInWithEmailAndPassword
    FA-->>AUTH: userCredential
    AUTH->>DB: getDoc(users/{uid})
    DB-->>AUTH: data role
    AUTH-->>UI: { success, user, role }
    UI->>G: navigate("/Index")
    G->>DB: getDoc(users/{uid})
    DB-->>G: data userData dan role
    G-->>P: render rute sesuai role
```

### 4.3 Activity diagram — login (EXISTING)

```mermaid
flowchart TD
    A[Mulai] --> B[Isi email dan password]
    B --> C[Submit form]
    C --> D[setPersistence]
    D --> E[signInWithEmailAndPassword]
    E --> F{Berhasil?}
    F -->|tidak| G[Tampilkan pesan galat]
    G --> B
    F -->|ya| H[getDoc users uid]
    H --> I[Rekam role]
    I --> J[Navigasi ke Index]
    J --> K[AuthGuard membaca ulang profil]
    K --> L{role admin?}
    L -->|ya| M[Dashboard admin]
    L -->|tidak| N[Halaman Index]
    M --> O[Selesai]
    N --> O
```

### 4.4 Proses pengelolaan akun

| Operasi | Fungsi | Efek | Bukti |
| --- | --- | --- | --- |
| Daftar user | `getUsers` | Langganan realtime `users` | `manageUser.js:18-27` |
| Tambah user | `addUser` | Akun Auth via REST lalu dokumen `users` | `manageUser.js:43-90` |
| Ubah user | `editUser` | Update `email`, `displayName`, `role` | `manageUser.js:92-104` |
| Hapus user | `deleteUser` | Hapus dokumen `users` saja | `manageUser.js:106-113` |
| Reset progres | `resetStatusUser` | Batch reset field dan hapus hasil | `manageUser.js:126-155` |

Catatan penting: `deleteUser` tidak menghapus akun Firebase Authentication. Akun tetap dapat login, tetapi dokumen profilnya hilang sehingga role jatuh ke default di UI. `editUser` juga tidak memperbarui email pada akun Auth.

### 4.5 Proses pendaftaran dan pengelolaan kandidat

Dua jalur ditemukan:

1. **Registrasi mandiri.** `Register.jsx:12-20` memanggil `register`, yang membuat akun Auth, memperbarui profil, lalu menulis `users/{uid}` dengan `role: "user"`. Navigasi akhir menuju `/auth/Login`, padahal rute terdaftar adalah `/Login` (`App.jsx:24`). Akibatnya pengguna mendarat pada rute tidak dikenal lalu dialihkan ke `/`.
2. **Pembuatan oleh admin.** `AddUser.jsx:48-55` mengirim `formData` ke `ManageUser.handleAddUser`, yang memanggil `addUser`. Akun dibuat lewat REST `accounts:signUp`, lalu dokumen `users` ditulis. `ManageUser.jsx:72` hanya mengirim empat argumen, sehingga `position` dan `company` bernilai `undefined` dan disimpan sebagai `"-"`.

Jalur impor: `ImportUser` membaca XLSX, `checkExistingUsers` menandai duplikat berdasarkan email, `ImportPreview.startImport` memanggil `onConfirm` yaitu `addUser` untuk setiap baris valid.

### 4.6 Process pelaksanaan tes

| Langkah | Aksi | Bukti |
| --- | --- | --- |
| 1 | Kandidat harus menyelesaikan tutorial | `Index.jsx:39-45` |
| 2 | `handleExamStart` menetapkan durasi 15 menit | `Index.jsx:56-58` |
| 3 | `startExam` menulis status dan waktu ke `users` | `fetchData.js:114-125` |
| 4 | Navigasi ke `/Quiz` | `Index.jsx:62` |
| 5 | `ExamGuard` memeriksa `examStatus` dan `examEndTime` | `ExamGuard.jsx:16-40` |
| 6 | `Quiz` memuat soal dari JSON lokal | `Quiz.jsx:94-99` |
| 7 | `Quiz` membaca `examStartTime` dan `examEndTime` dari Firestore | `Quiz.jsx:71-92` |
| 8 | Timer utama berjalan sampai `actualDeadline` | `Quiz.jsx:122-155` |
| 9 | Jika waktu habis dan jawaban belum lengkap, ditawarkan 5 menit tambahan | `Quiz.jsx:136-150` |
| 10 | Jika waktu tambahan habis, submit paksa dengan status `uncompleted` | `Quiz.jsx:167-177` |

### 4.7 Activity diagram — pelaksanaan tes (EXISTING)

```mermaid
flowchart TD
    A[Index] --> B{tutorialDone?}
    B -->|belum| C[Buka Tutorial]
    C --> D[set tutorialDone]
    D --> A
    B -->|sudah| E[Klik Ikuti Tes]
    E --> F[startExam 15 menit]
    F --> G[Navigate /Quiz]
    G --> H[ExamGuard cek status dan deadline]
    H -->|selesai atau lewat| I[Redirect /index]
    H -->|boleh| J[Muat 90 soal JSON]
    J --> K[Pilih jawaban A atau B]
    K --> L[Simpan ke localStorage]
    L --> M{Waktu habis?}
    M -->|belum| K
    M -->|ya, semua terjawab| N[Submit otomatis]
    M -->|ya, belum lengkap| O[Tawarkan 5 menit tambahan]
    O --> P{Waktu tambahan habis?}
    P -->|ya| Q[Submit paksa uncompleted]
    P -->|belum| K
    N --> R[Simpan hasil]
    Q --> R
    R --> S[ResultScreen]
```

### 4.8 Proses penyimpanan jawaban

Jawaban disimpan dalam dua tempat:

1. **State dan `localStorage`.** `Quiz` menyimpan objek `answers` dengan kunci nomor soal dan nilai `"A"` atau `"B"` (`Quiz.jsx:41-44`, `:113-117`, `:258-266`). Kunci `temp_answers` dihapus setelah submit berhasil (`Quiz.jsx:240`).
2. **Firestore.** Jawaban dikirim ke `saveResult` dan ditulis sebagai field `answers` di dokumen `user_results` (`fetchData.js:89-98`).

Tidak ada penyimpanan jawaban per soal ke server selama ujian berlangsung. Jika tab ditutup dan `localStorage` dibersihkan, jawaban hilang.

### 4.9 Proses perhitungan skor

| Langkah | Aksi | Bukti |
| --- | --- | --- |
| 1 | Inisialisasi 20 dimensi bernilai 0 | `calculateScore.js:6-27` |
| 2 | Iterasi setiap kunci jawaban | `calculateScore.js:33` |
| 3 | Normalisasi jawaban ke huruf besar | `calculateScore.js:34` |
| 4 | Filter aturan yang cocok pada `number` dan `answer` | `calculateScore.js:38-41` |
| 5 | Tambah 1 poin untuk setiap aturan yang cocok | `calculateScore.js:56-61` |
| 6 | Kembalikan objek skor | `calculateScore.js:65` |

Detail lengkap dan temuan ada di `PAPI_SCORING_DOCUMENTATION.md`.

### 4.10 Sequence diagram — submit dan penyimpanan hasil (EXISTING)

```mermaid
sequenceDiagram
    actor K as Kandidat
    participant Q as Quiz.jsx
    participant CS as calculateScore
    participant GR as generateReport
    participant TT as getTopTraits
    participant FD as fetchData.js
    participant DB as Firestore
    K->>Q: Klik submit
    Q->>Q: validasi kelengkapan jawaban
    Q->>CS: calculateScore(answers, scoringRules)
    CS-->>Q: skor 20 dimensi
    Q->>GR: generateReport(skor, analysisRules, traits)
    GR-->>Q: array report
    Q->>TT: getTopTraits(report)
    TT-->>Q: tiga trait teratas
    Q->>FD: saveResult({user, answers, report, duration, topTraits})
    FD->>DB: setDoc user_results/{uid}_{timestamp}
    Q->>FD: updateExamStatus(status)
    FD->>DB: updateDoc users/{uid}
    Q-->>K: ResultScreen
```

### 4.11 Proses penyimpanan hasil

| Aspek | Temuan | Bukti |
| --- | --- | --- |
| ID dokumen | `<uid>_<Date.now()>` | `fetchData.js:88` |
| Waktu | `serverTimestamp()` | `fetchData.js:95` |
| Data tersimpan | `uid`, `displayName`, `email`, `duration`, `answers`, `submittedAt`, `report`, `topTraits` | `fetchData.js:89-98` |
| `status` | Dikirim oleh pemanggil, tidak ditulis | `Quiz.jsx:237` vs `fetchData.js:89-98` |
| Penanganan galat | Hanya `console.error`, pemanggil tidak menerima kegagalan | `fetchData.js:99-101` |

Karena `saveResult` menelan galat, `Quiz` tetap melanjutkan ke `ResultScreen` meskipun penyimpanan gagal. Kandidat bisa melihat layar selesai tanpa hasil tersimpan.

### 4.12 Proses interpretasi hasil

1. `generateReport` membaca `traits[traitCode]` (`generateReport.js:9`).
2. Label diambil dari rentang `analysisRules` berdasarkan skor (`generateReport.js:12-15`).
3. Interpretasi diambil dari `traitDetail.interpretations` berdasarkan rentang `min`–`max` (`generateReport.js:17-23`).
4. Hasil berupa array objek berisi `trait`, `score`, `category`, `description`, `label`, `interpretation` (`generateReport.js:25-32`).

Temuan: rentang label hanya dua, `0-4` `LOW ANALYSIS` dan `5-9` `HIGH ANALYSIS` (`shared/scoring/data/analysisRules.json`). Label ini tidak membedakan arah dimensi dan sama untuk semua trait.

### 4.13 Proses melihat dan membandingkan kandidat

| Langkah | Aksi | Bukti |
| --- | --- | --- |
| 1 | Admin membuka `/admin/test-result` | `App.jsx:43` |
| 2 | `TestResult` berlangganan `user_results` dan `users` | `TestResult.jsx:67-94` |
| 3 | Data digabung berdasarkan `result.uid === user.id` | `TestResult.jsx:97-107` |
| 4 | Pencarian dan filter status dilakukan di klien | `TestResult.jsx:117-133` |
| 5 | Pemilihan minimal dua kandidat membuka `CompareModal` | `TestResult.jsx:229-258` |
| 6 | `CompareModal` mengelompokkan report per `category` | `CompareModal.jsx:12-30` |
| 7 | Ekspor PDF memakai `UserReportPDF` dan `getDisplayReport` | `TestResult.jsx:371-382`, `UserReportPDF.jsx:17` |

Catatan: `updateStatusReview(uid, ...)` menulis ke `users/{uid}`. Nilai `uid` berasal dari `result.uid`, sehingga cocok dengan ID dokumen `users`. Jika dokumen `users` sudah dihapus, pembaruan status gagal tanpa pesan yang jelas.

### 4.14 Proses administrasi

| Proses | Mekanisme | Bukti |
| --- | --- | --- |
| Statistik dashboard | Hitung di klien dari hasil query | `DashboardAdmin.jsx:50-147` |
| Kirim email massal | Pilih baris, `sendEmail`, tandai `emailSentAt` | `ManageUser.jsx:245-290`, `emailService.js:10-54` |
| Duplikasi kandidat | Query `where("email", "in", batch)` per 30 email | `importService.js:31-41` |
| Reset progres | `writeBatch` menghapus `user_results` dan mereset user | `manageUser.js:126-155` |

### 4.15 Identifikasi masalah dan keterbatasan sistem existing

| No | Masalah | Dampak | Bukti |
| --- | --- | --- | --- |
| 1 | Tidak ada API backend | Tidak ada validasi dan otorisasi terpusat | Tidak ditemukan kode server aktif |
| 2 | Password plaintext di Firestore | Kredensial dapat dibaca | `manageUser.js:76` |
| 3 | Password dikirim melalui EmailJS | Kredensial melewati pihak ketiga | `emailService.js:30` |
| 4 | Otorisasi hanya di klien | Operasi sensitif dapat dipanggil di luar UI | `ProtectedLayout.jsx:14-16` |
| 5 | Hapus user tidak menghapus akun Auth | Akun yatim tetap bisa login | `manageUser.js:106-113` |
| 6 | Deadline dihitung di klien | Waktu ujian dapat dimanipulasi | `Index.jsx:56-60` |
| 7 | `saveResult` menelan galat | Hasil bisa hilang tanpa peringatan | `fetchData.js:99-101` |
| 8 | `status` tidak tersimpan | Status `uncompleted` tidak tercatat | `Quiz.jsx:237`, `fetchData.js:89-98` |
| 9 | Registrasi mengarah ke rute salah | Pengalaman pengguna rusak | `Register.jsx:16` vs `App.jsx:24` |
| 10 | Google login tanpa dokumen `users` | Role tidak konsisten | `authStore.js:74-82` |
| 11 | `handleLoginWithGoogle` memakai `e` yang tidak ada | Galat runtime bila tombol dipakai | `Login.jsx:28-37` |
| 12 | Aturan soal 81 pilihan A menambah dua dimensi | Bukan cacat: pilihan A menambah G dan L, pilihan B tidak menambah apa pun. Total maksimum 91 untuk A dan 89 untuk B | `shared/scoring/data/scoringRules.json` |
| 13 | Kunci `msx` pada traits X | Rentang 4–5 tidak mendapat interpretasi | `shared/scoring/data/traits.json` |
| 14 | Rentang traits G mulai dari 3 | Skor 0–2 dan 8–9 tanpa interpretasi | `shared/scoring/data/traits.json` |
| 15 | Impor `../timer` dan `../sidebar` bergantung pada sistem berkas case-insensitive | Build di Linux berpotensi gagal | `FormQuestion.jsx:3-4` |
| 16 | Tidak ada pengujian otomatis | Regresi tidak terdeteksi | Tidak ada berkas uji atau skrip `test` |

## 5. Diagram atau tabel terkait

| Diagram | Lokasi |
| --- | --- |
| Sequence login | Bagian 4.2 |
| Activity login | Bagian 4.3 |
| Activity pelaksanaan tes | Bagian 4.7 |
| Sequence submit dan simpan hasil | Bagian 4.10 |
| Tabel aktor, aktivitas, hasil | Bagian 3.2 |
| Tabel masalah | Bagian 4.15 |

## 6. Referensi file sumber

| Proses | Berkas |
| --- | --- |
| Login dan registrasi | `src/auth/Login.jsx`, `src/auth/Register.jsx`, `src/store/authStore.js` |
| Otorisasi | `src/components/security/AuthGuard.jsx`, `ProtectedLayout.jsx`, `ExamGuard.jsx` |
| Ujian | `src/pages/Index.jsx`, `src/pages/Quiz.jsx`, `src/components/exam/FormQuestion.jsx` |
| Skoring | `src/utils/calculateScore.js`, `generateReport.js`, `getTopTraits.js` |
| Data hasil | `src/services/fetchData.js`, `src/services/manageUser.js` |
| Admin | `src/pages/admin/DashboardAdmin.jsx`, `ManageUser.jsx`, `TestResult.jsx`, `DetailTestResult.jsx` |
| Email dan impor | `src/services/emailService.js`, `src/services/importService.js` |

## 7. Keterbatasan dan hal yang belum dapat diverifikasi

1. **Belum dapat diverifikasi dari kode sumber:** apakah proses bisnis di HRD mensyaratkan tahap tambahan di luar aplikasi, seperti wawancara atau verifikasi berkas. Bukti yang dibutuhkan: SOP rekrutmen dari HRD.
2. **Belum dapat diverifikasi dari kode sumber:** siapa yang berwenang menetapkan admin pertama. Tidak ada mekanisme bootstrap di repository. Bukti yang dibutuhkan: prosedur operasional atau dokumentasi konsol Firebase.
3. **Belum dapat diverifikasi dari kode sumber:** apakah halaman `/Register` memang dipakai atau sengaja ditutup untuk publik. Bukti yang dibutuhkan: konfirmasi pengelola sistem.
4. **Belum dapat diverifikasi dari kode sumber:** jumlah pasti duplikasi hasil tes per kandidat di produksi. Bukti yang dibutuhkan: agregasi `user_results` per `uid`.
5. **Belum dapat diverifikasi dari kode sumber:** perilaku aturan Firestore terhadap operasi tulis dari klien. Bukti yang dibutuhkan: aturan yang berlaku.
