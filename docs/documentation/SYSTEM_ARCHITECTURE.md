# SYSTEM_ARCHITECTURE.md — Arsitektur Sistem

> **Catatan revisi (Desember 2026).** Dokumen ini adalah hasil audit awal dan
> menggambarkan kondisi **EXISTING**, sebelum lapisan API Express ditambahkan.
> Kondisi setelah implementasi dijelaskan di dokumen terpisah.
> Arsitektur setelah implementasi: `ARCHITECTURE.md`.

## 1. Tujuan dokumentasi

Mendokumentasikan arsitektur sistem yang benar-benar berjalan pada repository, hubungan antarkomponen, alur pertukaran data, serta kelemahan dan potensi pengembangannya. Diagram kondisi existing dan usulan dipisahkan secara tegas.

## 2. Ruang lingkup

Mencakup lapisan antarmuka, lapisan akses data pada browser, layanan Firebase, layanan eksternal, dan Cloud Functions. Tidak mencakup detail algoritma skoring (lihat `PAPI_SCORING_DOCUMENTATION.md`) dan tidak mencakup detail kontrak endpoint (lihat `API_DOCUMENTATION.md`).

## 3. Hasil audit

### 3.1 Karakteristik arsitektur existing

| Aspek | Temuan | Bukti |
| --- | --- | --- |
| Jenis aplikasi | Single Page Application statis | `vite.config.js:6-9`, `package.json:9` |
| Pola backend | Backend-as-a-Service (Firebase), tanpa server aplikasi sendiri | `src/firebase.js:1-24` |
| Lokasi logika bisnis | Seluruhnya di klien | `src/utils/*.js`, `src/services/*.js` |
| Lokasi otorisasi | Klien (`AuthGuard`, `ProtectedLayout`), role dari Firestore | `src/components/security/AuthGuard.jsx:25`, `ProtectedLayout.jsx:14-16` |
| Jalur data utama | SDK klien langsung ke Firestore | `src/services/fetchData.js`, `manageUser.js` |
| Endpoint HTTP buatan sendiri | Tidak ada | Tidak ditemukan `fetch` ke domain sendiri |
| Endpoint HTTP pihak ketiga | Satu: Identity Toolkit `accounts:signUp` | `src/services/manageUser.js:52` |
| Kode server | Satu Cloud Function callable yang tidak dipakai | `functions/index.js:38-53` |
| Deployment UI | GitHub Pages dengan `base` subpath | `package.json:2,9`, `vite.config.js:8` |
| Deployment Functions | Dikonfigurasi, status deploy tidak diketahui | `firebase.json:2-15` |

### 3.2 Komponen dan tanggung jawab

| Komponen | Berkas | Tanggung jawab | Status |
| --- | --- | --- | --- |
| Bootstrap aplikasi | `src/main.jsx`, `src/App.jsx` | Memasang router dan guard | Aktif |
| Guard autentikasi | `src/components/security/AuthGuard.jsx` | Berlangganan status auth, membaca role, mengarahkan rute | Aktif |
| Guard peran | `src/components/security/ProtectedLayout.jsx` | Membatasi rute berdasarkan `allowedRoles` | Aktif |
| Guard ujian | `src/components/security/ExamGuard.jsx` | Memeriksa `examStatus` dan `examEndTime` | Aktif |
| Store autentikasi | `src/store/authStore.js` | Registrasi, login, logout, pembacaan profil | Aktif |
| Layanan pengguna | `src/services/manageUser.js` | CRUD pengguna, pembacaan hasil, reset progres | Aktif |
| Layanan hasil dan ujian | `src/services/fetchData.js` | Simpan hasil, mulai ujian, ubah status | Aktif |
| Layanan impor | `src/services/importService.js` | Baca XLSX, deteksi duplikat, buat password | Aktif |
| Layanan email | `src/services/emailService.js` | Kirim email via EmailJS, tandai `emailSentAt` | Aktif |
| Sumber data statis | `src/services/fetchJson.js`, `shared/scoring/data/*.json` | Soal, aturan skoring, traits, aturan analisis | Aktif |
| Mesin skoring | `src/utils/calculateScore.js` | Menghitung 20 dimensi | Aktif |
| Penyusun laporan | `src/utils/generateReport.js` | Menggabungkan skor dengan traits dan label | Aktif |
| Pemilih trait utama | `src/utils/getTopTraits.js` | Mengambil tiga trait tertinggi | Aktif |
| Pembaca konfigurasi Firestore | `src/services/fetchData.js:14-77` | Membaca soal dan konfigurasi dari Firestore | Tidak aktif |
| Cloud Function | `functions/index.js` | Menetapkan custom claim admin | Tidak aktif |
| Fungsi hasil alternatif | `src/utils/calcuateResult.js` | Versi lain perhitungan hasil | Tidak aktif, impor modul hilang |
| Fungsi bantu hasil | `src/services/getUserResults.js:17-43` | `getScores`, `getTraits` | Tidak aktif, `getTraits` memakai `results.Map` |
| Timer duplikat | `src/utils/timer.js` | Timer berbasis `localStorage` | Tidak aktif, komponen memakai `src/components/Timer.jsx` |

### 3.3 Hubungan frontend dengan Firebase

```mermaid
flowchart LR
    subgraph Browser
        UI[Komponen React]
        SVC[Layanan src/services]
        UTL[Utilitas src/utils]
        AUTHGUARD[AuthGuard]
        SDKF[Firebase Auth SDK]
        SDKDB[Firestore SDK]
    end
    subgraph Firebase
        FA[Firebase Authentication]
        FS[(Cloud Firestore)]
    end
    UI --> AUTHGUARD
    UI --> SVC
    UI --> UTL
    AUTHGUARD --> SDKF
    AUTHGUARD --> SDKDB
    SVC --> SDKDB
    SVC --> SDKF
    SDKF --> FA
    SDKDB --> FS
```

### 3.4 Hubungan dengan layanan eksternal

```mermaid
flowchart LR
    B[Browser]
    IT[Identity Toolkit REST]
    EJ[EmailJS]
    GH[GitHub Pages]
    GF[Google Fonts]
    B -->|POST accounts:signUp| IT
    B -->|send email| EJ
    GH -->|menyajikan bundel statis| B
    B -->|memuat font| GF
```

### 3.5 Alur komunikasi dan pertukaran data

| Interaksi | Pemicu | Data | Bukti |
| --- | --- | --- | --- |
| Autentikasi email/password | Form login atau registrasi | Email, password | `src/store/authStore.js:24-28`, `:54-58` |
| Autentikasi Google | Tombol Google | Popup OAuth | `src/store/authStore.js:74-82` |
| Pembacaan profil | Setelah login atau perubahan sesi | `users/{uid}` | `src/store/authStore.js:60-65`, `:95-108` |
| Pembacaan daftar pengguna | Halaman admin | `users` order by `createdAt` desc | `src/services/manageUser.js:18-27` |
| Pembacaan hasil | Halaman admin | `user_results` order by `submittedAt` desc | `src/services/manageUser.js:29-41` |
| Pembuatan akun oleh admin | Tambah pengguna atau impor | Email, password | `src/services/manageUser.js:43-90` |
| Penyimpanan hasil tes | Submit ujian | Detail hasil | `src/services/fetchData.js:79-102` |
| Pengiriman email | Aksi kirim email | Nama, email, password | `src/services/emailService.js:10-54` |
| Impor kandidat | Unggah XLSX | Baris Excel | `src/components/import/ImportUser.jsx:19-34` |

### 3.6 Penanggung jawab logika bisnis

Seluruh logika bisnis berada di klien:

- Perhitungan skor: `src/utils/calculateScore.js:3-68`.
- Penyusunan interpretasi: `src/utils/generateReport.js:3-39`.
- Penentuan trait utama: `src/utils/getTopTraits.js:2-16`.
- Aturan waktu ujian: `src/pages/Index.jsx:56-60` dan `src/components/security/ExamGuard.jsx:29-37`.
- Aturan duplikasi kandidat: `src/services/importService.js:23-49`.
- Aturan pembuatan password otomatis: `src/services/importService.js:51-67`.

Implikasi: hasil perhitungan dapat dimodifikasi sebelum dikirim ke basis data, dan aturan bisnis tidak dapat diberlakukan ulang oleh server.

### 3.7 Penanganan autentikasi dan otorisasi

| Lapisan | Mekanisme | Bukti |
| --- | --- | --- |
| Autentikasi | Firebase Auth dengan `browserSessionPersistence` | `src/store/authStore.js:52` |
| Identitas pengguna | `auth.currentUser` atau callback `onAuthStateChanged` | `src/store/authStore.js:94-108` |
| Peran pengguna | Field `role` pada dokumen `users` | `src/components/security/AuthGuard.jsx:25` |
| Pembatasan rute | `ProtectedLayout` dengan `allowedRoles` | `src/App.jsx:28,37`, `ProtectedLayout.jsx:14-16` |
| Custom claim | Hanya ditulis oleh `setAdminRole`, tidak dibaca frontend | `functions/index.js:48` |
| Aturan basis data | Tidak ada berkas aturan di repository | `firebase.json:1-16` |

### 3.8 Pengelolaan data

| Data | Lokasi penyimpanan | Penulis | Pembaca |
| --- | --- | --- | --- |
| Akun autentikasi | Firebase Authentication | `authStore.js`, `manageUser.js` | `authStore.js` |
| Profil dan status | `users/{uid}` | `authStore.js`, `manageUser.js`, `fetchData.js`, `emailService.js` | `AuthGuard`, `ExamGuard`, `Quiz`, admin pages |
| Hasil tes | `user_results/{uid}_{timestamp}` | `fetchData.js:89` | `manageUser.js`, `DashboardAdmin.jsx`, `TestResult.jsx` |
| Soal | `shared/scoring/data/questions.json` | Build statis | `Quiz.jsx:95` |
| Aturan skoring | `shared/scoring/data/scoringRules.json` | Build statis | `Quiz.jsx:96` |
| Traits | `shared/scoring/data/traits.json` | Build statis | `Quiz.jsx:98` |
| Aturan analisis | `shared/scoring/data/analysisRules.json` | Build statis | `Quiz.jsx:97` |
| Jawaban sementara | `localStorage.temp_answers` | `Quiz.jsx:115` | `Quiz.jsx:42` |
| Penanda tutorial | `localStorage.tutorialDone` | `TutorialScreen.jsx:16` | `Index.jsx:26` |

### 3.9 Rincian konfigurasi deployment

| Berkas | Isi | Implikasi |
| --- | --- | --- |
| `package.json:7-11` | Skrip `dev`, `build`, `preview`, `predeploy`, `deploy` | UI dideploy ke GitHub Pages, bukan Firebase Hosting |
| `vite.config.js:8` | `base: '/papikostic-upj/'` | Aset dilayani dari subpath repositori |
| `firebase.json:2-15` | Hanya blok `functions` | Tidak ada konfigurasi hosting, firestore, atau storage |
| `functions/package.json:11-13` | Engine Node 24 | Runtime Functions |
| `.firebaserc` | Proyek default Firebase | Identitas proyek, tidak ditampilkan di dokumen |

## 4. Penjelasan teknis

### 4.1 Diagram arsitektur tingkat tinggi — EXISTING

```mermaid
flowchart TB
    subgraph Client["Klien (browser)"]
        SPA["React SPA<br/>Vite build statis"]
        LS[("localStorage<br/>temp_answers, tutorialDone")]
        JSON["JSON statis hasil bundel<br/>questions, scoringRules,<br/>traits, analysisRules"]
    end
    subgraph BaaS["Firebase"]
        AUTH["Firebase Authentication"]
        DB[("Cloud Firestore")]
    end
    subgraph Ext["Layanan eksternal"]
        ITK["Identity Toolkit REST"]
        EMAIL["EmailJS"]
    end
    subgraph Server["Kode server"]
        FN["Cloud Function setAdminRole<br/>(tidak dipanggil frontend)"]
    end
    SPA --> LS
    SPA --> JSON
    SPA --> AUTH
    SPA --> DB
    SPA --> ITK
    SPA --> EMAIL
    FN -.-> AUTH
    DB -.-> FN
```

### 4.2 Diagram komponen — EXISTING

```mermaid
flowchart LR
    subgraph Rute
        R1["/Login, /Register"]
        R2["/Index, /Tutorial"]
        R3["/Quiz"]
        R4["/admin/dashboard,<br/>/admin/manage-user,<br/>/admin/test-result"]
    end
    subgraph Guard
        AG[AuthGuard]
        PL[ProtectedLayout]
        EG[ExamGuard]
    end
    subgraph Fitur
        AU[authStore]
        MU[manageUser]
        FD[fetchData]
        IMP[importService]
        EM[emailService]
        SC[calculateScore]
        GR[generateReport]
    end
    R1 --> AG
    R2 --> AG --> PL
    R3 --> PL --> EG
    R4 --> PL
    R2 --> AU
    R2 --> FD
    R3 --> FD
    R3 --> SC --> GR
    R4 --> MU
    R4 --> FD
    R4 --> EM
    R4 --> IMP
```

### 4.3 Data flow diagram — EXISTING, alur ujian

```mermaid
flowchart TD
    A[Kandidat login] --> B[AuthGuard membaca users.role]
    B --> C[Index membaca examStatus]
    C --> D{examStatus selesai?}
    D -->|ya| E[Tombol tes dinonaktifkan]
    D -->|tidak| F[startExam: tulis examStatus, examStartTime, examEndTime]
    F --> G[ExamGuard memeriksa deadline]
    G --> H[Quiz memuat 90 soal dari JSON lokal]
    H --> I[Jawaban disimpan di localStorage]
    I --> J[Submit]
    J --> K[calculateScore]
    K --> L[generateReport]
    L --> M[getTopTraits]
    M --> N[saveResult: setDoc user_results]
    N --> O[updateExamStatus: update users]
    O --> P[ResultScreen]
```

### 4.4 Deployment diagram — EXISTING, sejauh dapat diverifikasi

```mermaid
flowchart TB
    DEV["Pengembang"] -->|npm run build| DIST["dist/"]
    DIST -->|gh-pages| PAGES["GitHub Pages<br/>/papikostic-upj/"]
    PAGES --> USER["Browser pengguna"]
    USER --> FA["Firebase Authentication<br/>(project Firebase)"]
    USER --> FS["Cloud Firestore<br/>(project Firebase)"]
    DEV -->|firebase deploy --only functions| FCF["Cloud Functions<br/>setAdminRole"]
    FCF --> FA
```

Catatan: kode sumber tidak membuktikan `Firebase Hosting` dipakai. `package.json:8-9` menunjuk GitHub Pages.

### 4.5 Kelemahan arsitektur existing

| Kelemahan | Penjelasan | Bukti |
| --- | --- | --- |
| Tidak ada lapisan API | Tidak ada titik tunggal untuk validasi, audit, dan pembatasan operasi | Tidak ditemukan kode server selain `functions/index.js` |
| Otorisasi di klien | Pemeriksaan peran hanya memengaruhi tampilan | `ProtectedLayout.jsx:14-16` |
| Logika bisnis di klien | Skor, waktu, dan status dapat dimanipulasi | `calculateScore.js`, `Index.jsx:56-60` |
| Kredensial lemah | Password tersimpan plaintext dan dikirim via email | `manageUser.js:76`, `emailService.js:30` |
| Sumber data ganda | JSON lokal, `config/*.json`, dan Firestore tidak sinkron | `shared/scoring/data/*`, `config/*`, `fetchData.js:14-77` |
| Batas kepercayaan kabur | Klien menulis langsung ke koleksi sensitif | `manageUser.js:73-113` |
| Tidak ada aturan basis data di repo | Sulit diaudit dan direproduksi | `firebase.json` |
| Ketergantungan nama berkas | Impor `../timer` dan `../sidebar` mengandalkan sistem berkas case-insensitive | `src/components/exam/FormQuestion.jsx:3-4` |
| Cloud Function tidak terpakai | Menambah permukaan serangan tanpa manfaat | `functions/index.js:38-53` |

### 4.6 Potensi pengembangan menuju backend berbasis API

1. Perkenalkan lapisan API (Cloud Functions v2 atau layanan terpisah) sebagai satu-satunya jalur tulis ke data sensitif.
2. Pindahkan `calculateScore`, `generateReport`, dan penentuan deadline ke server.
3. Terapkan otorisasi berbasis token dan peran pada setiap endpoint.
4. Hentikan penyimpanan password plaintext; gunakan tautan reset atau pengaturan ulang.
5. Satukan sumber konfigurasi soal dan aturan ke satu tempat dengan versi.
6. Tambahkan pengujian otomatis untuk mesin skoring dan alur API.

### 4.7 Diagram arsitektur tingkat tinggi — PROPOSED / BELUM DIIMPLEMENTASIKAN

```mermaid
flowchart TB
    subgraph Client["Klien"]
        SPA["React SPA"]
        TOKEN["Firebase ID Token"]
    end
    subgraph API["Lapisan API usulan"]
        GW["API Gateway / Cloud Functions v2"]
        AUTHZ["Middleware autentikasi dan otorisasi"]
        CAND["Modul kandidat"]
        TEST["Modul ujian"]
        SCORE["Mesin skoring PAPI"]
        RESULT["Modul hasil dan komparasi"]
        AUDIT["Log audit"]
    end
    subgraph Data["Data"]
        FS[("Cloud Firestore")]
        RULES["Firestore Security Rules<br/>deny by default"]
    end
    SPA --> TOKEN --> GW
    GW --> AUTHZ
    AUTHZ --> CAND
    AUTHZ --> TEST
    AUTHZ --> SCORE
    AUTHZ --> RESULT
    CAND --> FS
    TEST --> FS
    SCORE --> FS
    RESULT --> FS
    GW --> AUDIT
    FS --- RULES
```

Rincian modul dan endpoint usulan ada di `PROPOSED_API_DESIGN.md`. Diagram di atas adalah rancangan, bukan kondisi repository.

### 4.8 Diagram komponen — PROPOSED / BELUM DIIMPLEMENTASIKAN

```mermaid
flowchart LR
    UI["UI React"] --> APICLIENT["Klien API<br/>(fetch + ID token)"]
    APICLIENT --> EP1["/candidates"]
    APICLIENT --> EP2["/tests"]
    APICLIENT --> EP3["/results"]
    EP1 --> SVC1["CandidateService"]
    EP2 --> SVC2["TestService"]
    EP3 --> SVC3["ResultService"]
    SVC2 --> ENGINE["ScoringEngine"]
    SVC3 --> ENGINE
    SVC1 --> REPO["Firestore Repository"]
    SVC2 --> REPO
    SVC3 --> REPO
    ENGINE --> CONFIG[("Konfigurasi soal dan aturan<br/>berversi")]
```

## 5. Diagram atau tabel terkait

| Kebutuhan | Lokasi |
| --- | --- |
| Arsitektur tingkat tinggi existing | Bagian 4.1 |
| Diagram komponen existing | Bagian 4.2 |
| Data flow existing | Bagian 4.3 |
| Deployment existing | Bagian 4.4 |
| Arsitektur tingkat tinggi usulan | Bagian 4.7 |
| Diagram komponen usulan | Bagian 4.8 |
| Matriks kelemahan | Bagian 4.5 |

## 6. Referensi file sumber

| Topik | Berkas |
| --- | --- |
| Bootstrap | `src/main.jsx`, `src/App.jsx` |
| Firebase client | `src/firebase.js:1-24` |
| Guard | `src/components/security/AuthGuard.jsx`, `ProtectedLayout.jsx`, `ExamGuard.jsx` |
| Layanan | `src/services/manageUser.js`, `fetchData.js`, `emailService.js`, `importService.js` |
| Data statis | `shared/scoring/data/questions.json`, `scoringRules.json`, `traits.json`, `analysisRules.json`, `src/services/fetchJson.js` |
| Skoring | `src/utils/calculateScore.js`, `generateReport.js`, `getTopTraits.js` |
| Server | `functions/index.js`, `functions/package.json` |
| Deployment | `package.json`, `vite.config.js`, `firebase.json` |

## 7. Keterbatasan dan hal yang belum dapat diverifikasi

1. **Belum dapat diverifikasi dari kode sumber:** apakah Cloud Function pernah dideploy dan apakah custom claim pernah ditetapkan. Bukti yang dibutuhkan: keluaran `firebase functions:list` dan daftar pengguna dengan custom claim.
2. **Belum dapat diverifikasi dari kode sumber:** aturan keamanan Firestore. Bukti yang dibutuhkan: berkas `firestore.rules` versi produksi.
3. **Belum dapat diverifikasi dari kode sumber:** apakah Firebase Hosting juga digunakan. Bukti yang dibutuhkan: keluaran `firebase hosting:sites:list` atau konfigurasi hosting.
4. **Belum dapat diverifikasi dari kode sumber:** konfigurasi proyek Firebase aktif. Bukti yang dibutuhkan: isi `.firebaserc` (diperlakukan sebagai informasi non-publik).
5. **Belum dapat diverifikasi dari kode sumber:** ukuran data produksi dan pola akses nyata. Bukti yang dibutuhkan: statistik penggunaan Firestore.
