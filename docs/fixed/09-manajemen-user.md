# 09 — Manajemen User (Admin)

Halaman: `src/pages/admin/ManageUser.jsx` (569 baris).
Komponen modal: `AddUser.jsx`, `EditUser.jsx`, `DeleteUser.jsx`,
`components/import/ImportUser.jsx`, `components/import/ImportPreview.jsx`.
Service: `src/services/adminService.js`, `emailService.js`, `importService.js`,
`manageUser.js`.

## Sumber data daftar user

`getUsers(callback)` (`src/services/manageUser.js:4-13`) → `onSnapshot` query
`users` orderBy `createdAt` desc. Daftar diperbarui realtime; akses diizinkan
`firestore.rules` untuk admin.

Tabel menampilkan: No, Email, Nama, Role, Status Ujian, Tanggal Terkirim
(`emailSentAt`), Aksi (Edit/Hapus).
Pencarian memfilter `displayName` / `email` (case-insensitive) — `ManageUser.jsx:166-171`.
Pagination lokal: pilihan 10/25/50 baris (`Pagination.jsx`).

## Aksi & aturannya

| Aksi UI | Service | Endpoint | Aturan di server |
|---|---|---|---|
| Tambah user | `adminService.createUser({name,email,password,role,position,company})` | `POST /users` | `name` wajib; email harus mengandung `@`; password ≥ 6; `role` selain `"admin"` → `"user"`; email sudah ada → `409`. Form `AddUser` hanya mengirim `name/email/password/role`, jadi `position`/`company` dari UI selalu fallback `"-"` |
| Edit user | `adminService.editUser({uid,name,email,role})` | `PATCH /users/:uid` | `role` wajib `admin`/`user`; menurunkan admin terakhir → `409 failed-precondition` |
| Hapus user | `adminService.deleteUser({uid})` | `DELETE /users/:uid` | Hapus hasil + dokumen `users/{uid}` + akun Auth; tolak admin terakhir |
| Reset progres | `adminService.resetProgress({uid})` | `POST /users/:uid/reset` | Set `examStatus:"-"`, `examStartTime/examEndTime/extraDeadline/emailSentAt: null`, `hasReviewed:false`; hapus semua `user_results` uid |
| Kirim email | `emailService.sendEmail(uids)` → `adminService.sendExamEmail({uids})` | `POST /emails/exam` | Wajib admin; 1–50 uid; per uid baca `users/{uid}` lalu EmailJS → tulis `emailSentAt` |
| Tandai review | `adminService.setReview({uid,status})` | `PATCH /users/:uid/review` | `status` wajib boolean; dipakai di TestResult/DetailTestResult |
| Ubah role khusus | — (tidak dipakai UI) | `PATCH /users/:uid/role` | Lihat 07 |

Protokol "admin terakhir" (`server/lib/admin.js:19-31`):
`countAdmins()` = `admin.auth().listUsers(1000)` lalu hitung user dengan
`customClaims.role === "admin"`. Bila ≤ 1 → `failed-precondition`. Dipanggil oleh
`editUser` dan `deleteUser` saat target admin. `setAdminRole` punya pemeriksaan
sendiri yang hanya berlaku ketika admin menurunkan **dirinya sendiri**
(`users.js:23-33`) — bila targetnya admin lain, `setAdminRole` tidak memanggil
`ensureNotLastAdmin`, tetapi kasus itu secara efektif juga hanya terjadi bila
ada ≥ 2 admin.

`setReview` adalah satu-satunya jalur yang dipakai untuk mengubah `hasReviewed`
(UI menampilkan tombol di detail hasil). Nilai awal `hasReviewed` = `false` dari
registrasi / `startExam` / `submitExam`.

## Batasan penting

- **`editUser` tidak bisa mengubah `password`.** Tidak ada endpoint reset
  password. Password hanya dikirim ulang lewat email (plaintext tersimpan di
  `users/{uid}.password`).
- **`editUser` menimpa `displayName` dan `email` di Auth dan Firestore** tanpa
  pemeriksaan duplikat email di Firestore (`admin.auth().updateUser` akan
  menolak email yang dipakai user lain → error 500, lihat 07).
- **`resetProgress` tidak menyentuh `password`, `role`, `position`, `company`,
  `displayName`, `email`, `createdAt`.** `createdAt` tidak diubah karena tidak
  termasuk batch update.
- **`deleteUser` menghapus permanen** seluruh `user_results` uid terlebih
  dahulu (`deleteResultsForUid`), baru user Firestore, lalu akun Auth. Bila
  salah satu langkah gagal, operasi tidak atomik.
- Setelah `setAdminRole`, claim baru berlaku setelah token di-refresh
  (`refreshMyToken()`) atau re-login.

## Import Excel

Alur (`ImportUser.jsx` → `ImportPreview.jsx`):

1. Dropzone `react-dropzone`, hanya `.xlsx`.
2. `importUsers(file)` (`importService.js:6-21`) membaca sheet pertama via
   `xlsx` (`sheet_to_json`), mengembalikan array baris.
3. `checkExistingUsers(data)` (`importService.js:23-49`): kumpulkan kolom
   `Email`, query `users` dengan `where("email","in",batch)` per **30** email,
   tandai `isDuplicate` untuk yang sudah ada. Setiap baris mendapat `id` acak.
4. `ImportPreview` menampilkan tabel: kolom `Nama`, `Email`, status
   duplikat/baru, aksi hapus baris, edit sel; tombol impor memproses baris
   **non-duplikat** satu per satu.
5. Password: `row.Password` bila diisi, else `generateRandomPassword(user.Nama)`
   (`importService.js:51-66`): `nama.trim().replace(/\s+/g,"").substring(0,3)`
   huruf kecil + `.` + YYYYMMDD hari ini → mis. "Budi Santoso" hari ini →
   `bud.20260715`. Prefix = 3 karakter pertama nama **setelah spasi dihapus**.
6. `onConfirm(nama, email, password, "user", posisi, perusahaan)` →
   `createUser({name,email,password,role:"user",position,company})` → `POST /users`.
   Role selalu `user` untuk import.
7. Progress % ditampilkan; loop berurutan **tanpa try/catch** (`ImportPreview.jsx:30-47`) —
   bila satu baris gagal (mis. email duplikat di Auth), promise `startImport`
   reject tanpa handler: `setLoading(false)` dan Swal sukses tidak tercapai,
   baris sisanya tidak diproses, dan UI tertahan di state loading.

Header Excel yang diharapkan: `Nama`, `Email`, `Password` (opsional),
`Posisi`, `Perusahaan`.

Catatan validasi klien: `AddUser.validateForm` hanya memeriksa `password`
tidak kosong (bukan ≥ 6 karakter); aturan panjang ≥ 6 ditegakkan server
(`server/services/users.js:48-50`).

## Kirim email

Mode seleksi di `ManageUser.jsx:193-232`:

- Mode pilih aktif lewat menu titik tiga → "Pilih Users" (`ManageUser.jsx:315`).
- User dengan `emailSentAt` terisi **tidak bisa dipilih** (`handleSelectUser`
  mengembalikan lebih awal; checkbox abu-abu).
- Master checkbox hanya memilih item di halaman aktif yang belum terkirim.
- Tombol "Kirim Email" aktif bila ≥ 1 user dipilih → konfirmasi Swal →
  `POST /emails/exam` dengan `uids`.
- Respons `{ sent, failed }` ditampilkan di Swal; pilihan dikosongkan setelah
  sukses. Email yang gagal tetap punya `emailSentAt` kosong sehingga bisa
  dipilih ulang.

Batasan server: maksimal **50** uid per panggilan. UI tidak memotong pilihan
yang lebih dari 50 — server akan menjawab `400 invalid-argument` "Maksimal 50
user per pengiriman".

Isi email dikirim lewat EmailJS REST (`server/lib/mailer.js:16-44`) dengan
parameter template `test_link`, `to_name`, `to_email`, `to_password`
(`to_password` = `users.password || ""`).

## Reset progres (retake)

Tombol "Reset Progres" ada di modal `EditUser` (`EditUser.jsx:171-182`) →
`handleResetUser` (`ManageUser.jsx:112-143`) dengan **satu** konfirmasi Swal
("Hapus Progres Tes?").

Efek setelah reset: `examStatus` kembali `"-"`, tombol "Ikuti Tes" di `Index`
aktif lagi (syarat: `tutorialDone` dan status bukan `completed`/`uncompleted`/
`in_progress`), dan `startExam` memberi waktu 15 menit baru. Riwayat
`user_results` uid **hilang** (dihapus, bukan ditutup).
