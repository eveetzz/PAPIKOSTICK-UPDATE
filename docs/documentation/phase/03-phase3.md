# Phase 3 — Email & Password: SELESAI (implementasi, tes emulator menyusul)

## Keputusan final

- Password tetap disimpan di `users/{uid}.password` — struktur lama, kemudahan admin & retake.
- Hanya 2 collection dipakai: `users`, `user_results`. Tidak pakai `user_credentials`.
- Email dikirim dari server via EmailJS REST dengan **public key** di `functions/.env`.
- Isi email tetap menyertakan password (akun sekali pakai).

## File BARU

| File | Isi |
|---|---|
| `functions/lib/mailer.js` | `sendPasswordEmail()` → `POST https://api.emailjs.com/api/v1.0/email/send` |
| `functions/.env` | `EMAILJS_SERVICE_ID`, `EMAILJS_TEMPLATE_ID`, `EMAILJS_PUBLIC_KEY` (private) |
| `docs/documentation/phase/03-phase3.md` | File ini |

`functions/.gitignore` ditambah `.env`.

## File DIUBAH

### `functions/index.js`

| Fungsi | Perubahan |
|---|---|
| `createUser` | Tambah field `password` ke `users/{uid}` (struktur lama) |
| `sendExamEmail` | BARU. `requireAdmin`, terima `{uids: []}`, max 50. Baca `users/{uid}`, kirim via `mailer`, tulis `emailSentAt`, return `{sent, failed}` |

`sendExamEmail` tidak menerima password dari client. Password diambil server dari `users`.

### `src/services/emailService.js`

Hapus `@emailjs/browser` + `VITE_EMAILJS_*`. Sekarang wrapper tipis ke `sendExamEmail` callable.
Signature `sendEmail(uids)` tetap — `ManageUser` tidak perlu ubah import.

### `src/services/adminService.js`

Tambah `export const sendExamEmail = call("sendExamEmail")`.

### `src/pages/admin/ManageUser.jsx`

`handleSendEmail` baca `result.data` (`sent`, `failed`) dan tampilkan ringkasan
`Berhasil: X. Gagal: Y.` Konfirmasi `confirmSend.isConfirmed` sudah benar.

### `.env` (root)

- Hapus `VITE_EMAILJS_SERVICE_ID`, `VITE_EMAILJS_TEMPLATE_ID`, `VITE_EMAILJS_PUBLIC_KEY`.
- Tambah `VITE_USE_EMULATOR=true`.

## Tidak diubah

- `firestore.rules` — `emailSentAt` sudah dikunci dari owner sejak Phase 2.
- Scoring, submit, startExam — Phase 1/2.
- Role/claim — Phase 2.
- 2 collection: `users`, `user_results`.

## Validasi

- `node --check` functions + mailer: OK.
- `npm run build`: sukses.
- Tidak ada referensi `emailjs` / `VITE_EMAILJS` lagi di `src/`.

## Catatan operasional

1. **EmailJS public key sebenarnya publik.** Yang berubah: key tidak lagi ikut ter-bundle
   di client. Ini kerapian, bukan keamanan tambahan.
2. `resetProgress` (Phase 2) meng-null `emailSentAt`, jadi retake bisa kirim email ulang
   dengan password yang sama dari `users`.
3. `functions/.env` tidak ikut di-commit (ada di `functions/.gitignore`).
4. Saat deploy ke production nanti, set `VITE_USE_EMULATOR=false` di `.env` lalu rebuild.
5. Email dikirim per user berurutan (loop). Untuk 50 user, function bisa memakan waktu.
   `maxInstances: 10` dari `callable()` helper berlaku.

## Tes emulator — TODO

Skenario:
1. Admin kirim email ke user → `emailSentAt` terisi.
2. User biasa panggil `sendExamEmail` → ditolak `permission-denied`.
3. Pengiriman > 50 uid → ditolak.
4. EmailJS gagal → `failed` terisi, `emailSentAt` tidak berubah.
5. `createUser` → field `password` ada di `users`.
