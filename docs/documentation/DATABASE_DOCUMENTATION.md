# DATABASE_DOCUMENTATION.md — Dokumentasi Basis Data

## 1. Tujuan dokumentasi

Mendokumentasikan struktur data aktual pada Cloud Firestore dan sumber data lain yang dipakai aplikasi, tanpa memaksakan model relasional pada basis data dokumen.

## 2. Ruang lingkup

Mencakup koleksi dan dokumen yang ditulis atau dibaca oleh kode di `src/`, struktur field, tipe data yang terlihat dari kode, relasi antardokumen, serta sumber data statis JSON. Tidak mencakup isi data produksi dan tidak mencakup aturan keamanan Firestore karena tidak tersedia di repository.

## 3. Hasil audit

### 3.1 Daftar koleksi dan dokumen

| Koleksi / dokumen | Jenis | Status pemakaian | Bukti |
| --- | --- | --- | --- |
| `users` | Koleksi | Aktif, dibaca dan ditulis | `src/services/manageUser.js:19`, `src/store/authStore.js:34` |
| `user_results` | Koleksi | Aktif, dibaca dan ditulis | `src/services/fetchData.js:89`, `manageUser.js:31` |
| `app_config/scoringKey_mvp` | Dokumen tunggal | Tidak aktif, hanya pembaca | `src/services/fetchData.js:46` |
| `app_config/analysisRules_mvp` | Dokumen tunggal | Tidak aktif, hanya pembaca | `src/services/fetchData.js:55` |
| `questions` | Koleksi | Tidak aktif, hanya pembaca | `src/services/fetchData.js:16` |
| `scoring_rules` | Koleksi | Tidak aktif, hanya pembaca | `src/services/fetchData.js:29` |
| `traitDefinitions` | Koleksi | Tidak aktif, hanya pembaca | `src/services/fetchData.js:64` |

Tidak ditemukan koleksi lain, subkoleksi, atau koleksi log/audit di kode sumber.

### 3.2 Struktur `users/{uid}`

Document ID: UID Firebase Authentication.

| Field | Tipe Data | Fungsi | Relasi atau Referensi |
| --- | --- | --- | --- |
| `email` | string | Identitas login dan kontak | Sama dengan email akun Firebase Auth |
| `displayName` | string | Nama tampil kandidat | Tidak ada |
| `password` | string | **Password plaintext** | Tidak ada, duplikasi kredensial Auth |
| `role` | string | Peran aplikasi: `"admin"` atau `"user"` | Menentukan rute di `AuthGuard` |
| `position` | string | Jabatan kandidat, default `"-"` | Tidak ada |
| `company` | string | Instansi kandidat, default `"-"` | Tidak ada |
| `examStatus` | string | Status ujian | Nilai: `"-"`, `"in_progress"`, `"completed"`, `"uncompleted"` |
| `examStartTime` | Firestore `Timestamp` atau `null` | Waktu mulai ujian | Ditulis `fetchData.js:118` |
| `examEndTime` | Firestore `Timestamp` atau `null` | Batas akhir ujian | Dibaca `Quiz.jsx:78`, `ExamGuard.jsx:31` |
| `hasReviewed` | boolean | Penanda hasil sudah direview admin | Dibaca `TestResult.jsx:103` |
| `createdAt` | number (`Date.now()`) | Waktu pembuatan dokumen | Dipakai untuk urutan `orderBy` |
| `emailSentAt` | string tanggal lokal atau `null` | Waktu email ujian dikirim | Menjadi kunci pemilihan di `ManageUser.jsx:221` |

Bukti penulisan:

- `src/store/authStore.js:34-42` — registrasi mandiri.
- `src/services/manageUser.js:73-84` — pembuatan oleh admin.
- `src/services/manageUser.js:94-98` — perubahan profil.
- `src/services/manageUser.js:117-119` — status review.
- `src/services/manageUser.js:133-136` — reset progres.
- `src/services/fetchData.js:106-121` — status dan waktu ujian.
- `src/services/emailService.js:23-25` — penanda email.

### 3.3 Struktur `user_results/{uid}_{timestamp}`

Document ID: gabungan UID dan epoch milidetik, dibuat pada `src/services/fetchData.js:88`.

| Field | Tipe Data | Fungsi | Relasi atau Referensi |
| --- | --- | --- | --- |
| `uid` | string | Pemilik hasil | Merujuk pada document ID `users` |
| `displayName` | string | Nama saat tes, default `"Anonymous"` | Salinan dari `users.displayName` |
| `email` | string | Email saat tes | Salinan dari Auth |
| `duration` | string terformat `mm:ss` | Durasi pengerjaan | Dihitung `getDuration` |
| `answers` | object | Jawaban seluruh soal, kunci nomor soal, nilai `"A"` atau `"B"` | Tidak ada |
| `submittedAt` | Firestore `Timestamp` | Waktu submit | Diurutkan di query admin |
| `report` | array of object | Hasil interpretasi per dimensi | Dibaca `CompareModal`, `UserReportPDF` |
| `topTraits` | array of object | Tiga dimensi tertinggi | Ditampilkan di ringkasan |

Struktur elemen `report` (dari `generateReport.js:25-32`):

| Field | Tipe | Isi |
| --- | --- | --- |
| `trait` | string | Kode dimensi, misalnya `"A"` |
| `score` | number | Skor 0–9 untuk dimensi itu |
| `category` | string | Kategori dimensi dari `traits.json` |
| `description` | string | Nama dimensi |
| `label` | string | `"LOW ANALYSIS"` atau `"HIGH ANALYSIS"` |
| `interpretation` | string | Teks interpretasi dari rentang skor |

Struktur elemen `topTraits` mengikuti objek `report` hasil penyaringan `getTopTraits`.

Catatan: field `status` yang dikirim `Quiz.jsx:237` tidak ditulis ke dokumen, karena `saveResult` tidak mendestrukturisasi parameter tersebut (`fetchData.js:79-98`).

### 3.4 Dokumen konfigurasi yang tidak aktif

| Target | Field yang dibaca | Bentuk data | Bukti |
| --- | --- | --- | --- |
| `app_config/scoringKey_mvp` | `keys` | Objek pemetaan nomor soal dan pilihan ke kode dimensi | `fetchData.js:47` |
| `app_config/analysisRules_mvp` | `rules` | Aturan analisis | `fetchData.js:56` |
| `questions` | seluruh field dokumen | Diasumsikan berisi `number`, `A`, `B` | `fetchData.js:18-21` |
| `scoring_rules` | seluruh field dokumen | Diasumsikan berisi `number`, `answer`, `trait` | `fetchData.js:33-35` |
| `traitDefinitions` | `category`, `description`, `interpretations` | Objek per dimensi | `fetchData.js:68-70` |

Tidak ada kode yang menulis ke koleksi ini dari aplikasi. Isi aktual di Firestore **belum dapat diverifikasi dari kode sumber**.

### 3.5 Sumber data statis yang benar-benar dipakai

> **Catatan revisi (Desember 2026).** Berkas JSON aktif telah dipindah dari `src/data/` ke `shared/scoring/data/` agar dipakai bersama klien dan server. Nama berkas dan strukturnya tidak berubah. Lihat `SCORING_ENGINE.md`.

| Berkas | Jumlah entri | Struktur | Pemakaian |
| --- | --- | --- | --- |
| `shared/scoring/data/questions.json` | 90 objek | `{ number, A, B }` | `src/services/fetchJson.js:1`, `Quiz.jsx:95` |
| `shared/scoring/data/scoringRules.json` | 180 objek | `{ id, number, answer, trait, code }` | `fetchJson.js:2`, `Quiz.jsx:96` |
| `shared/scoring/data/traits.json` | 20 dimensi | Objek berkunci kode, berisi `id`, `category`, `description`, `interpretations[]` | `fetchJson.js:3`, `Quiz.jsx:98` |
| `shared/scoring/data/analysisRules.json` | 2 aturan | `{ min, max, label }` | `fetchJson.js:4`, `Quiz.jsx:97` |

Verifikasi struktur dilakukan secara lokal:

- `questions.json`: 90 nomor unik, rentang 1–90.
- `scoringRules.json`: 180 entri, 20 dimensi, masing-masing 9 entri, nomor 1–90 tercakup.
- Kunci `81_A` muncul dua kali (`Q81_A_1` dengan trait `G`, `Q81_A_2` dengan trait `L`). Ini **disengaja**, bukan duplikasi data: pilihan A pada soal 81 menambah dua dimensi, pilihan B tidak menambah apa pun. Total poin maksimum karena itu 91 untuk seluruh jawaban A dan 89 untuk seluruh jawaban B.
- `traits.json`: 20 dimensi (`A, B, C, D, E, F, G, I, K, L, N, O, P, R, S, T, V, W, X, Z`).

### 3.6 Sumber data statis yang tidak dipakai

| Berkas | Jumlah entri | Struktur | Status |
| --- | --- | --- | --- |
| `papi_scoring_rules.json` | 180 objek berkunci | `{ questionNo, answer, trait, code }` | Tidak diimpor aplikasi |
| `config/scoringRules.json` | 180 objek berkunci | `{ questionNo, answer, trait, code }` | Tidak diimpor aplikasi |
| `config/questions1.json` | 90 objek berkunci | `{ number, optionA, optionB }` | Tidak diimpor aplikasi |
| `config/meta.json` | 1 objek | `{ version, migratedAt }` | Tidak diimpor aplikasi |

Perbedaan nama field penting: berkas aktif memakai `number` dan `A`/`B`, sedangkan berkas tidak aktif memakai `questionNo` dan `optionA`/`optionB`. Ini menunjukkan dua generasi format data yang tidak disatukan.

### 3.7 Data autentikasi

| Data | Lokasi | Dikelola oleh |
| --- | --- | --- |
| Email dan password hash | Firebase Authentication | Firebase |
| Custom claim `role` | Token pengguna | `functions/index.js:48`, tidak aktif |
| Sesi browser | Firebase Auth dengan `browserSessionPersistence` | `src/store/authStore.js:52` |
| Role aplikasi | `users.role` | `src/services/manageUser.js:77`, `:97` |

Tidak ada penyimpanan token secara manual di `localStorage` atau `sessionStorage`. Pencarian `localStorage` hanya menemukan `tutorialDone`, `temp_answers`, `examStartTime`, dan `examEndTime`.

### 3.8 Relasi antardokumen

Firestore tidak memiliki foreign key. Relasi bersifat logis:

```mermaid
erDiagram
    USERS {
        string uid PK
        string email
        string displayName
        string password
        string role
        string position
        string company
        string examStatus
        timestamp examStartTime
        timestamp examEndTime
        boolean hasReviewed
        number createdAt
        string emailSentAt
    }
    USER_RESULTS {
        string docId PK
        string uid FK
        string displayName
        string email
        string duration
        map answers
        timestamp submittedAt
        array report
        array topTraits
    }
    QUESTIONS {
        string docId PK
        number number
        string A
        string B
    }
    SCORING_RULES {
        string docId PK
        number number
        string answer
        string trait
        string code
    }
    TRAIT_DEFINITIONS {
        string code PK
        string category
        string description
        array interpretations
    }
    USERS ||--o{ USER_RESULTS : "uid"
    QUESTIONS ||--o{ SCORING_RULES : "number"
    SCORING_RULES }o--|| TRAIT_DEFINITIONS : "trait"
```

Catatan: diagram di atas menggambarkan relasi logis, bukan skema relasional. Satu `users` dapat memiliki banyak `user_results` karena ID hasil memakai timestamp. Hubungan `questions`, `scoring_rules`, dan `trait_definitions` hanya relevan jika pembaca Firestore diaktifkan.

### 3.9 Struktur bersarang dan array

| Lokasi | Struktur | Ukuran tipikal |
| --- | --- | --- |
| `users` | Dokumen datar, tanpa nested object | 12 field |
| `user_results.answers` | Objek datar, kunci nomor soal | 90 pasangan kunci–nilai |
| `user_results.report` | Array objek datar | 20 elemen, satu per dimensi |
| `user_results.topTraits` | Array objek | 3 elemen |
| `traits.json[k].interpretations` | Array objek `{ min, max, text }` | 2–5 elemen per dimensi |

### 3.10 Indeks dan pola query

| Query | Koleksi | Urutan atau filter | Bukti |
| --- | --- | --- | --- |
| Seluruh pengguna terbaru | `users` | `orderBy("createdAt", "desc")` | `manageUser.js:19` |
| Seluruh hasil terbaru | `user_results` | `orderBy("submittedAt", "desc")` | `manageUser.js:31-33` |
| Hasil milik satu pengguna | `user_results` | `where("uid", "==", uid)` | `manageUser.js:140` |
| Pencarian email duplikat | `users` | `where("email", "in", batch)` maksimum 30 | `importService.js:36` |
| Statistik dashboard | `users`, `user_results` | `orderBy` lalu hitung di klien | `DashboardAdmin.jsx:54-72` |

Tidak ada paginasi berbasis query. Paginasi dilakukan di klien setelah seluruh dokumen dimuat (`ManageUser.jsx:184-188`, `TestResult.jsx:135-139`).

### 3.11 Aturan keamanan Firestore

**Belum dapat diverifikasi dari kode sumber.** Repository tidak memuat `firestore.rules`, dan `firebase.json` hanya mendeklarasikan blok `functions`:

```json
{
  "functions": [
    {
      "source": "functions",
      "codebase": "default",
      "disallowLegacyRuntimeConfig": true,
      "ignore": ["node_modules", ".git", "firebase-debug.log", "firebase-debug.*.log", "*.local"]
    }
  ]
}
```

Bukti tambahan yang dibutuhkan: berkas aturan dari konsol Firebase atau repositori terpisah.

## 4. Penjelasan teknis

Firestore dipakai sebagai basis data dokumen dengan dua koleksi aktif. `users` berperan sebagai profil aplikasi yang kuncinya disamakan dengan UID Firebase Authentication. Pola ini memungkinkan `getDoc(doc(db, "users", auth.currentUser.uid))` tanpa pencarian tambahan.

`user_results` menyimpan satu dokumen per pengiriman ujian, bukan satu dokumen per kandidat. Karena ID memakai timestamp, kandidat yang mengulang tes akan memiliki beberapa dokumen. `resetStatusUser` menghapus seluruh dokumen dengan `uid` yang sama (`manageUser.js:139-146`), lalu mereset status pada dokumen `users`.

Data soal dan aturan tidak diambil dari Firestore pada alur aktif. Aplikasi memakai JSON yang dibundel saat build. Ini membuat aplikasi berjalan tanpa koneksi ke koleksi konfigurasi, tetapi perubahan soal menuntut build ulang dan deploy ulang.

Tidak ada transaksi lintas koleksi kecuali `writeBatch` pada `resetStatusUser` dan `emailService`. `writeBatch` hanya menjamin atomisitas dalam satu batch, bukan konsistensi jangka panjang antara `users` dan `user_results`.

## 5. Diagram atau tabel terkait

| Kebutuhan | Lokasi |
| --- | --- |
| Daftar koleksi | Bagian 3.1 |
| Struktur `users` | Bagian 3.2 |
| Struktur `user_results` | Bagian 3.3 |
| Sumber statis aktif | Bagian 3.5 |
| Sumber statis tidak aktif | Bagian 3.6 |
| ERD konseptual | Bagian 3.8 |
| Pola query | Bagian 3.10 |

## 6. Referensi file sumber

| Topik | Berkas |
| --- | --- |
| Penulisan profil | `src/store/authStore.js:34-42`, `src/services/manageUser.js:73-84` |
| Pembacaan profil | `src/store/authStore.js:60-65`, `:95-108`, `src/components/security/ExamGuard.jsx:16` |
| Penulisan hasil | `src/services/fetchData.js:79-102` |
| Pembacaan hasil | `src/services/manageUser.js:29-41`, `src/pages/admin/DashboardAdmin.jsx:68-77` |
| Query duplikat | `src/services/importService.js:31-41` |
| Konfigurasi Firestore tidak aktif | `src/services/fetchData.js:14-77` |
| Data statis | `shared/scoring/data/questions.json`, `scoringRules.json`, `traits.json`, `analysisRules.json` |
| Konfigurasi CLI | `firebase.json` |

## 7. Keterbatasan dan hal yang belum dapat diverifikasi

1. **Belum dapat diverifikasi dari kode sumber:** isi aktual koleksi `questions`, `scoring_rules`, `traitDefinitions`, dan `app_config` di Firestore. Bukti yang dibutuhkan: ekspor data atau tangkapan konsol.
2. **Belum dapat diverifikasi dari kode sumber:** aturan keamanan Firestore. Bukti yang dibutuhkan: `firestore.rules` produksi.
3. **Belum dapat diverifikasi dari kode sumber:** apakah ada indeks komposit yang dibuat untuk query `orderBy` dan `where`. Bukti yang dibutuhkan: daftar indeks di konsol Firebase.
4. **Belum dapat diverifikasi dari kode sumber:** jumlah dokumen `user_results` per kandidat di produksi. Bukti yang dibutuhkan: agregasi data.
5. **Belum dapat diverifikasi dari kode sumber:** apakah dokumen `users` memiliki field tambahan yang ditulis manual di luar aplikasi. Bukti yang dibutuhkan: contoh dokumen dari konsol.
