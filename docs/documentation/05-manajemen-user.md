# Flow 05 — Manajemen User

## Tujuan

Admin menambah, mengedit, menghapus, mengimpor (Excel), mereset progres ujian, dan mengirim email ujian ke kandidat.

## File & fungsi

| File | Fungsi / Peran |
|---|---|
| `src/pages/admin/ManageUser.jsx` | Halaman utama: tabel, search, seleksi, aksi |
| `src/components/admin/AddUser.jsx` | Modal tambah user (validasi form) |
| `src/components/admin/EditUser.jsx` | Modal edit user + tombol reset progres |
| `src/components/admin/DeleteUser.jsx` | Modal konfirmasi hapus |
| `src/components/import/ImportUser.jsx` | Dropzone file `.xlsx` |
| `src/components/import/ImportPreview.jsx` | Preview & edit data sebelum import |
| `src/services/manageUser.js` | `addUser`, `editUser`, `deleteUser`, `resetStatusUser`, `getUsers`, `updateStatusReview` |
| `src/services/importService.js` | `importUsers`, `checkExistingUsers`, `generateRandomPassword` |
| `src/services/emailService.js` | `sendEmail` via EmailJS |

## Diagram alur

```mermaid
flowchart TD
    A[ManageUser: getUsers realtime] --> B[Tabel user]
    B --> C[Tambah]
    B --> D[Edit]
    B --> E[Hapus]
    B --> F[Import Excel]
    B --> G[Kirim Email]

    C --> C1[AddUser form] --> C2[addUser: signUp Auth + doc users]
    D --> D1[EditUser form] --> D2[editUser: update doc users]
    D --> D3[Reset progres] --> D4[resetStatusUser: batch update users + hapus user_results]
    E --> E1[DeleteUser confirm] --> E2[deleteDoc users/{uid}]
    F --> F1[Dropzone xlsx] --> F2[importUsers parse]
    F2 --> F3[checkExistingUsers deteksi duplikat]
    F3 --> F4[ImportPreview edit & hapus baris]
    F4 --> F5[addUser per baris valid]
    G --> G1[Swal konfirmasi] --> G2[sendEmail EmailJS + batch update emailSentAt]
```

## Penjelasan

### Tambah user

`addUser()` (`manageUser.js:43`) memanggil Firebase Auth REST API `accounts:signUp` dengan API key, lalu menulis dokumen `users/{uid}`:

```
email, displayName, password, role, position, company,
examStatus: "-", examStartTime: null, examEndTime: null, createdAt
```

### Edit & hapus

`editUser()` mengupdate `email`, `displayName`, `role`. `deleteUser()` menghapus dokumen `users/{uid}` (Auth user tidak ikut terhapus).

### Reset progres

`resetStatusUser()` (`manageUser.js:126`) menjalankan `writeBatch`:

- Update `users/{uid}`: `examStatus: "-"`, `emailSentAt: null`.
- Hapus semua dokumen `user_results` dengan `uid === uid`.

### Import Excel

`ImportUser.jsx` menerima file `.xlsx` via `react-dropzone`. `importService.js`:

- `importUsers` — baca file jadi array JSON.
- `checkExistingUsers` — cek email yang sudah ada di Firestore (batch `where in`), tandai `isDuplicate`.
- `generateRandomPassword(name, timestamp)` — password `xxx.YYYYMMDD`.

`ImportPreview.jsx` menampilkan tabel editable. Baris dengan `isDuplicate` dilewati saat import. Tombol "Import" memanggil `addUser` per baris valid dan menampilkan progres.

Header Excel yang diharapkan: `Nama`, `Email`, `Password` (opsional), `Posisi`, `Perusahaan`.

### Kirim email

`sendEmail()` (`emailService.js:10`) untuk tiap user terpilih:

- `batch.update(users/{id}, { emailSentAt: formattedDate })`
- `emailjs.send(SERVICE_ID, TEMPLATE_ID, { to_name, to_email, to_password })`

`ManageUser.jsx` memblokir seleksi user yang sudah punya `emailSentAt`.

## Data Firestore yang terlibat

Koleksi `users` (CRUD + `emailSentAt` + `hasReviewed`) dan `user_results` (hapus saat reset).

## Known issues / catatan

- **`ManageUser.jsx:259`** — `if (!confirmSend) return;` salah. `Swal.fire()` selalu mengembalikan objek truthy, sehingga tombol **Batal tetap mengirim email**. Cara benar: `if (!confirmSend.isConfirmed) return;`. Berlaku untuk fitur kirim email.
- Password disimpan plaintext di dokumen `users` (`manageUser.js:76`) dan dikirim ke EmailJS. Firebase Auth sudah menyimpan hash sendiri; field ini duplikasi data sensitif. Perilaku existing, tidak diubah.
- `deleteUser()` hanya menghapus dokumen Firestore, bukan akun di Firebase Auth.
